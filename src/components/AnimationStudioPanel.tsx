import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  Search,
  Upload,
  Check,
  X,
  Wrench,
  Film,
  Loader2,
  Download,
} from 'lucide-react';
import type { AnimationCategory, AnimationClipName } from '../types/character';
import {
  ANIMATION_CATEGORY_LABELS,
  GAME_ANIMATION_CATALOG,
} from '../three/GameActionAnimations';
import {
  fetchAndParseMakeHumanBvhPose,
  parseBvhText,
  type ParsedBvhClip,
} from '../three/MakeHumanBvhRetargeter';
import { safeFetchJson } from '../utils/safeFetchJson';

type AnimSubTab = 'gameplay' | 'makehuman_bvh';
type MhPoseCategory =
  | 'all'
  | 'locomotion'
  | 'combat'
  | 'firearms'
  | 'melee_weapons'
  | 'swimming'
  | 'climbing_stealth'
  | 'vehicle_sit'
  | 'equipment_social';

interface MakeHumanPoseCatalogItem {
  nid: number;
  title: string;
  author: string;
  license: string;
  category: string;
  thumbUrl: string;
  bvhUrl: string;
  tags: string[];
}

interface MakeHumanPoseSearchResponse {
  total: number;
  items: MakeHumanPoseCatalogItem[];
}

const MH_POSE_CATEGORY_TABS: Array<{ id: MhPoseCategory; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'locomotion', label: 'Locomoção' },
  { id: 'combat', label: 'Luta' },
  { id: 'firearms', label: 'Armas Fogo' },
  { id: 'melee_weapons', label: 'Armas Brancas' },
  { id: 'swimming', label: 'Água / Mergulho' },
  { id: 'climbing_stealth', label: 'Escalada / Furtivo' },
  { id: 'vehicle_sit', label: 'Veículos / Sentado' },
  { id: 'equipment_social', label: 'Equip. / Social' },
];

const GAMEPLAY_CATEGORIES: Array<AnimationCategory | 'all'> = [
  'all',
  'locomotion',
  'melee_combat',
  'stylish_poses',
  'stealth_acrobatics',
  'climbing',
  'water_diving',
  'firearms',
  'melee_weapons',
  'vehicles',
  'equipment',
];

const PROP_BADGE_LABELS: Record<string, string> = {
  pistol: 'Pistola',
  rifle: 'Rifle',
  blade: 'Faca',
  axe: 'Machado',
  camera: 'Câmera',
  smartphone: 'Celular',
  flashlight: 'Lanterna',
  steering_wheel: 'Volante',
};

interface AnimationStudioPanelProps {
  activeClip: AnimationClipName;
  activeBvhClip: ParsedBvhClip | null;
  isPlaying: boolean;
  playbackSpeed: number;
  showPreviewProps: boolean;
  exportAnimationIds: Set<AnimationClipName>;
  onSelectClip: (clip: AnimationClipName) => void;
  onSelectBvhClip: (clip: ParsedBvhClip | null) => void;
  onTogglePlay: () => void;
  onChangePlaybackSpeed: (speed: number) => void;
  onTogglePreviewProps: (show: boolean) => void;
  onChangeExportAnimationIds: (next: Set<AnimationClipName>) => void;
}

export function AnimationStudioPanel({
  activeClip,
  activeBvhClip,
  isPlaying,
  playbackSpeed,
  showPreviewProps,
  exportAnimationIds,
  onSelectClip,
  onSelectBvhClip,
  onTogglePlay,
  onChangePlaybackSpeed,
  onTogglePreviewProps,
  onChangeExportAnimationIds,
}: AnimationStudioPanelProps) {
  const [subTab, setSubTab] = useState<AnimSubTab>('gameplay');
  const [gameCategory, setGameCategory] = useState<AnimationCategory | 'all'>('all');
  const [gameQuery, setGameQuery] = useState('');

  // MakeHuman Community BVH Catalog state
  const [mhQuery, setMhQuery] = useState('');
  const [mhCategory, setMhCategory] = useState<MhPoseCategory>('all');
  const [mhCc0Only, setMhCc0Only] = useState(false);
  const [mhItems, setMhItems] = useState<MakeHumanPoseCatalogItem[]>([]);
  const [mhTotalCatalog, setMhTotalCatalog] = useState<number>(290);
  const [mhLoading, setMhLoading] = useState(false);
  const [mhApplyingNid, setMhApplyingNid] = useState<number | null>(null);
  const [mhError, setMhError] = useState<string | null>(null);

  const filteredGameClips = useMemo(() => {
    const q = gameQuery.trim().toLowerCase();
    return GAME_ANIMATION_CATALOG.filter((clip) => {
      if (gameCategory !== 'all' && clip.category !== gameCategory) return false;
      if (!q) return true;
      return (
        clip.label.toLowerCase().includes(q) ||
        clip.id.toLowerCase().includes(q) ||
        ANIMATION_CATEGORY_LABELS[clip.category].toLowerCase().includes(q)
      );
    });
  }, [gameCategory, gameQuery]);

  // Fetch official MakeHuman Community BVH poses when switching to BVH tab or changing filters
  useEffect(() => {
    if (subTab !== 'makehuman_bvh') return;
    let active = true;
    const timer = window.setTimeout(() => {
      setMhLoading(true);
      setMhError(null);
      const params = new URLSearchParams();
      if (mhQuery.trim()) params.set('q', mhQuery.trim());
      if (mhCategory !== 'all') params.set('category', mhCategory);
      if (mhCc0Only) params.set('cc0Only', 'true');
      params.set('limit', '60');

      safeFetchJson<MakeHumanPoseSearchResponse>(`/api/makehuman-poses/search?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setMhItems(Array.isArray(res.items) ? res.items : []);
          if (typeof res.total === 'number' && !mhQuery.trim() && mhCategory === 'all' && !mhCc0Only) {
            setMhTotalCatalog(res.total);
          }
        })
        .catch((err) => {
          if (!active) return;
          setMhError(err instanceof Error ? err.message : 'Erro ao buscar catálogo MakeHuman BVH');
        })
        .finally(() => {
          if (active) setMhLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [subTab, mhQuery, mhCategory, mhCc0Only]);

  const handleToggleExportClip = (id: AnimationClipName) => {
    if (id === 'T_Pose') return;
    const next = new Set(exportAnimationIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeExportAnimationIds(next);
  };

  const handleSelectEssentialExports = () => {
    const next = new Set<AnimationClipName>();
    for (const c of GAME_ANIMATION_CATALOG) {
      if (c.defaultExport) next.add(c.id);
    }
    onChangeExportAnimationIds(next);
  };

  const handleSelectAllExports = () => {
    const next = new Set<AnimationClipName>();
    for (const c of GAME_ANIMATION_CATALOG) {
      if (c.id !== 'T_Pose') next.add(c.id);
    }
    onChangeExportAnimationIds(next);
  };

  const handleApplyMhPose = async (item: MakeHumanPoseCatalogItem) => {
    setMhApplyingNid(item.nid);
    setMhError(null);
    try {
      const parsed = await fetchAndParseMakeHumanBvhPose(item.nid);
      onSelectBvhClip(parsed);
    } catch (err) {
      setMhError(err instanceof Error ? err.message : 'Falha ao carregar BVH MakeHuman');
    } finally {
      setMhApplyingNid(null);
    }
  };

  const handleUploadCustomBvh = async (file: File) => {
    setMhError(null);
    try {
      const text = await file.text();
      const cleanName = file.name.replace(/\.bvh$/i, '');
      const parsed = parseBvhText(text, {
        id: `custom_bvh_${Date.now()}`,
        name: cleanName,
        source: 'custom_upload',
        license: 'Local BVH',
      });
      onSelectBvhClip(parsed);
    } catch (err) {
      setMhError(err instanceof Error ? err.message : 'Arquivo .BVH inválido');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Header & Playback Controls */}
      <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-100 truncate">
              Estúdio de Animações 3D
            </span>
          </div>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 cursor-pointer shrink-0"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pausar' : 'Tocar'}</span>
          </button>
        </div>

        {/* Speed slider */}
        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Velocidade</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {playbackSpeed.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={2.0}
            step={0.05}
            value={playbackSpeed}
            onChange={(e) => onChangePlaybackSpeed(Number(e.target.value))}
            className="w-full accent-amber-500 h-1.5 cursor-pointer"
          />
        </label>

        {/* Held test props toggle */}
        <button
          type="button"
          onClick={() => onTogglePreviewProps(!showPreviewProps)}
          className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
            showPreviewProps
              ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
              : 'bg-[#12161D] border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Wrench className="w-3 h-3 shrink-0" />
            <span className="truncate">Props de Teste (Armas / Câmera / Volante)</span>
          </span>
          <span className="font-mono text-[10px] shrink-0 ml-2">
            {showPreviewProps ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Active MakeHuman/Custom BVH Banner */}
        {activeBvhClip && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/50 text-[11px] text-emerald-200">
            <div className="min-w-0">
              <div className="font-semibold truncate">BVH Ativo: {activeBvhClip.name}</div>
              <div className="text-[10px] text-emerald-300/80">
                {activeBvhClip.frameCount} frame(s) ·{' '}
                {activeBvhClip.isMakeHumanRig ? 'MakeHuman Rig' : 'Mocap BVH'} · Incluído no GLB
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectBvhClip(null)}
              className="p-1 rounded hover:bg-emerald-500/20 text-emerald-200 cursor-pointer shrink-0"
              title="Desativar BVH e voltar para Ações 3D"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Sub-tabs: 42 Gameplay Actions vs 290 MakeHuman Community BVH */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0E1117] border border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('gameplay')}
          className={`py-1.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
            subTab === 'gameplay'
              ? 'bg-slate-800 text-amber-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Ações 3D ({GAME_ANIMATION_CATALOG.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('makehuman_bvh')}
          className={`py-1.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
            subTab === 'makehuman_bvh'
              ? 'bg-slate-800 text-amber-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          MakeHuman BVH ({mhTotalCatalog})
        </button>
      </div>

      {subTab === 'gameplay' ? (
        <div className="flex flex-col gap-2.5">
          {/* Search gameplay animations */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={gameQuery}
              onChange={(e) => setGameQuery(e.target.value)}
              placeholder="Buscar: mergulho, escalada, pistola, carro, celular..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Category filter grid */}
          <div className="flex flex-wrap gap-1">
            {GAMEPLAY_CATEGORIES.map((cat) => {
              const active = gameCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGameCategory(cat)}
                  className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer border transition-colors ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-[#0E1117] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ANIMATION_CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          {/* GLB Export Baking Bar */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-800 text-[10px]">
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Download className="w-3 h-3 text-amber-400" />
              <span>Gravar no GLB ({exportAnimationIds.size})</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSelectEssentialExports}
                className="text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                Essenciais
              </button>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={handleSelectAllExports}
                className="text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                Todas
              </button>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => onChangeExportAnimationIds(new Set())}
                className="text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                Limpar
              </button>
            </div>
          </div>

          {/* Animation list */}
          <div className="flex flex-col gap-1 max-h-[340px] overflow-y-auto pr-0.5">
            {filteredGameClips.map((clip) => {
              const isSelected = !activeBvhClip && activeClip === clip.id;
              const isExported = exportAnimationIds.has(clip.id);
              const propBadge = clip.prop !== 'none' ? PROP_BADGE_LABELS[clip.prop] : null;
              return (
                <div
                  key={clip.id}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md border transition-colors ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/60'
                      : 'bg-[#0E1117] border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  {clip.id !== 'T_Pose' ? (
                    <button
                      type="button"
                      onClick={() => handleToggleExportClip(clip.id)}
                      title="Marcar para gravar dentro do arquivo .GLB (Godot 4.8)"
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                        isExported
                          ? 'bg-amber-500 border-amber-500 text-slate-950'
                          : 'bg-[#12161D] border-slate-700 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  ) : (
                    <div className="w-4 h-4 shrink-0" />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSelectBvhClip(null);
                      onSelectClip(clip.id);
                    }}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div
                      className={`text-[11px] font-medium truncate ${
                        isSelected ? 'text-amber-200' : 'text-slate-200'
                      }`}
                    >
                      {clip.label}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <span>{clip.durationSec.toFixed(1)}s</span>
                      {propBadge && (
                        <>
                          <span>·</span>
                          <span className="text-cyan-400/90">Prop: {propBadge}</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
            {filteredGameClips.length === 0 && (
              <div className="text-[11px] text-slate-500 text-center py-6">
                Nenhuma animação encontrada para "{gameQuery}".
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {/* Custom .BVH Upload */}
          <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#0E1117] text-[11px] text-slate-200 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Importar .BVH próprio (MakeHuman / CMU / Mixamo)</span>
            </span>
            <input
              type="file"
              accept=".bvh"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadCustomBvh(f);
                e.target.value = '';
              }}
            />
          </label>

          {/* Search MakeHuman Community BVH Catalog */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={mhQuery}
                onChange={(e) => setMhQuery(e.target.value)}
                placeholder="Buscar BVH (PT/EN): mergulho, arma, carro, luta..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setMhCc0Only((v) => !v)}
              className={`px-2 py-1.5 rounded-md border text-[10px] font-semibold cursor-pointer shrink-0 ${
                mhCc0Only
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                  : 'bg-[#0E1117] border-slate-800 text-slate-400'
              }`}
              title="Filtrar apenas poses MakeHuman com licença CC0"
            >
              Só CC0
            </button>
          </div>

          {/* MakeHuman Category Pills */}
          <div className="flex flex-wrap gap-1">
            {MH_POSE_CATEGORY_TABS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setMhCategory(cat.id)}
                className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer border transition-colors ${
                  mhCategory === cat.id
                    ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                    : 'bg-[#0E1117] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {mhError && (
            <div className="px-2.5 py-1.5 rounded bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-200">
              {mhError}
            </div>
          )}

          {/* Thumbnail Grid */}
          {mhLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              <span>Consultando poses MakeHuman Community...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-[320px] overflow-y-auto pr-0.5">
              {mhItems.map((item) => {
                const isActive = activeBvhClip?.nid === item.nid;
                const isBusy = mhApplyingNid === item.nid;
                return (
                  <button
                    key={item.nid}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleApplyMhPose(item)}
                    className={`group flex flex-col rounded-lg border overflow-hidden text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      isActive
                        ? 'bg-emerald-500/15 border-emerald-500/70'
                        : 'bg-[#0E1117] border-slate-800 hover:border-amber-500/60'
                    }`}
                  >
                    <div className="relative w-full aspect-square bg-[#181D27] overflow-hidden">
                      <img
                        src={`/api/makehuman-poses/thumb/${item.nid}`}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      {isBusy && (
                        <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center">
                          <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                        </div>
                      )}
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-mono text-slate-300">
                        {item.license}
                      </span>
                    </div>
                    <div className="p-1.5">
                      <div className="text-[11px] font-medium text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{item.author}</div>
                    </div>
                  </button>
                );
              })}
              {mhItems.length === 0 && (
                <div className="col-span-2 text-center py-6 text-[11px] text-slate-500">
                  Nenhuma pose BVH encontrada com esses filtros.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
