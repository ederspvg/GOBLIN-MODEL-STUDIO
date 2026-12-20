import { useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import type { AccessoryRecord, MorphologyParams } from '../types/character';
import type { ColorOverridePair } from '../three/AccessoryBuilder';
import {
  fetchParsedMhCloAsset,
  type FittedAssetReport,
  type MakeHumanBasemesh,
  type EquippedMakeHumanAsset,
  type MakeHumanSlot,
  type ParsedMhCloAsset,
} from '../three/MhCloFitter';
import { compressImageFile, safeFetchJson } from '../utils/safeFetchJson';
import { EyeColorControlCard, type EyeConfigPatch } from './EyeColorControlCard';
import { EyeShapeControlCard, type EyeShapePatch } from './EyeShapeControlCard';

export const POLY_BUDGET_TRIS_LIMIT = 10_000;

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
  basemesh?: MakeHumanBasemesh;
  rawBasemesh?: string | null;
  isSuspiciousSourceMesh?: boolean;
  suspiciousReasons?: string[];
}

interface SearchApiResponse {
  total: number;
  items: CatalogSearchItem[];
  slotCounts?: Record<string, number>;
}

interface ProbeBasemeshResponse {
  results: Record<string, { basemesh: MakeHumanBasemesh; rawBasemesh: string | null }>;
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
  fitReports?: Record<number, FittedAssetReport>;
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
  eyeLeftPack?: string;
  eyeLeftTexture?: string;
  eyeRightPack?: string;
  eyeRightTexture?: string;
  eyeIrisDiscPct?: number;
  morphologyParams?: MorphologyParams;
  onChangeEyeShape?: (patch: EyeShapePatch) => void;
  onChangeEyeConfig?: (patch: EyeConfigPatch) => void;
  onFocusFace?: () => void;
  onDownloadMarkdown?: () => void;
}

const SLOT_LABELS_PT: Record<MakeHumanSlot, string> = {
  hair: 'Cabelo',
  eyebrows: 'Sobrancelhas',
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
  { id: 'eyebrows', label: 'Sobrancelhas' },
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
  'eyebrows',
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

function BasemeshBadge({ basemesh }: { basemesh?: MakeHumanBasemesh }) {
  if (basemesh === 'hm09') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[9px] font-mono font-medium text-sky-200"
        title="Selo informativo do header .mhclo: basemesh hm09"
      >
        hm09
      </span>
    );
  }
  if (basemesh === 'hm08') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-600 text-[9px] font-mono font-medium text-slate-200"
        title="Selo informativo do header .mhclo: basemesh hm08 (escolha sempre liberada — teste no preview 3D)"
      >
        hm08
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[9px] font-mono text-slate-400"
      title="Campo basemesh do .mhclo lido automaticamente"
    >
      .mhclo
    </span>
  );
}

export function MakeHumanWardrobePanel({
  projectId,
  hasProjectSheet,
  equippedAssets,
  fitReports = {},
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
  eyeLeftPack,
  eyeLeftTexture,
  eyeRightPack,
  eyeRightTexture,
  eyeIrisDiscPct,
  morphologyParams,
  onChangeEyeShape,
  onChangeEyeConfig,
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
  const [probedBasemeshMap, setProbedBasemeshMap] = useState<Record<number, MakeHumanBasemesh>>({});
  const [inspectedSuspiciousMap, setInspectedSuspiciousMap] = useState<
    Record<number, { isSuspicious: boolean; reasons: string[] }>
  >({});
  const probedAttemptedRef = useRef<Set<number>>(new Set());

  // Polygon budget calculation across all equipped MakeHuman pieces
  const polyBudget = useMemo(() => {
    const pieces = equippedAssets.map((eq) => {
      const tris =
        eq.parsed.objTriCount ||
        Math.round((eq.parsed.indices?.length || 0) / 3) ||
        0;
      return { eq, tris };
    });
    const totalTris = pieces.reduce((acc, p) => acc + p.tris, 0);
    const overBudget = totalTris > POLY_BUDGET_TRIS_LIMIT;
    const pct = Math.min(100, Math.round((totalTris / POLY_BUDGET_TRIS_LIMIT) * 100));
    const suggestedGlobalRatio = overBudget
      ? Number(Math.max(0.15, (POLY_BUDGET_TRIS_LIMIT * 0.92) / Math.max(1, totalTris)).toFixed(2))
      : 1.0;
    const heavyPieces = pieces
      .filter((p) => p.tris > 1500)
      .sort((a, b) => b.tris - a.tris);
    return { totalTris, overBudget, pct, suggestedGlobalRatio, heavyPieces, pieces };
  }, [equippedAssets]);

  const distortedFitCount = useMemo(
    () =>
      equippedAssets.filter((a) => fitReports[a.nid]?.status === 'distorcao_visivel').length,
    [equippedAssets, fitReports]
  );

  // Debounced search against MakeHuman Community catalog (ALL hm08 & hm09 assets always visible!)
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

  // Gentle background probe of visible unprobed items so informational hm08 / hm09 badges populate progressively
  useEffect(() => {
    const unprobed = catalogItems
      .filter(
        (item) =>
          (!item.basemesh || item.basemesh === 'unknown') &&
          !probedBasemeshMap[item.nid] &&
          !probedAttemptedRef.current.has(item.nid)
      )
      .slice(0, 8)
      .map((item) => item.nid);

    if (unprobed.length === 0) return;
    for (const nid of unprobed) probedAttemptedRef.current.add(nid);

    let cancelled = false;
    (async () => {
      try {
        const res = await safeFetchJson<ProbeBasemeshResponse>(
          '/api/makehuman-assets/probe-basemesh',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nids: unprobed }),
          }
        );
        if (cancelled || !res.results) return;
        setProbedBasemeshMap((prev) => {
          const next = { ...prev };
          for (const [k, v] of Object.entries(res.results)) {
            const n = Number(k);
            if (Number.isFinite(n) && v?.basemesh) {
              next[n] = v.basemesh;
            }
          }
          return next;
        });
      } catch {
        // Non-fatal background probe
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [catalogItems, probedBasemeshMap]);

  const equippedNids = new Set(equippedAssets.map((a) => a.nid));

  const commitEquippedAsset = (
    item: CatalogSearchItem,
    parsed: ParsedMhCloAsset,
    tintHex: string,
    preferOriginalTexture: boolean
  ) => {
    const nextItem: EquippedMakeHumanAsset = {
      nid: item.nid,
      title: item.title,
      slot: item.slot,
      license: item.license,
      thumbProxyUrl: item.thumbProxyUrl,
      tintHex,
      useOriginalTexture: preferOriginalTexture && parsed.hasDiffuseTexture,
      parsed,
    };

    const filtered = equippedAssets.filter((existing) => {
      if (existing.nid === item.nid) return false;
      if (SINGLE_SLOT_SET.has(item.slot) && existing.slot === item.slot) return false;
      if (item.slot === 'full_outfit' && (existing.slot === 'top' || existing.slot === 'bottom')) {
        return false;
      }
      if ((item.slot === 'top' || item.slot === 'bottom') && existing.slot === 'full_outfit') {
        return false;
      }
      return true;
    });

    onChangeEquippedAssets([...filtered, nextItem]);
  };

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
      if (parsed.basemesh) {
        setProbedBasemeshMap((prev) => ({ ...prev, [item.nid]: parsed.basemesh! }));
      }
      if (parsed.sourceMeshStats) {
        setInspectedSuspiciousMap((prev) => ({
          ...prev,
          [item.nid]: {
            isSuspicious: parsed.sourceMeshStats!.isSuspiciousSourceMesh,
            reasons: parsed.sourceMeshStats!.suspiciousReasons,
          },
        }));
      }
      const inheritedHairHex =
        item.slot === 'eyebrows'
          ? equippedAssets.find((a) => a.slot === 'hair')?.tintHex ||
            equippedAssets.find((a) => a.slot === 'facial_hair')?.tintHex ||
            baseHairHex ||
            '#281F1A'
          : undefined;
      const chosenHex = overrideTintHex || inheritedHairHex || parsed.diffuseColorHex || '#3B4252';
      // Always apply full .mhclo barycentric fit directly in the 3D viewport — NEVER block by hm08!
      commitEquippedAsset(item, parsed, chosenHex, preferOriginalTexture);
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
          if (parsed.basemesh) {
            setProbedBasemeshMap((prev) => ({ ...prev, [item.nid]: parsed.basemesh! }));
          }
          if (parsed.sourceMeshStats) {
            setInspectedSuspiciousMap((prev) => ({
              ...prev,
              [item.nid]: {
                isSuspicious: parsed.sourceMeshStats!.isSuspiciousSourceMesh,
                reasons: parsed.sourceMeshStats!.suspiciousReasons,
              },
            }));
          }
          return { rec, item, parsed };
        })
      );

      const nextList: EquippedMakeHumanAsset[] = [];

      for (const res of loadedResults) {
        if (res.status !== 'fulfilled') continue;
        const { rec, item, parsed } = res.value;
        nextList.push({
          nid: item.nid,
          title: item.title,
          slot: item.slot,
          license: item.license,
          thumbProxyUrl: item.thumbProxyUrl,
          tintHex: rec.suggestedColorHex || parsed.diffuseColorHex || '#3B4252',
          useOriginalTexture: false,
          parsed,
        });
      }

      if (nextList.length > 0) {
        onChangeEquippedAssets(nextList);
      } else {
        setMatchError('Não foi possível baixar os assets recomendados. Tente outra peça.');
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

  // Merge probed informational basemesh & mesh quality badges WITHOUT hiding or reordering by hm08/hm09
  const visibleCatalogItems = useMemo(() => {
    return catalogItems.map((item) => {
      const inspected = inspectedSuspiciousMap[item.nid];
      return {
        ...item,
        basemesh: probedBasemeshMap[item.nid] || item.basemesh || 'unknown',
        isSuspiciousSourceMesh:
          inspected !== undefined ? inspected.isSuspicious : item.isSuspiciousSourceMesh,
        suspiciousReasons: inspected !== undefined ? inspected.reasons : item.suspiciousReasons,
      };
    });
  }, [catalogItems, probedBasemeshMap, inspectedSuspiciousMap]);

  return (
    <div className="flex flex-col gap-3.5">
      {/* 0. LIVE POLYGON BUDGET CARD (10,000 TRIS CEILING FOR GODOT 4.8) */}
      <div
        className={`rounded-lg p-2.5 border flex flex-col gap-1.5 ${
          polyBudget.overBudget
            ? 'bg-rose-950/40 border-rose-500/60'
            : 'bg-[#0E1117] border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
            <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Orçamento de Polígonos (Assets)</span>
          </span>
          <span
            className={`font-mono text-[11px] font-bold tabular-nums ${
              polyBudget.overBudget
                ? 'text-rose-300'
                : polyBudget.pct >= 80
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {polyBudget.totalTris.toLocaleString('pt-BR')} / {POLY_BUDGET_TRIS_LIMIT.toLocaleString('pt-BR')} tris
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
          <div
            className={`h-full transition-all ${
              polyBudget.overBudget
                ? 'bg-rose-500'
                : polyBudget.pct >= 80
                  ? 'bg-amber-400'
                  : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, polyBudget.pct)}%` }}
          />
        </div>

        {polyBudget.overBudget ? (
          <div className="text-[10px] text-rose-200 leading-snug">
            <strong>Acima do teto de 10.000 tris!</strong> No Blender 5.3 aplique modificador{' '}
            <code>Decimate (Collapse)</code> com ratio sugerido de{' '}
            <code className="px-1 rounded bg-rose-900/70">{polyBudget.suggestedGlobalRatio}</code>
            {polyBudget.heavyPieces.length > 0 && (
              <>
                {' '}
                (mais pesada:{' '}
                <strong>{polyBudget.heavyPieces[0].eq.title}</strong> com{' '}
                {polyBudget.heavyPieces[0].tris.toLocaleString('pt-BR')} tris).
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>Teto recomendado p/ Godot 4.8: 10.000 tris</span>
            {distortedFitCount > 0 ? (
              <span className="text-rose-300 font-semibold inline-flex items-center gap-0.5">
                <AlertTriangle className="w-3 h-3" /> {distortedFitCount}× distorção no preview
              </span>
            ) : (
              <span className="text-emerald-400 inline-flex items-center gap-0.5">
                <ShieldCheck className="w-3 h-3" /> Encaixes 3D OK
              </span>
            )}
          </div>
        )}
      </div>

      {/* 1. AI Auto-Matcher Card */}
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
          A IA analisa {hasProjectSheet && !matchFile ? 'a folha de referência do projeto' : 'sua imagem'} e aplica o fit 3D completo (<code>.mhclo</code>) direto no modelo para você validar visualmente no viewport.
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

        {matchError && <div className="text-[11px] text-rose-300 leading-snug">{matchError}</div>}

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
                    <span>Aplicando fit 3D (.mhclo) no viewport...</span>
                  </>
                ) : (
                  <>
                    <Shirt className="w-3.5 h-3.5" />
                    <span>Vestir e Testar Tudo ({aiResult.recommendations.length} slots)</span>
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
                const chosenBasemesh = chosen
                  ? probedBasemeshMap[chosen.nid] || chosen.basemesh
                  : undefined;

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
                        {chosen && <BasemeshBadge basemesh={chosenBasemesh} />}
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
                              title={`${cand.title} · ${cand.license} · por ${cand.author}`}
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

      {/* 2. Currently Equipped MakeHuman Pieces */}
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
                eq.slot === 'hair' || eq.slot === 'eyebrows' || eq.slot === 'facial_hair'
                  ? HAIR_SWATCHES
                  : eq.slot === 'accessory' || eq.slot === 'hat'
                    ? ACCESSORY_SWATCHES
                    : GARMENT_SWATCHES;
              const defaultHex = eq.parsed.diffuseColorHex || '#3B4252';
              const tris =
                eq.parsed.objTriCount || Math.round((eq.parsed.indices?.length || 0) / 3) || 0;
              const fitReport = fitReports[eq.nid];
              const isDistorted = fitReport?.status === 'distorcao_visivel';
              const srcStats = eq.parsed.sourceMeshStats;
              const isSuspicious = Boolean(srcStats?.isSuspiciousSourceMesh);
              return (
                <div
                  key={eq.nid}
                  className={`flex flex-col gap-1.5 p-2 rounded-md border ${
                    isDistorted
                      ? 'bg-rose-950/25 border-rose-500/60'
                      : isSuspicious
                        ? 'bg-amber-950/20 border-amber-500/45'
                        : 'bg-[#12161D] border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <img
                      src={eq.thumbProxyUrl}
                      alt={eq.title}
                      className="w-9 h-9 rounded object-cover bg-slate-900 border border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-semibold text-amber-300 shrink-0">
                          {SLOT_LABELS_PT[eq.slot] || eq.slot}
                        </span>
                        <BasemeshBadge basemesh={eq.parsed.basemesh} />
                        {fitReport ? (
                          isDistorted ? (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/60 text-[9px] font-semibold text-rose-200"
                              title={fitReport.reasons.join(' | ')}
                            >
                              <AlertTriangle className="w-2.5 h-2.5" /> Distorção no preview
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/45 text-[9px] font-semibold text-emerald-300"
                              title="Fit baricêntrico .mhclo validado sem distorção visível"
                            >
                              Encaixe OK ✓
                            </span>
                          )
                        ) : null}
                        {isSuspicious && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/55 text-[9px] font-semibold text-amber-200"
                            title={srcStats?.suspiciousReasons.join(' | ')}
                          >
                            malha suspeita — testar no preview
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-200 truncate mt-0.5" title={eq.title}>
                        {eq.title}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate mt-0.5">
                        NID {eq.nid} · {eq.license} · por {eq.parsed.author || 'MakeHuman'} ·{' '}
                        <span className="font-mono text-slate-300">
                          {tris.toLocaleString('pt-BR')} tris
                        </span>
                        {srcStats && (
                          <span className="font-mono text-slate-400">
                            {' '}
                            · &gt;2×med: {srcStats.longEdgeRatioPct.toFixed(1)}%
                          </span>
                        )}
                      </div>
                      {isDistorted && fitReport && fitReport.reasons.length > 0 && (
                        <div className="text-[9px] text-rose-200/95 bg-rose-950/40 border border-rose-500/30 rounded px-1.5 py-1 mt-1 leading-snug">
                          {fitReport.reasons.join(' · ')}
                        </div>
                      )}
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
                            title="Alternar entre Cor Personalizada (tint multiplicativo) e Textura Original MakeHuman"
                          >
                            {eq.useOriginalTexture ? (
                              <>
                                <ImageIcon className="w-2.5 h-2.5" />
                                <span>Original</span>
                              </>
                            ) : (
                              <>
                                <Palette className="w-2.5 h-2.5" />
                                <span>Tint</span>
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

      {/* 2B. Quick Color Controls for Base Procedural Hair */}
      {!equippedAssets.some((a) => a.slot === 'hair') && onChangeBaseHairColors && (
        <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-200">
              Cor do Cabelo Atual (Preview)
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

      {/* 2C. Quick Color Controls for Project 3D Accessories */}
      {projectAccessories.length > 0 && onChangeAccessoryColor && (
        <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200">
              Acessórios do Projeto ({projectAccessories.length})
            </span>
            <span className="text-[9px] text-slate-500">Procedural (sem malha externa)</span>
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

      {/* 2D-0. MakeHuman CC0 Eye Shape Targets */}
      {morphologyParams && onChangeEyeShape && (
        <EyeShapeControlCard
          params={morphologyParams}
          onChangeEyeShape={onChangeEyeShape}
          onFocusFace={onFocusFace}
        />
      )}

      {/* 2D. Calibrated Eye Packs & Heterochromia */}
      {onChangeEyeConfig && (
        <EyeColorControlCard
          eyeLeftHex={eyeLeftHex}
          eyeRightHex={eyeRightHex}
          eyeLeftPack={eyeLeftPack}
          eyeLeftTexture={eyeLeftTexture}
          eyeRightPack={eyeRightPack}
          eyeRightTexture={eyeRightTexture}
          eyeIrisDiscPct={eyeIrisDiscPct}
          onChangeEyeConfig={onChangeEyeConfig}
          onFocusFace={onFocusFace}
        />
      )}

      {/* 2E. Export Verifiable Character Markdown Blueprint (.md) */}
      {onDownloadMarkdown && (
        <div className="rounded-lg bg-[#0E1117] border border-emerald-500/35 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>Exportar Ficha Verificável (.md)</span>
            </span>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Gera Markdown completo para Blender 5.3 + MPFB2 + Godot 4.8: URLs diretas, SHA-256, tint multiplicativo RGB, mapa MPFB2, packs de olho + disco %, orçamento de tris e GDShader Noir completo.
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
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-semibold text-slate-300">
            Catálogo MakeHuman ({catalogTotal})
          </span>
          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={cc0Only}
                onChange={(e) => setCc0Only(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Só CC0</span>
            </label>
          </div>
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
        ) : visibleCatalogItems.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Nenhum asset encontrado para essa busca.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {visibleCatalogItems.map((item) => {
              const isBusy = loadingNids.has(item.nid);
              const isEq = equippedNids.has(item.nid);
              const isSuspicious = Boolean(item.isSuspiciousSourceMesh);
              return (
                <button
                  key={item.nid}
                  type="button"
                  disabled={isBusy}
                  onClick={() => equipOrToggleCatalogItem(item)}
                  className={`group flex flex-col rounded-lg overflow-hidden border text-left transition-colors cursor-pointer bg-[#0E1117] ${
                    isEq
                      ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                      : isSuspicious
                        ? 'border-amber-500/55 hover:border-amber-400'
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
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-mono text-slate-200">
                      {item.license}
                    </span>
                    <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between gap-1">
                      <BasemeshBadge basemesh={item.basemesh} />
                      {isSuspicious && (
                        <span
                          className="px-1 py-0.5 rounded bg-amber-500/90 text-slate-950 text-[8px] font-bold leading-none truncate"
                          title={item.suspiciousReasons?.join(' | ') || 'Malha suspeita — testar no preview'}
                        >
                          malha suspeita
                        </span>
                      )}
                    </div>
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
                    <div className="text-[9px] text-slate-400 truncate" title={`Autor: ${item.author}`}>
                      por {item.author || 'MakeHuman'}
                    </div>
                    {isSuspicious ? (
                      <div className="text-[8px] font-semibold text-amber-300 truncate">
                        malha suspeita — testar no preview
                      </div>
                    ) : (
                      <div className="text-[9px] text-slate-500 truncate">{item.rawCategory}</div>
                    )}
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
