import { useState } from 'react';
import {
  Sparkles,
  Sliders,
  Brush,
  Smile,
  Palette,
  Save,
  Trash2,
  Undo2,
  RotateCcw,
  Upload,
  Camera,
  User,
  Check,
  FlipHorizontal2,
  Shirt,
  Film,
} from 'lucide-react';
import type {
  AccessoryRecord,
  AnimationClipName,
  CharacterGender,
  FacialExpressionClipName,
  FacialExpressionWeights,
  HairStyleId,
  MorphologyParams,
  MorphologyPresetRecord,
  ProjectFullState,
  SceneLightSettings,
  SculptBrushMode,
  SculptBrushSettings,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
  UnderwearStyleId,
} from '../types/character';
import { compressImageFile, safeFetchJson } from '../utils/safeFetchJson';
import { ShaderPanel } from './ShaderPanel';
import { MakeHumanWardrobePanel } from './MakeHumanWardrobePanel';
import { AnimationStudioPanel } from './AnimationStudioPanel';
import { EyeColorControlCard } from './EyeColorControlCard';
import { EyeShapeControlCard } from './EyeShapeControlCard';
import type { UploadedBaseMeshAsset } from '../three/CustomBaseMeshLoader';
import type { EquippedMakeHumanAsset, FittedAssetReport } from '../three/MhCloFitter';
import type { ParsedBvhClip } from '../three/MakeHumanBvhRetargeter';
import type { ColorOverridePair } from '../three/AccessoryBuilder';
import { FACIAL_EXPRESSION_CLIPS } from '../three/FacialExpressionClips';

type StudioTab = 'morphology' | 'wardrobe' | 'animations' | 'sculpt' | 'expressions' | 'shader';
type MorphSubTab = 'body' | 'face' | 'appearance';

interface MorphologyStudioPanelProps {
  projectId: string;
  styleFamily: StyleFamily;
  params: MorphologyParams;
  expressions: FacialExpressionWeights;
  presets: MorphologyPresetRecord[];
  sculptBrush: SculptBrushSettings;
  canUndoSculpt: boolean;
  sculptedVertexCount: number;
  savingMorphology: boolean;
  shaders: ShaderPresetRecord[];
  activeShaderId: string;
  shaderUniforms: ShaderUniformsConfig;
  sceneLight: SceneLightSettings;
  onChangeStyleFamily: (sf: StyleFamily) => void;
  onChangeParams: (next: MorphologyParams) => void;
  onChangeExpressions: (next: FacialExpressionWeights) => void;
  onApplyPreset: (preset: MorphologyPresetRecord) => void;
  onPresetsChanged: (next: MorphologyPresetRecord[]) => void;
  onProjectStateUpdated: (state: ProjectFullState) => void;
  onChangeSculptBrush: (next: SculptBrushSettings) => void;
  onUndoSculpt: () => void;
  onResetSculpt: () => void;
  onSaveNow: () => void;
  onFocusFace: () => void;
  onFocusBody: () => void;
  onSelectShader: (shaderId: string) => void;
  onChangeShaderUniforms: (uniforms: ShaderUniformsConfig) => void;
  onChangeSceneLight: (next: SceneLightSettings) => void;
  customBaseMesh: UploadedBaseMeshAsset | null;
  onUploadCustomBaseMesh: (asset: UploadedBaseMeshAsset | null) => void;
  hasProjectSheet: boolean;
  equippedMhAssets: EquippedMakeHumanAsset[];
  mhFitReports?: Record<number, FittedAssetReport>;
  onChangeEquippedMhAssets: (next: EquippedMakeHumanAsset[]) => void;
  projectAccessories: AccessoryRecord[];
  enabledAccessoryIds: Set<string>;
  accessoryColors: Record<string, ColorOverridePair>;
  onChangeAccessoryColor: (accId: string, patch: ColorOverridePair) => void;
  activeClip: AnimationClipName;
  activeBvhClip: ParsedBvhClip | null;
  activeFacialClip?: FacialExpressionClipName | null;
  isPlaying: boolean;
  playbackSpeed: number;
  showPreviewProps: boolean;
  exportAnimationIds: Set<AnimationClipName>;
  onSelectClip: (clip: AnimationClipName) => void;
  onSelectBvhClip: (clip: ParsedBvhClip | null) => void;
  onSelectFacialClip?: (clip: FacialExpressionClipName | null) => void;
  onTogglePlay: () => void;
  onChangePlaybackSpeed: (speed: number) => void;
  onTogglePreviewProps: (show: boolean) => void;
  onChangeExportAnimationIds: (next: Set<AnimationClipName>) => void;
  onDownloadMarkdown: () => void;
}

const STYLE_FAMILY_OPTIONS: Array<{ id: StyleFamily; label: string; hint: string }> = [
  { id: 'noir_graphic', label: 'Noir Graphic', hint: 'Wolf Among Us / Alan Wake / Arcane' },
  { id: 'realistic', label: 'Realista', hint: 'Conan Exiles / Anatomia natural' },
  { id: 'cartoon_stylized', label: 'Cartoon', hint: 'Sea of Thieves / Exagerado' },
  { id: 'anime', label: 'Anime', hint: 'Cavaleiros / Yu Yu / Genshin' },
];

const HAIR_STYLE_GROUPS: Array<{
  group: string;
  items: Array<{ id: HairStyleId; label: string }>;
}> = [
  {
    group: 'Cavaleiros do Zodíaco (Saint Seiya)',
    items: [
      { id: 'seiya_spiky', label: 'Seiya — Espetado em Camadas' },
      { id: 'shiryu_long', label: 'Shiryu — Longo Liso nas Costas' },
      { id: 'shun_layered', label: 'Shun — Médio Repicado Volumoso' },
      { id: 'ikki_sharp', label: 'Ikki — Pontas Afiadas Fênix' },
      { id: 'hyoga_bangs', label: 'Hyoga — Franja Assimétrica Longa' },
      { id: 'saori_imperial', label: 'Saori — Longo Ondulado Imperial' },
    ],
  },
  {
    group: 'Yu Yu Hakusho',
    items: [
      { id: 'yusuke_slick', label: 'Yusuke — Penteado p/ Trás + Mecha' },
      { id: 'kuwabara_pompadour', label: 'Kuwabara — Topete Pompadour Alto' },
      { id: 'kurama_flowing', label: 'Kurama — Longo Repicado Fluido' },
      { id: 'hiei_flames', label: 'Hiei — Chamas Verticais Dramáticas' },
      { id: 'botan_ponytail', label: 'Botan — Rabo de Cavalo Alto Lateral' },
      { id: 'keiko_bob', label: 'Keiko — Bob Clássico com Franja' },
    ],
  },
  {
    group: 'Cyberpunk & Passarela (Fashion)',
    items: [
      { id: 'cyber_undercut', label: 'Cyberpunk — Side-Shave Assimétrico' },
      { id: 'cyber_bob', label: 'Cyberpunk — Edgerunner Bob Neon' },
      { id: 'runway_sleek', label: 'Passarela — Wet-Look Slicked Back' },
      { id: 'runway_editorial', label: 'Passarela — Coque Editorial Esculpido' },
    ],
  },
  {
    group: 'UUH & Noir',
    items: [
      { id: 'swept_messy', label: 'Dimitri — Despenteado Noir' },
      { id: 'pixie_asymmetric', label: 'Clara — Pixie Assimétrico' },
      { id: 'dreads_bun', label: 'Mamba — Dreads + Coque Alto' },
      { id: 'spiky_brawler', label: 'Samir — Curto Espetado Brawler' },
      { id: 'wavy_shoulder', label: 'Lucrécia — Ondulado nos Ombros' },
    ],
  },
  {
    group: 'Clássicos',
    items: [
      { id: 'short_noir', label: 'Curto Clássico Noir' },
      { id: 'long_strands', label: 'Longo em Mechas' },
      { id: 'bob_gothic', label: 'Chanel Gótico' },
      { id: 'punk_locs', label: 'Locs / Punk Urbano' },
      { id: 'bald', label: 'Careca' },
    ],
  },
];

const SKIN_TONE_SWATCHES = [
  '#F5DAC8',
  '#E8C2A8',
  '#D8A988',
  '#C68D6A',
  '#A66E4E',
  '#7D4E38',
  '#563425',
  '#C8D5C0',
];

const BRUSH_OPTIONS: Array<{ id: SculptBrushMode; label: string; desc: string }> = [
  { id: 'orbit', label: 'Câmera', desc: 'Girar e aproximar sem deformar' },
  { id: 'grab', label: 'Puxar', desc: 'Arrasta a massinha com o mouse' },
  { id: 'inflate', label: 'Inflar', desc: 'Adiciona volume para fora' },
  { id: 'carve', label: 'Afundar', desc: 'Escava cavidades e sulcos' },
  { id: 'crease', label: 'Vincar', desc: 'Cria vincos e linhas marcadas' },
  { id: 'smooth', label: 'Suavizar', desc: 'Alisa deformações bruscas' },
];

const EXPRESSION_PRESETS: Array<{ label: string; weights: FacialExpressionWeights }> = [
  {
    label: 'Sério Padrão',
    weights: {
      blink: 0,
      jaw_open: 0,
      smile: 0,
      frown_anger: 0.28,
      brow_tension: 0.35,
      surprise: 0,
      sneer: 0,
    },
  },
  {
    label: 'Tenso Noir',
    weights: {
      blink: 0.1,
      jaw_open: 0.04,
      smile: 0,
      frown_anger: 0.65,
      brow_tension: 0.85,
      surprise: 0,
      sneer: 0.2,
    },
  },
  {
    label: 'Raiva',
    weights: {
      blink: 0.14,
      jaw_open: 0.32,
      smile: 0,
      frown_anger: 0.95,
      brow_tension: 0.95,
      surprise: 0,
      sneer: 0.25,
    },
  },
  {
    label: 'Irônico',
    weights: {
      blink: 0.08,
      jaw_open: 0,
      smile: 0.22,
      frown_anger: 0.15,
      brow_tension: 0.55,
      surprise: 0,
      sneer: 0.9,
    },
  },
  {
    label: 'Surpresa',
    weights: {
      blink: 0,
      jaw_open: 0.35,
      smile: 0,
      frown_anger: 0,
      brow_tension: 0,
      surprise: 0.95,
      sneer: 0,
    },
  },
  {
    label: 'Sorriso',
    weights: {
      blink: 0.06,
      jaw_open: 0.1,
      smile: 0.85,
      frown_anger: 0,
      brow_tension: 0.05,
      surprise: 0,
      sneer: 0,
    },
  },
];

function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.02,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-slate-400 tabular-nums">
          {value.toFixed(step >= 0.05 ? 2 : 2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-amber-500 h-1.5 cursor-pointer"
      />
    </label>
  );
}

export function MorphologyStudioPanel({
  projectId,
  styleFamily,
  params,
  expressions,
  presets,
  sculptBrush,
  canUndoSculpt,
  sculptedVertexCount,
  savingMorphology,
  shaders,
  activeShaderId,
  shaderUniforms,
  sceneLight,
  onChangeStyleFamily,
  onChangeParams,
  onChangeExpressions,
  onApplyPreset,
  onPresetsChanged,
  onProjectStateUpdated,
  onChangeSculptBrush,
  onUndoSculpt,
  onResetSculpt,
  onSaveNow,
  onFocusFace,
  onFocusBody,
  onSelectShader,
  onChangeShaderUniforms,
  onChangeSceneLight,
  customBaseMesh,
  onUploadCustomBaseMesh,
  hasProjectSheet,
  equippedMhAssets,
  mhFitReports,
  onChangeEquippedMhAssets,
  projectAccessories,
  enabledAccessoryIds,
  accessoryColors,
  onChangeAccessoryColor,
  activeClip,
  activeBvhClip,
  activeFacialClip = null,
  isPlaying,
  playbackSpeed,
  showPreviewProps,
  exportAnimationIds,
  onSelectClip,
  onSelectBvhClip,
  onSelectFacialClip,
  onTogglePlay,
  onChangePlaybackSpeed,
  onTogglePreviewProps,
  onChangeExportAnimationIds,
  onDownloadMarkdown,
}: MorphologyStudioPanelProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('morphology');
  const [morphSubTab, setMorphSubTab] = useState<MorphSubTab>('body');

  // AI generator state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiSavePreset, setAiSavePreset] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Save current as preset state
  const [savingPresetOpen, setSavingPresetOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [savingPresetBusy, setSavingPresetBusy] = useState(false);

  const setNum = <K extends keyof MorphologyParams>(key: K, val: MorphologyParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const currentGender: CharacterGender =
    params.gender === 'female' || params.gender === 'male'
      ? params.gender
      : params.bust_volume >= 0.35
        ? 'female'
        : 'male';

  const handleSelectGender = (nextGender: CharacterGender) => {
    if (nextGender === currentGender && params.gender === nextGender) return;
    if (nextGender === 'female') {
      onChangeParams({
        ...params,
        gender: 'female',
        bust_volume: Math.max(0.52, params.bust_volume),
        shoulder_width: Math.min(params.shoulder_width, 0.92),
        waist_width: Math.min(params.waist_width, 0.78),
        hip_width: Math.max(params.hip_width, 1.02),
        facial_hair: 0,
      });
    } else {
      onChangeParams({
        ...params,
        gender: 'male',
        bust_volume: Math.min(params.bust_volume, 0.06),
        shoulder_width: Math.max(params.shoulder_width, 1.08),
        waist_width: Math.max(params.waist_width, 0.88),
        hip_width: Math.min(params.hip_width, 0.96),
      });
    }
  };

  const handleGenerateAiMorph = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError(null);
    setAiFeedback(null);
    if (!aiPrompt.trim() && !aiFile) {
      setAiError('Escreva uma descrição ou selecione uma imagem de referência.');
      return;
    }

    setAiLoading(true);
    try {
      const fd = new FormData();
      fd.append('prompt', aiPrompt.trim());
      fd.append('style_family', styleFamily);
      fd.append('save_as_preset', String(aiSavePreset));
      if (aiFile) {
        const compressed = await compressImageFile(aiFile, 960, 0.78, 220 * 1024);
        fd.append('referenceImage', compressed);
      }

      const data = await safeFetchJson<{
        projectState: ProjectFullState;
        generated: { preset_name: string; notes: string };
        savedPreset: MorphologyPresetRecord | null;
      }>(`/api/projects/${projectId}/morphology/generate`, {
        method: 'POST',
        body: fd,
      });

      onProjectStateUpdated(data.projectState);
      if (data.savedPreset) {
        onPresetsChanged([data.savedPreset, ...presets.filter((p) => p.id !== data.savedPreset!.id)]);
      }
      setAiFeedback(`Esquema "${data.generated.preset_name}" aplicado.`);
      setAiFile(null);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleSavePresetToLibrary = async () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    setSavingPresetBusy(true);
    setAiError(null);
    try {
      const created = await safeFetchJson<MorphologyPresetRecord>('/api/morphology-presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          style_family: styleFamily,
          description: `Esquema calibrado (${styleFamily}) salvo no estúdio.`,
          params,
          source_prompt: aiPrompt.trim(),
        }),
      });
      onPresetsChanged([created, ...presets]);
      setNewPresetName('');
      setSavingPresetOpen(false);
      setAiFeedback(`Salvo na biblioteca: "${created.name}".`);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingPresetBusy(false);
    }
  };

  const handleDeletePreset = async (id: string) => {
    try {
      await safeFetchJson(`/api/morphology-presets/${id}`, { method: 'DELETE' });
      onPresetsChanged(presets.filter((p) => p.id !== id));
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <aside className="w-full lg:w-[348px] shrink-0 bg-[#12161D] border border-slate-800 rounded-xl flex flex-col overflow-hidden max-h-[760px]">
      {/* Top 6-Tab Bar */}
      <div className="grid grid-cols-6 border-b border-slate-800 bg-[#0E1117]">
        {[
          { id: 'morphology' as const, label: 'Corpo', icon: Sliders },
          { id: 'wardrobe' as const, label: 'Roupas', icon: Shirt },
          { id: 'animations' as const, label: 'Anim.', icon: Film },
          { id: 'sculpt' as const, label: 'Esculp.', icon: Brush },
          { id: 'expressions' as const, label: 'Rosto', icon: Smile },
          { id: 'shader' as const, label: 'Shader', icon: Palette },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== 'sculpt' && sculptBrush.mode !== 'orbit') {
                  onChangeSculptBrush({ ...sculptBrush, mode: 'orbit' });
                }
              }}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors cursor-pointer border-b-2 ${
                active
                  ? 'border-amber-500 text-amber-300 bg-[#12161D]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'wardrobe' && equippedMhAssets.length > 0 && (
                <span className="absolute top-1 right-0.5 px-1 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-bold leading-tight">
                  {equippedMhAssets.length}
                </span>
              )}
              {tab.id === 'animations' && activeBvhClip && (
                <span className="absolute top-1 right-0.5 px-1 rounded-full bg-amber-500 text-slate-950 text-[8px] font-bold leading-tight">
                  BVH
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="p-4 flex flex-col gap-4 overflow-y-auto flex-1">
        {activeTab === 'morphology' && (
          <>
            {/* Base 3D Mesh Source: Built-in MakeHuman CC0 or Custom .GLB/.OBJ Upload */}
            <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-200 truncate">
                  {customBaseMesh
                    ? `Base Custom: ${customBaseMesh.fileName}`
                    : 'Base 3D: MakeHuman CC0 (53 ossos · 61 morphs)'}
                </span>
                {customBaseMesh && (
                  <button
                    type="button"
                    onClick={() => onUploadCustomBaseMesh(null)}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 cursor-pointer shrink-0"
                  >
                    Voltar MakeHuman
                  </button>
                )}
              </div>
              <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#12161D] text-[11px] text-slate-300 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    Importar malha base própria (.GLB / .GLTF / .OBJ)
                  </span>
                </span>
                <input
                  type="file"
                  accept=".glb,.gltf,.obj"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const ext = file.name.split('.').pop()?.toLowerCase();
                    if (ext !== 'glb' && ext !== 'gltf' && ext !== 'obj') return;
                    const buffer = await file.arrayBuffer();
                    onUploadCustomBaseMesh({
                      fileName: file.name,
                      format: ext,
                      buffer,
                    });
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* Quick AI Preset Generator Toggle */}
            <div className="rounded-lg bg-[#0E1117] border border-slate-800 p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAiOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gerar Morfologia por IA (Prompt / Imagem)</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveNow}
                  disabled={savingMorphology}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer disabled:opacity-50"
                  title="Salvar morfologia no SQLite"
                >
                  <Save className="w-3 h-3" />
                  <span>{savingMorphology ? 'Salvando...' : 'Salvar'}</span>
                </button>
              </div>

              {aiOpen && (
                <form onSubmit={handleGenerateAiMorph} className="flex flex-col gap-2.5 pt-1 border-t border-slate-800/80">
                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ex.: Detetive noir magro estilo Alan Wake / Bigby Wolf, queixo anguloso, cicatriz no rosto, cabelo longo..."
                    className="w-full p-2 rounded-md bg-[#12161D] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                  />
                  <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-dashed border-slate-700 hover:border-amber-500/70 bg-[#12161D] text-[11px] text-slate-300 cursor-pointer">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {aiFile ? aiFile.name : 'Anexar folha / imagem (opcional)'}
                      </span>
                    </span>
                    {aiFile && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setAiFile(null);
                        }}
                        className="text-slate-400 hover:text-red-400"
                      >
                        ×
                      </button>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => setAiFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiSavePreset}
                      onChange={(e) => setAiSavePreset(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Salvar esquema gerado na biblioteca SQLite</span>
                  </label>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? 'Calibrando anatomia com IA...' : 'Aplicar Esquema via IA'}
                  </button>
                </form>
              )}

              {aiError && <div className="text-[11px] text-red-300">{aiError}</div>}
              {aiFeedback && <div className="text-[11px] text-emerald-300">{aiFeedback}</div>}
            </div>

            {/* Explicit Model Gender Selector (Homem / Mulher) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">Gênero do Modelo</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'male' as const, label: 'Homem', hint: 'Anatomia masculina' },
                    { id: 'female' as const, label: 'Mulher', hint: 'Anatomia feminina' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelectGender(g.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                      currentGender === g.id
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-[#0E1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{g.label}</div>
                    <div className="text-[10px] text-slate-500">{g.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Style Family Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">Família Anatômica</span>
              <div className="grid grid-cols-2 gap-1.5">
                {STYLE_FAMILY_OPTIONS.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => onChangeStyleFamily(sf.id)}
                    title={sf.hint}
                    className={`px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                      styleFamily === sf.id
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-[#0E1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-medium">{sf.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{sf.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Saved Morphology Schemes Library */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">
                  Biblioteca de Esquemas ({presets.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSavingPresetOpen((v) => !v)}
                  className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  + Salvar atual
                </button>
              </div>

              {savingPresetOpen && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="Nome do esquema..."
                    className="flex-1 px-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleSavePresetToLibrary}
                    disabled={savingPresetBusy || !newPresetName.trim()}
                    className="p-1.5 rounded-md bg-amber-500 text-slate-950 cursor-pointer disabled:opacity-50"
                    title="Confirmar"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-0.5">
                {presets.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-800 hover:border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyPreset(p)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                      title={p.description}
                    >
                      <div className="text-xs text-slate-200 truncate">{p.name}</div>
                    </button>
                    {!p.is_builtin && (
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(p.id)}
                        className="text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                        title="Excluir esquema"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Sub-tabs: Body / Face / Visual */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0E1117] border border-slate-800">
              {[
                { id: 'body' as const, label: 'Corpo' },
                { id: 'face' as const, label: 'Rosto' },
                { id: 'appearance' as const, label: 'Cabelo & Cor' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setMorphSubTab(st.id);
                    if (st.id === 'face') onFocusFace();
                    if (st.id === 'body') onFocusBody();
                  }}
                  className={`py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    morphSubTab === st.id
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Conan Exiles / MakeHuman Sliders */}
            <div className="flex flex-col gap-3">
              {morphSubTab === 'body' && (
                <>
                  <SliderRow label="Altura Total" value={params.height_m} min={1.35} max={2.15} step={0.01} unit="m" onChange={(v) => setNum('height_m', v)} />
                  <SliderRow label="Musculatura" value={params.muscle_definition} min={0} max={1} onChange={(v) => setNum('muscle_definition', v)} />
                  <SliderRow label="Peso / Gordura" value={params.body_fat} min={0} max={1} onChange={(v) => setNum('body_fat', v)} />
                  <SliderRow label="Largura Ombros" value={params.shoulder_width} min={0.72} max={1.42} onChange={(v) => setNum('shoulder_width', v)} />
                  <SliderRow label="Volume Tórax" value={params.chest_volume} min={0.7} max={1.45} onChange={(v) => setNum('chest_volume', v)} />
                  <SliderRow label="Peito / Busto" value={params.bust_volume} min={0} max={1} onChange={(v) => setNum('bust_volume', v)} />
                  <SliderRow label="Cintura" value={params.waist_width} min={0.65} max={1.45} onChange={(v) => setNum('waist_width', v)} />
                  <SliderRow label="Quadril" value={params.hip_width} min={0.72} max={1.42} onChange={(v) => setNum('hip_width', v)} />
                  <SliderRow label="Glúteos" value={params.glute_volume} min={0.65} max={1.45} onChange={(v) => setNum('glute_volume', v)} />
                  <SliderRow label="Comprimento Braços" value={params.arm_length} min={0.8} max={1.25} onChange={(v) => setNum('arm_length', v)} />
                  <SliderRow label="Espessura Braços" value={params.arm_thickness} min={0.7} max={1.45} onChange={(v) => setNum('arm_thickness', v)} />
                  <SliderRow label="Comprimento Pernas" value={params.leg_length} min={0.78} max={1.28} onChange={(v) => setNum('leg_length', v)} />
                  <SliderRow label="Espessura Pernas" value={params.leg_thickness} min={0.7} max={1.45} onChange={(v) => setNum('leg_thickness', v)} />
                  <SliderRow label="Tamanho Mãos" value={params.hand_scale} min={0.75} max={1.55} onChange={(v) => setNum('hand_scale', v)} />
                  <SliderRow label="Tamanho Pés" value={params.foot_scale} min={0.75} max={1.5} onChange={(v) => setNum('foot_scale', v)} />
                  <SliderRow label="Pescoço (Largura)" value={params.neck_thickness} min={0.72} max={1.4} onChange={(v) => setNum('neck_thickness', v)} />
                  <SliderRow label="Postura / Curvatura" value={params.posture_slouch} min={-0.5} max={0.8} onChange={(v) => setNum('posture_slouch', v)} />
                </>
              )}

              {morphSubTab === 'face' && (
                <>
                  <EyeShapeControlCard
                    params={params}
                    onChangeEyeShape={(patch) => onChangeParams({ ...params, ...patch })}
                    onFocusFace={onFocusFace}
                    defaultSlidersOpen
                  />
                  <EyeColorControlCard
                    eyeLeftHex={params.eye_left_hex}
                    eyeRightHex={params.eye_right_hex}
                    eyeLeftPack={params.eye_left_pack}
                    eyeLeftTexture={params.eye_left_texture}
                    eyeRightPack={params.eye_right_pack}
                    eyeRightTexture={params.eye_right_texture}
                    eyeIrisDiscPct={params.eye_iris_disc_pct}
                    onChangeEyeConfig={(patch) => onChangeParams({ ...params, ...patch })}
                    onFocusFace={onFocusFace}
                  />
                  <SliderRow label="Escala da Cabeça" value={params.head_scale} min={0.78} max={1.42} onChange={(v) => setNum('head_scale', v)} />
                  <SliderRow label="Largura do Rosto" value={params.face_width} min={0.75} max={1.35} onChange={(v) => setNum('face_width', v)} />
                  <SliderRow label="Largura Maxilar" value={params.jaw_width} min={0.65} max={1.45} onChange={(v) => setNum('jaw_width', v)} />
                  <SliderRow label="Angulosidade Maxilar" value={params.jaw_sharpness} min={0} max={1} onChange={(v) => setNum('jaw_sharpness', v)} />
                  <SliderRow label="Comprimento Queixo" value={params.chin_length} min={0.65} max={1.45} onChange={(v) => setNum('chin_length', v)} />
                  <SliderRow label="Maçã do Rosto" value={params.cheekbone_prominence} min={0} max={1} onChange={(v) => setNum('cheekbone_prominence', v)} />
                  <SliderRow label="Bochecha Funda (Noir)" value={params.cheek_hollow} min={0} max={1} onChange={(v) => setNum('cheek_hollow', v)} />
                  <SliderRow label="Arcada Superciliar" value={params.brow_ridge} min={0} max={1} onChange={(v) => setNum('brow_ridge', v)} />
                  <SliderRow label="Tamanho dos Olhos" value={params.eye_size} min={0.65} max={1.55} onChange={(v) => setNum('eye_size', v)} />
                  <SliderRow label="Espaçamento Olhos" value={params.eye_spacing} min={0.78} max={1.28} onChange={(v) => setNum('eye_spacing', v)} />
                  <SliderRow label="Inclinação Olhos" value={params.eye_tilt} min={-0.6} max={0.6} onChange={(v) => setNum('eye_tilt', v)} />
                  <SliderRow label="Comprimento Nariz" value={params.nose_length} min={0.65} max={1.48} onChange={(v) => setNum('nose_length', v)} />
                  <SliderRow label="Largura Nariz" value={params.nose_width} min={0.65} max={1.48} onChange={(v) => setNum('nose_width', v)} />
                  <SliderRow label="Ponte Nasal" value={params.nose_bridge} min={0} max={1} onChange={(v) => setNum('nose_bridge', v)} />
                  <SliderRow label="Largura Boca" value={params.mouth_width} min={0.7} max={1.35} onChange={(v) => setNum('mouth_width', v)} />
                  <SliderRow label="Volume Lábios" value={params.lip_fullness} min={0.25} max={1.45} onChange={(v) => setNum('lip_fullness', v)} />
                  <SliderRow label="Tamanho Orelhas" value={params.ear_size} min={0.65} max={1.55} onChange={(v) => setNum('ear_size', v)} />
                  <SliderRow label="Orelha Pontuda" value={params.ear_pointiness} min={0} max={1} onChange={(v) => setNum('ear_pointiness', v)} />
                </>
              )}

              {morphSubTab === 'appearance' && (
                <>
                  {/* Skin Tone Quick Swatches + Uniform Skin & Standard Underwear */}
                  <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#0E1117] border border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Tom de Pele Único</span>
                      <input
                        type="color"
                        value={params.skin_hex}
                        onChange={(e) => setNum('skin_hex', e.target.value)}
                        className="w-7 h-5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {SKIN_TONE_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNum('skin_hex', hex)}
                          className={`w-5 h-5 rounded-full border cursor-pointer ${
                            params.skin_hex.toLowerCase() === hex.toLowerCase()
                              ? 'border-amber-400 scale-110'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-300">Roupa de Baixo Padrão</span>
                    <select
                      value={params.underwear_style}
                      onChange={(e) => setNum('underwear_style', e.target.value as UnderwearStyleId)}
                      className="px-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-700 text-xs text-slate-100"
                    >
                      <option value="minimal">Padrão Simples (Íntima)</option>
                      <option value="athletic">Esportiva (Regata / Top + Shorts)</option>
                      <option value="none">Sem Roupa Base (Pele Pura)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-300">Penteado (Anime · Cyberpunk · Passarela · Noir)</span>
                    <select
                      value={params.hair_style}
                      onChange={(e) => setNum('hair_style', e.target.value as HairStyleId)}
                      className="px-2.5 py-1.5 rounded-md bg-[#0E1117] border border-slate-700 text-xs text-slate-100"
                    >
                      {HAIR_STYLE_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.items.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>

                  <SliderRow label="Volume do Cabelo" value={params.hair_volume} min={0.6} max={1.5} onChange={(v) => setNum('hair_volume', v)} />
                  <SliderRow label="Nanquim / Cavidades Noir" value={params.noir_ink_crevice} min={0} max={1} onChange={(v) => setNum('noir_ink_crevice', v)} />
                  <SliderRow label="Barba / Sombreamento" value={params.facial_hair} min={0} max={1} onChange={(v) => setNum('facial_hair', v)} />
                  <SliderRow label="Delineado Noir (Olhos)" value={params.eyeliner_intensity} min={0} max={1} onChange={(v) => setNum('eyeliner_intensity', v)} />
                  <SliderRow label="Cicatriz Facial (Garras)" value={params.facial_scar} min={0} max={1} onChange={(v) => setNum('facial_scar', v)} />

                  <EyeColorControlCard
                    eyeLeftHex={params.eye_left_hex}
                    eyeRightHex={params.eye_right_hex}
                    eyeLeftPack={params.eye_left_pack}
                    eyeLeftTexture={params.eye_left_texture}
                    eyeRightPack={params.eye_right_pack}
                    eyeRightTexture={params.eye_right_texture}
                    eyeIrisDiscPct={params.eye_iris_disc_pct}
                    onChangeEyeConfig={(patch) => onChangeParams({ ...params, ...patch })}
                    onFocusFace={onFocusFace}
                  />

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {(
                      [
                        ['Roupa Base', 'underwear_hex'],
                        ['Cabelo', 'hair_hex'],
                        ['Mecha / Luz', 'hair_accent_hex'],
                        ['Pele', 'skin_hex'],
                      ] as const
                    ).map(([label, key]) => (
                      <label key={key} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#0E1117] border border-slate-800 text-[11px] text-slate-300">
                        <span>{label}</span>
                        <input
                          type="color"
                          value={params[key]}
                          onChange={(e) => setNum(key, e.target.value)}
                          className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {activeTab === 'wardrobe' && (
          <MakeHumanWardrobePanel
            projectId={projectId}
            hasProjectSheet={hasProjectSheet}
            equippedAssets={equippedMhAssets}
            fitReports={mhFitReports}
            onChangeEquippedAssets={onChangeEquippedMhAssets}
            baseHairHex={params.hair_hex}
            baseHairAccentHex={params.hair_accent_hex}
            onChangeBaseHairColors={(hairHex, accentHex) =>
              onChangeParams({ ...params, hair_hex: hairHex, hair_accent_hex: accentHex })
            }
            projectAccessories={projectAccessories}
            enabledAccessoryIds={enabledAccessoryIds}
            accessoryColors={accessoryColors}
            onChangeAccessoryColor={onChangeAccessoryColor}
            eyeLeftHex={params.eye_left_hex}
            eyeRightHex={params.eye_right_hex}
            eyeLeftPack={params.eye_left_pack}
            eyeLeftTexture={params.eye_left_texture}
            eyeRightPack={params.eye_right_pack}
            eyeRightTexture={params.eye_right_texture}
            eyeIrisDiscPct={params.eye_iris_disc_pct}
            morphologyParams={params}
            onChangeEyeShape={(patch) => onChangeParams({ ...params, ...patch })}
            onChangeEyeConfig={(patch) => onChangeParams({ ...params, ...patch })}
            onFocusFace={onFocusFace}
            onDownloadMarkdown={onDownloadMarkdown}
          />
        )}

        {activeTab === 'animations' && (
          <AnimationStudioPanel
            activeClip={activeClip}
            activeBvhClip={activeBvhClip}
            isPlaying={isPlaying}
            playbackSpeed={playbackSpeed}
            showPreviewProps={showPreviewProps}
            exportAnimationIds={exportAnimationIds}
            onSelectClip={onSelectClip}
            onSelectBvhClip={onSelectBvhClip}
            onTogglePlay={onTogglePlay}
            onChangePlaybackSpeed={onChangePlaybackSpeed}
            onTogglePreviewProps={onTogglePreviewProps}
            onChangeExportAnimationIds={onChangeExportAnimationIds}
          />
        )}

        {activeTab === 'sculpt' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-slate-100">Escultura Digital (Massinha 3D)</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Deforme os vértices direto na malha orgânica com o mouse.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {BRUSH_OPTIONS.map((b) => {
                const active = sculptBrush.mode === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChangeSculptBrush({ ...sculptBrush, mode: b.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-[#0E1117] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">{b.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{b.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 p-3 rounded-lg bg-[#0E1117] border border-slate-800">
              <SliderRow
                label="Raio do Pincel"
                value={sculptBrush.radius}
                min={0.025}
                max={0.22}
                step={0.005}
                unit="m"
                onChange={(v) => onChangeSculptBrush({ ...sculptBrush, radius: v })}
              />
              <SliderRow
                label="Força"
                value={sculptBrush.strength}
                min={0.08}
                max={1.0}
                step={0.02}
                onChange={(v) => onChangeSculptBrush({ ...sculptBrush, strength: v })}
              />
              <button
                type="button"
                onClick={() =>
                  onChangeSculptBrush({ ...sculptBrush, symmetryX: !sculptBrush.symmetryX })
                }
                className={`inline-flex items-center justify-between px-3 py-2 rounded-md border text-xs cursor-pointer ${
                  sculptBrush.symmetryX
                    ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                    : 'bg-[#12161D] border-slate-700 text-slate-400'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Simetria X (Espelhar)</span>
                </span>
                <span className="font-mono text-[11px]">
                  {sculptBrush.symmetryX ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onFocusFace}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#0E1117] border border-slate-700 hover:border-amber-500/60 text-xs text-slate-200 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Focar Rosto</span>
              </button>
              <button
                type="button"
                onClick={onFocusBody}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#0E1117] border border-slate-700 hover:border-amber-500/60 text-xs text-slate-200 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-amber-400" />
                <span>Corpo Inteiro</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onUndoSculpt}
                disabled={!canUndoSculpt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Desfazer</span>
              </button>
              <button
                type="button"
                onClick={onResetSculpt}
                disabled={sculptedVertexCount === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 border border-slate-700 hover:border-red-700 text-xs text-slate-300 hover:text-red-300 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar ({sculptedVertexCount})</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'expressions' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-slate-100">Expressões Faciais & Clips (.GLB)</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Exportados no <code>.glb</code> com morph targets preservados e repouso sério noir.
                </p>
              </div>
              <button
                type="button"
                onClick={onFocusFace}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 cursor-pointer shrink-0"
              >
                Ver Rosto
              </button>
            </div>

            {onSelectFacialClip && (
              <div className="flex flex-col gap-2 p-2.5 rounded-lg bg-[#0E1117] border border-amber-500/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-amber-300">
                    Testar Clips Faciais do .GLB (5 clips)
                  </span>
                  {activeFacialClip && (
                    <button
                      type="button"
                      onClick={() => onSelectFacialClip(null)}
                      className="text-[10px] text-slate-400 hover:text-amber-300 cursor-pointer"
                    >
                      Parar clip
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FACIAL_EXPRESSION_CLIPS.map((clip) => {
                    const isActive = activeFacialClip === clip.id;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          onSelectFacialClip(isActive ? null : clip.id);
                          onFocusFace();
                        }}
                        title={clip.description}
                        className={`px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#12161D] border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-mono font-semibold truncate">
                          {clip.shortLabel}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {clip.loop ? `Loop · ${clip.durationSec}s` : `Pontual · ${clip.durationSec}s`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {EXPRESSION_PRESETS.map((ep) => (
                <button
                  key={ep.label}
                  type="button"
                  onClick={() => {
                    onSelectFacialClip?.(null);
                    onChangeExpressions({ ...ep.weights });
                  }}
                  className="py-1.5 px-2 rounded-md bg-[#0E1117] border border-slate-800 hover:border-amber-500/60 text-xs text-slate-200 cursor-pointer"
                >
                  {ep.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 p-3 rounded-lg bg-[#0E1117] border border-slate-800">
              <SliderRow
                label="Piscar (Pálpebras)"
                value={expressions.blink}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, blink: v });
                }}
              />
              <SliderRow
                label="Tensão Sobrancelhas (Brow Tension)"
                value={expressions.brow_tension ?? 0.35}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, brow_tension: v });
                }}
              />
              <SliderRow
                label="Raiva / Testa Franzida (Frown)"
                value={expressions.frown_anger}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, frown_anger: v });
                }}
              />
              <SliderRow
                label="Abrir Boca / Mandíbula"
                value={expressions.jaw_open}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, jaw_open: v });
                }}
              />
              <SliderRow
                label="Sorriso Irônico (Sneer)"
                value={expressions.sneer}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, sneer: v });
                }}
              />
              <SliderRow
                label="Sorriso"
                value={expressions.smile}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, smile: v });
                }}
              />
              <SliderRow
                label="Surpresa (Sobrancelhas Erguidas)"
                value={expressions.surprise}
                min={0}
                max={1}
                onChange={(v) => {
                  onSelectFacialClip?.(null);
                  onChangeExpressions({ ...expressions, surprise: v });
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'shader' && (
          <ShaderPanel
            embedded
            shaders={shaders}
            activeShaderId={activeShaderId}
            uniforms={shaderUniforms}
            sceneLight={sceneLight}
            onSelectShader={onSelectShader}
            onChangeUniforms={onChangeShaderUniforms}
            onChangeSceneLight={onChangeSceneLight}
          />
        )}
      </div>
    </aside>
  );
}
