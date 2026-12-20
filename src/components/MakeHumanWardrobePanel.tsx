import { useEffect, useState } from 'react';
import {
  Sparkles,
  Search,
  Upload,
  Check,
  Loader2,
  Trash2,
  Shirt,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  RotateCcw,
  FileText,
} from 'lucide-react';
import type { AccessoryRecord } from '../types/character';
import type { ColorOverridePair } from '../three/AccessoryBuilder';
import {
  fetchParsedMhCloAsset,
  type EquippedMakeHumanAsset,
  type MakeHumanSlot,
} from '../three/MhCloFitter';
import { compressImageFile, safeFetchJson } from '../utils/safeFetchJson';
import { EyeColorControlCard } from './EyeColorControlCard';

interface CatalogSearchItem {
  nid: number;
  title: string;
  slot: MakeHumanSlot;
  rawCategory: string;
  license: string;
  author: string;
  description: string;
  thumbProxyUrl: string;
  score: number;
}

interface SearchApiResponse {
  total: number;
  items: CatalogSearchItem[];
  slotCounts: Record<string, number>;
}

interface AiSlotRecommendation {
  slot: MakeHumanSlot;
  label: string;
  description: string;
  suggestedColorHex: string;
  best: CatalogSearchItem | null;
  alternatives: CatalogSearchItem[];
}

interface AiMatchApiResponse {
  summary: string;
  recommendations: AiSlotRecommendation[];
}

interface MakeHumanWardrobePanelProps {
  projectId: string;
  hasProjectSheet: boolean;
  equippedAssets: EquippedMakeHumanAsset[];
  onChangeEquippedAssets: (next: EquippedMakeHumanAsset[]) => void;
  baseHairHex?: string;
  baseHairAccentHex?: string;
  onChangeBaseHairColors?: (hairHex: string, accentHex: string) => void;
  projectAccessories?: AccessoryRecord[];
  enabledAccessoryIds?: Set<string>;
  accessoryColors?: Record<string, ColorOverridePair>;
  onChangeAccessoryColor?: (accId: string, patch: ColorOverridePair) => void;
  eyeLeftHex?: string;
  eyeRightHex?: string;
  onChangeEyes?: (leftHex: string, rightHex: string) => void;
  onFocusFace?: () => void;
  onDownloadMarkdown?: () => void;
}

const SLOT_LABELS_PT: Record<MakeHumanSlot, string> = {
  hair: 'Cabelo',
  outerwear: 'Casaco',
  top: 'Blusa',
  bottom: 'Calça',
  full_outfit: 'Traje',
  footwear: 'Calçado',
  hat: 'Chapéu',
  gloves: 'Luvas',
  facial_hair: 'Barba',
  underwear: 'Íntima',
  accessory: 'Acessório',
};

const HAIR_SWATCHES = ['#161418', '#3B261D', '#7A4B2A', '#D4A857', '#B8332A', '#E2E8F0', '#38BDF8', '#C026D3'];
const GARMENT_SWATCHES = ['#181B22', '#2E3440', '#4A3428', '#7F1D1D', '#1E3A5F', '#234232', '#D4A359', '#E5E7EB'];
const ACCESSORY_SWATCHES = ['#1E222B', '#6B4423', '#D4A359', '#94A3B8', '#991B1B', '#0EA5E9', '#10B981', '#F8FAFC'];

const SLOT_FILTERS: Array<{ id: MakeHumanSlot | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'hair', label: 'Cabelo' },
  { id: 'outerwear', label: 'Casacos' },
  { id: 'top', label: 'Blusas' },
  { id: 'bottom', label: 'Calças' },
  { id: 'full_outfit', label: 'Trajes' },
  { id: 'footwear', label: 'Botas' },
  { id: 'hat', label: 'Chapéus' },
  { id: 'gloves', label: 'Luvas' },
  { id: 'facial_hair', label: 'Barba' },
  { id: 'accessory', label: 'Acess.' },
];

const SINGLE_SLOT_SET = new Set<MakeHumanSlot>([
  'hair',
  'top',
  'outerwear',
  'bottom',
  'full_outfit',
  'footwear',
  'hat',
  'gloves',
  'facial_hair',
  'underwear',
]);

export function MakeHumanWardrobePanel({
  projectId,
  hasProjectSheet,
  equippedAssets,
  onChangeEquippedAssets,
  baseHairHex = '#231D20',
  baseHairAccentHex = '#5B4B52',
  onChangeBaseHairColors,
  projectAccessories = [],
  enabledAccessoryIds,
  accessoryColors = {},
  onChangeAccessoryColor,
  eyeLeftHex = '#5F6F7E',
  eyeRightHex = '#5F6F7E',
  onChangeEyes,
  onFocusFace,
  onDownloadMarkdown,
}: MakeHumanWardrobePanelProps) {
  // AI Matcher state
  const [matchPrompt, setMatchPrompt] = useState('');
  const [matchFile, setMatchFile] = useState<File | null>(null);
  const [cc0Only, setCc0Only] = useState(false);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiMatchApiResponse | null>(null);
  const [selectedCandidates, setSelectedCandidates] = useState<Record<string, CatalogSearchItem>>({});
  const [equippingAll, setEquippingAll] = useState(false);

  // Catalog browser state
  const [query, setQuery] = useState('');
  const [activeSlot, setActiveSlot] = useState<MakeHumanSlot | 'all'>('all');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogSearchItem[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [loadingNids, setLoadingNids] = useState<Set<number>>(new Set());

  // Debounced search against the 1,261-item MakeHuman Community catalog
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const params = new URLSearchParams({
          q: query.trim(),
          slot: activeSlot,
          cc0Only: String(cc0Only),
          limit: '30',
        });
        const data = await safeFetchJson<SearchApiResponse>(
          `/api/makehuman-assets/search?${params.toString()}`
        );
        if (!cancelled) {
          setCatalogItems(data.items || []);
          setCatalogTotal(data.total || 0);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setCatalogError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, activeSlot, cc0Only]);

  const equippedNids = new Set(equippedAssets.map((a) => a.nid));

  const equipOrToggleCatalogItem = async (
    item: CatalogSearchItem,
    overrideTintHex?: string,
    preferOriginalTexture = false
  ) => {
    if (equippedNids.has(item.nid) && !overrideTintHex) {
      onChangeEquippedAssets(equippedAssets.filter((a) => a.nid !== item.nid));
      return;
    }

    setLoadingNids((prev) => new Set(prev).add(item.nid));
    setCatalogError(null);
    try {
      const parsed = await fetchParsedMhCloAsset(item.nid);
      const nextItem: EquippedMakeHumanAsset = {
        nid: item.nid,
        title: item.title,
        slot: item.slot,
        license: item.license,
        thumbProxyUrl: item.thumbProxyUrl,
        tintHex: overrideTintHex || parsed.diffuseColorHex || '#3B4252',
        useOriginalTexture: preferOriginalTexture && parsed.hasDiffuseTexture,
        parsed,
      };

      const filtered = equippedAssets.filter((existing) => {
        if (existing.nid === item.nid) return false;
        if (SINGLE_SLOT_SET.has(item.slot) && existing.slot === item.slot) return false;
        // Full outfit replaces top + bottom to avoid overlap
        if (item.slot === 'full_outfit' && (existing.slot === 'top' || existing.slot === 'bottom')) {
          return false;
        }
        if ((item.slot === 'top' || item.slot === 'bottom') && existing.slot === 'full_outfit') {
          return false;
        }
        return true;
      });

      onChangeEquippedAssets([...filtered, nextItem]);
    } catch (err: unknown) {
      setCatalogError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingNids((prev) => {
        const next = new Set(prev);
        next.delete(item.nid);
        return next;
      });
    }
  };

  const handleAiMatchFromBaseImage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatchError(null);
    if (!matchFile && !hasProjectSheet && !matchPrompt.trim()) {
      setMatchError('Envie uma imagem de referência ou descreva as roupas desejadas.');
      return;
    }

    setMatchLoading(true);
    try {
      const fd = new FormData();
      fd.append('projectId', projectId);
      fd.append('cc0Only', String(cc0Only));
      if (matchPrompt.trim()) fd.append('prompt', matchPrompt.trim());
      if (matchFile) {
        const compressed = await compressImageFile(matchFile);
        fd.append('referenceImage', compressed);
      }

      const data = await safeFetchJson<AiMatchApiResponse>('/api/makehuman-assets/match-image', {
        method: 'POST',
        body: fd,
      });

      setAiResult(data);
      const defaults: Record<string, CatalogSearchItem> = {};
      for (const rec of data.recommendations || []) {
        if (rec.best) defaults[rec.slot] = rec.best;
      }
      setSelectedCandidates(defaults);
    } catch (err: unknown) {
      setMatchError(err instanceof Error ? err.message : String(err));
    } finally {
      setMatchLoading(false);
    }
  };

  const handleEquipAllRecommended = async () => {
    if (!aiResult) return;
    setEquippingAll(true);
    setMatchError(null);
    try {
      const toLoad = aiResult.recommendations
        .map((rec) => ({
          rec,
          item: selectedCandidates[rec.slot] || rec.best,
        }))
        .filter((entry): entry is { rec: AiSlotRecommendation; item: CatalogSearchItem } =>
          Boolean(entry.item)
        );

      const loadedResults = await Promise.allSettled(
        toLoad.map(async ({ rec, item }) => {
          const parsed = await fetchParsedMhCloAsset(item.nid);
          const equipped: EquippedMakeHumanAsset = {
            nid: item.nid,
            title: item.title,
            slot: item.slot,
            license: item.license,
            thumbProxyUrl: item.thumbProxyUrl,
            tintHex: rec.suggestedColorHex || parsed.diffuseColorHex || '#3B4252',
            useOriginalTexture: false,
            parsed,
          };
          return equipped;
        })
      );

      const nextList: EquippedMakeHumanAsset[] = [];
      for (const res of loadedResults) {
        if (res.status === 'fulfilled') {
          nextList.push(res.value);
        }
      }

      if (nextList.length === 0) {
        setMatchError('Não foi possível baixar os assets recomendados. Tente outra peça.');
      } else {
        onChangeEquippedAssets(nextList);
      }
    } catch (err: unknown) {
      setMatchError(err instanceof Error ? err.message : String(err));
    } finally {
      setEquippingAll(false);
    }
  };

  const updateEquippedItem = (nid: number, patch: Partial<EquippedMakeHumanAsset>) => {
    onChangeEquippedAssets(
      equippedAssets.map((a) => (a.nid === nid ? { ...a, ...patch } : a))
    );
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. AI Auto-Matcher Card (Reads Base Sheet Image or Custom Reference) */}
      <form
        onSubmit={handleAiMatchFromBaseImage}
        className="rounded-lg bg-[#0E1117] border border-amber-500/30 p-3 flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Combinar Roupas & Cabelo com Imagem</span>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          A IA analisa {hasProjectSheet && !matchFile ? 'a folha de referência do projeto' : 'sua imagem'} e encontra as roupas e o penteado mais parecidos no catálogo oficial MakeHuman.
        </p>

        <input
          type="text"
          value={matchPrompt}
          onChange={(e) => setMatchPrompt(e.target.value)}
          placeholder="Dica opcional: ex. sobretudo noir escuro, botas, cabelo curto..."
          className="w-full px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
        />

        <div className="flex items-center gap-2">
          <label className="flex-1 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#12161D] text-[11px] text-slate-300 cursor-pointer min-w-0">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {matchFile
                  ? matchFile.name
                  : hasProjectSheet
                    ? 'Usar folha do projeto (ou trocar imagem)'
                    : 'Enviar imagem de referência'}
              </span>
            </span>
            {matchFile && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setMatchFile(null);
                }}
                className="text-slate-400 hover:text-red-400 shrink-0"
              >
                ×
              </button>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => setMatchFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={matchLoading}
          className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {matchLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Analisando imagem e buscando no MakeHuman...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Buscar Roupas & Penteado Parecidos (IA)</span>
            </>
          )}
        </button>

        {matchError && <div className="text-[11px] text-rose-300">{matchError}</div>}

        {/* AI Recommendations Preview & 1-Click Equip All */}
        {aiResult && (
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
            <div className="text-[11px] text-slate-300 leading-snug">{aiResult.summary}</div>

            {aiResult.recommendations.length > 0 && (
              <button
                type="button"
                onClick={handleEquipAllRecommended}
                disabled={equippingAll}
                className="w-full py-1.5 px-2.5 rounded-md bg-emerald-500/20 border border-emerald-500/50 hover:bg-emerald-500/30 text-emerald-200 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {equippingAll ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Encaixando roupas na malha 3D...</span>
                  </>
                ) : (
                  <>
                    <Shirt className="w-3.5 h-3.5" />
                    <span>Vestir Tudo Recomendado ({aiResult.recommendations.length} peças)</span>
                  </>
                )}
              </button>
            )}

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-0.5">
              {aiResult.recommendations.map((rec) => {
                const chosen = selectedCandidates[rec.slot] || rec.best;
                const allChoices = [
                  ...(rec.best ? [rec.best] : []),
                  ...rec.alternatives,
                ].filter((item, idx, arr) => arr.findIndex((x) => x.nid === item.nid) === idx);
                const isBusy = chosen ? loadingNids.has(chosen.nid) : false;
                const isEq = chosen ? equippedNids.has(chosen.nid) : false;

                return (
                  <div
                    key={`${rec.slot}_${rec.description}`}
                    className="p-2 rounded-md bg-[#12161D] border border-slate-800 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full border border-slate-600 shrink-0"
                          style={{ backgroundColor: rec.suggestedColorHex }}
                          title={`Cor extraída: ${rec.suggestedColorHex}`}
                        />
                        <span className="text-[11px] font-semibold text-slate-200 truncate">
                          {rec.label}
                        </span>
                      </div>
                      {chosen && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => equipOrToggleCatalogItem(chosen, rec.suggestedColorHex)}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer shrink-0 ${
                            isEq
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          }`}
                        >
                          {isBusy ? '...' : isEq ? 'Vestido ✓' : 'Vestir'}
                        </button>
                      )}
                    </div>

                    <div className="text-[10px] text-slate-400 truncate" title={rec.description}>
                      {rec.description}
                    </div>

                    {allChoices.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {allChoices.slice(0, 4).map((cand) => {
                          const selected = chosen?.nid === cand.nid;
                          return (
                            <button
                              key={cand.nid}
                              type="button"
                              onClick={() =>
                                setSelectedCandidates((prev) => ({ ...prev, [rec.slot]: cand }))
                              }
                              title={`${cand.title} (${cand.license})`}
                              className={`relative w-11 h-11 rounded overflow-hidden border shrink-0 bg-slate-900 cursor-pointer ${
                                selected
                                  ? 'border-amber-400 ring-1 ring-amber-400/50'
                                  : 'border-slate-700 opacity-75 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={cand.thumbProxyUrl}
                                alt={cand.title}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </form>

      {/* 2. Currently Equipped MakeHuman Pieces (Clothes, Hair & Accessories) with Live Color Swatches */}
      {equippedAssets.length > 0 && (
        <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-300">
              Peças Vestidas & Cores ({equippedAssets.length})
            </span>
            <button
              type="button"
              onClick={() => onChangeEquippedAssets([])}
              className="text-[10px] text-slate-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Limpar tudo</span>
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {equippedAssets.map((eq) => {
              const swatches =
                eq.slot === 'hair' || eq.slot === 'facial_hair'
                  ? HAIR_SWATCHES
                  : eq.slot === 'accessory' || eq.slot === 'hat'
                    ? ACCESSORY_SWATCHES
                    : GARMENT_SWATCHES;
              const defaultHex = eq.parsed.diffuseColorHex || '#3B4252';
              return (
                <div
                  key={eq.nid}
                  className="flex flex-col gap-1.5 p-2 rounded-md bg-[#12161D] border border-slate-800"
                >
                  <div className="flex items-center gap-2">
                    <img
                      src={eq.thumbProxyUrl}
                      alt={eq.title}
                      className="w-9 h-9 rounded object-cover bg-slate-900 border border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-semibold text-amber-300 shrink-0">
                          {SLOT_LABELS_PT[eq.slot] || eq.slot}
                        </span>
                        <span className="text-[11px] font-medium text-slate-200 truncate" title={eq.title}>
                          {eq.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0E1117] border border-slate-700 text-[10px] text-slate-300 cursor-pointer">
                          <input
                            type="color"
                            value={eq.tintHex}
                            onChange={(e) =>
                              updateEquippedItem(eq.nid, {
                                tintHex: e.target.value,
                                useOriginalTexture: false,
                              })
                            }
                            className="w-4 h-3.5 rounded bg-transparent border-0 cursor-pointer"
                            title="Escolher qualquer cor personalizada"
                          />
                          <span className="font-mono text-[9px] uppercase text-slate-400">
                            {eq.tintHex}
                          </span>
                        </label>
                        {eq.parsed.hasDiffuseTexture && (
                          <button
                            type="button"
                            onClick={() =>
                              updateEquippedItem(eq.nid, {
                                useOriginalTexture: !eq.useOriginalTexture,
                              })
                            }
                            className={`px-1.5 py-0.5 rounded text-[9px] font-medium inline-flex items-center gap-1 cursor-pointer border ${
                              eq.useOriginalTexture
                                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                            title="Alternar entre Cor Personalizada (mantendo dobras/fios) e Textura Original MakeHuman"
                          >
                            {eq.useOriginalTexture ? (
                              <>
                                <ImageIcon className="w-2.5 h-2.5" />
                                <span>Original</span>
                              </>
                            ) : (
                              <>
                                <Palette className="w-2.5 h-2.5" />
                                <span>Cor</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateEquippedItem(eq.nid, {
                              tintHex: defaultHex,
                              useOriginalTexture: false,
                            })
                          }
                          className="p-0.5 text-slate-500 hover:text-amber-300 cursor-pointer"
                          title="Restaurar cor padrão da peça"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeEquippedAssets(equippedAssets.filter((a) => a.nid !== eq.nid))
                      }
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0 self-start"
                      title="Remover peça"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick Swatches for instant recoloring */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {swatches.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          updateEquippedItem(eq.nid, {
                            tintHex: hex,
                            useOriginalTexture: false,
                          })
                        }
                        className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                          !eq.useOriginalTexture && eq.tintHex.toLowerCase() === hex.toLowerCase()
                            ? 'border-amber-400 scale-110'
                            : 'border-slate-700 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2B. Quick Color Controls for Base Procedural Hair (when no MakeHuman hair is equipped) */}
      {!equippedAssets.some((a) => a.slot === 'hair') && onChangeBaseHairColors && (
        <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-200">
              Cor do Cabelo Atual
            </span>
            <div className="flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#12161D] border border-slate-700 text-[10px] text-slate-300 cursor-pointer">
                <span>Base</span>
                <input
                  type="color"
                  value={baseHairHex}
                  onChange={(e) => onChangeBaseHairColors(e.target.value, baseHairAccentHex)}
                  className="w-4 h-3.5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#12161D] border border-slate-700 text-[10px] text-slate-300 cursor-pointer">
                <span>Mecha</span>
                <input
                  type="color"
                  value={baseHairAccentHex}
                  onChange={(e) => onChangeBaseHairColors(baseHairHex, e.target.value)}
                  className="w-4 h-3.5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {HAIR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onChangeBaseHairColors(hex, baseHairAccentHex)}
                className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                  baseHairHex.toLowerCase() === hex.toLowerCase()
                    ? 'border-amber-400 scale-110'
                    : 'border-slate-700 hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>
      )}

      {/* 2C. Quick Color Controls for Project 3D Accessories (Stage 7/8 items) */}
      {projectAccessories.length > 0 && onChangeAccessoryColor && (
        <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200">
              Cores dos Acessórios ({projectAccessories.length})
            </span>
            <span className="text-[9px] text-slate-500">Visíveis nas etapas 7 e 8</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {projectAccessories.map((acc) => {
              let cfg: { primary_hex?: string; secondary_hex?: string } = {};
              try {
                cfg = JSON.parse(acc.mesh_config_json || '{}');
              } catch {
                cfg = {};
              }
              const ov = accessoryColors[acc.id];
              const pHex = ov?.primary || cfg.primary_hex || '#D4A359';
              const sHex = ov?.secondary || cfg.secondary_hex || '#475569';
              const isEnabled = !enabledAccessoryIds || enabledAccessoryIds.has(acc.id);
              return (
                <div
                  key={acc.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800 ${
                    isEnabled ? '' : 'opacity-50'
                  }`}
                >
                  <span className="text-[11px] text-slate-200 truncate flex-1" title={acc.name}>
                    {acc.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0E1117] border border-slate-700 text-[9px] text-slate-400 cursor-pointer"
                      title="Cor principal do acessório"
                    >
                      <span>Cor</span>
                      <input
                        type="color"
                        value={pHex}
                        onChange={(e) => onChangeAccessoryColor(acc.id, { primary: e.target.value })}
                        className="w-4 h-3.5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0E1117] border border-slate-700 text-[9px] text-slate-400 cursor-pointer"
                      title="Cor secundária / detalhe"
                    >
                      <span>Det.</span>
                      <input
                        type="color"
                        value={sHex}
                        onChange={(e) =>
                          onChangeAccessoryColor(acc.id, { secondary: e.target.value })
                        }
                        className="w-4 h-3.5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2D. Independent Eye Colors (Heterochromia) */}
      {onChangeEyes && (
        <EyeColorControlCard
          eyeLeftHex={eyeLeftHex}
          eyeRightHex={eyeRightHex}
          onChangeEyes={onChangeEyes}
          onFocusFace={onFocusFace}
        />
      )}

      {/* 2E. Export Complete Character Markdown Blueprint (.md) */}
      {onDownloadMarkdown && (
        <div className="rounded-lg bg-[#0E1117] border border-emerald-500/35 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>Exportar Ficha p/ Replicar (.md)</span>
            </span>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Salva arquivo Markdown com gênero, todas as medidas do corpo/rosto, cores dos olhos e URLs, códigos e cores de cada roupa, cabelo e acessório.
          </p>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="w-full py-1.5 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Salvar Ficha Completa (.md)</span>
          </button>
        </div>
      )}

      {/* 3. MakeHuman Community Catalog Search & Browser */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-300">
            Catálogo MakeHuman ({catalogTotal})
          </span>
          <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={cc0Only}
              onChange={(e) => setCc0Only(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Só CC0</span>
          </label>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar: jaqueta, sobretudo, jeans, botas, dreads..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {SLOT_FILTERS.map((sf) => (
            <button
              key={sf.id}
              type="button"
              onClick={() => setActiveSlot(sf.id)}
              className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                activeSlot === sf.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                  : 'bg-[#0E1117] text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              {sf.label}
            </button>
          ))}
        </div>

        {catalogError && <div className="text-[11px] text-rose-300">{catalogError}</div>}

        {catalogLoading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Pesquisando catálogo...</span>
          </div>
        ) : catalogItems.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Nenhum asset encontrado para essa busca.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {catalogItems.map((item) => {
              const isBusy = loadingNids.has(item.nid);
              const isEq = equippedNids.has(item.nid);
              return (
                <button
                  key={item.nid}
                  type="button"
                  disabled={isBusy}
                  onClick={() => equipOrToggleCatalogItem(item)}
                  className={`group flex flex-col rounded-lg overflow-hidden border text-left transition-colors cursor-pointer bg-[#0E1117] ${
                    isEq
                      ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                      : 'border-slate-800 hover:border-amber-500/60'
                  }`}
                >
                  <div className="relative aspect-square w-full bg-slate-900 overflow-hidden">
                    <img
                      src={item.thumbProxyUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-mono text-slate-300">
                      {item.license}
                    </span>
                    {isBusy && (
                      <div className="absolute inset-0 bg-slate-950/75 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                      </div>
                    )}
                    {isEq && !isBusy && (
                      <span className="absolute top-1 right-1 p-1 rounded-full bg-emerald-500 text-slate-950">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <div className="p-1.5 flex flex-col gap-0.5">
                    <div className="text-[11px] font-medium text-slate-200 truncate" title={item.title}>
                      {item.title}
                    </div>
                    <div className="text-[9px] text-slate-500 truncate">{item.rawCategory}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
