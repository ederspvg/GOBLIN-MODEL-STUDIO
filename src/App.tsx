import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Bone,
  Download,
  Eye,
  EyeOff,
  Database,
  Plus,
  Moon,
  Sun,
  Focus,
  FileText,
} from 'lucide-react';
import type {
  AnimationClipName,
  FacialExpressionWeights,
  MorphologyParams,
  MorphologyPresetRecord,
  ProjectFullState,
  ProjectRecord,
  SceneLightSettings,
  SculptBrushSettings,
  SculptDeltasMap,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
  TexturePresetRecord,
} from './types/character';
import { SheetUploader } from './components/SheetUploader';
import { ScanInspector } from './components/ScanInspector';
import { TextureStudio } from './components/TextureStudio';
import { Viewport3D, type LightingMood, type Viewport3DHandle } from './components/Viewport3D';
import { MorphologyStudioPanel } from './components/MorphologyStudioPanel';
import { AgentIntegrationModal } from './components/AgentIntegrationModal';
import { GodotExporterPanel } from './components/GodotExporterPanel';
import { ANIMATION_CLIPS } from './three/RigAndAnimations';
import { GAME_ANIMATION_CATALOG } from './three/GameActionAnimations';
import type { ParsedBvhClip } from './three/MakeHumanBvhRetargeter';
import { DEFAULT_SCENE_LIGHT } from './three/ShadersGLSL';
import { triggerGlbDownload } from './three/GlbExportHelper';
import { safeFetchJson } from './utils/safeFetchJson';
import {
  clampMorphologyParams,
  DEFAULT_FACIAL_EXPRESSIONS,
  DEFAULT_MORPHOLOGY_PARAMS,
  deriveMorphologyFromProportions,
} from './utils/morphologyDefaults';
import { cloneSculptDeltas } from './three/SculptEngine';
import { loadMakeHumanAssets } from './three/MakeHumanLoader';
import type { UploadedBaseMeshAsset } from './three/CustomBaseMeshLoader';
import type { EquippedMakeHumanAsset, FittedAssetReport } from './three/MhCloFitter';
import type { ColorOverridePair } from './three/AccessoryBuilder';
import { downloadCharacterMarkdown } from './utils/characterMarkdownExporter';

const PIPELINE_STEPS = [
  { id: 1, label: '1. Folhas' },
  { id: 2, label: '2. Proporções' },
  { id: 3, label: '3. Texturas' },
  { id: 4, label: '4. Corpo 3D' },
  { id: 5, label: '5. Rig' },
  { id: 6, label: '6. Kits' },
  { id: 7, label: '7. Acessórios' },
  { id: 8, label: '8. Exportar' },
];

const DEFAULT_UNIFORMS: ShaderUniformsConfig = {
  bands: 3,
  outlineThickness: 0.011,
  outlineColor: '#121318',
  shadowTint: '#2A3A54',
  rimIntensity: 0.36,
  rimColor: '#93C5FD',
  hatchDensity: 20,
  hatchStrength: 0.32,
  halftoneScale: 0,
  quantizeSteps: 0,
  specularStrength: 0.25,
};

export default function App() {
  const [activeStage, setActiveStage] = useState<number>(1);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [forceNewProject, setForceNewProject] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectState, setProjectState] = useState<ProjectFullState | null>(null);
  const [shaders, setShaders] = useState<ShaderPresetRecord[]>([]);
  const [texturePresets, setTexturePresets] = useState<TexturePresetRecord[]>([]);
  const [morphologyPresets, setMorphologyPresets] = useState<MorphologyPresetRecord[]>([]);

  const [activeShaderId, setActiveShaderId] = useState<string>('noir_wolf_among_us');
  const [shaderUniforms, setShaderUniforms] = useState<ShaderUniformsConfig>(DEFAULT_UNIFORMS);

  // Live MakeHuman / Conan Exiles morphology + facial expressions + clay sculpt deltas
  const [styleFamily, setStyleFamily] = useState<StyleFamily>('noir_graphic');
  const [morphologyParams, setMorphologyParams] = useState<MorphologyParams>(DEFAULT_MORPHOLOGY_PARAMS);
  const [facialExpressions, setFacialExpressions] = useState<FacialExpressionWeights>(
    DEFAULT_FACIAL_EXPRESSIONS
  );
  const [sculptDeltas, setSculptDeltas] = useState<SculptDeltasMap>({});
  const [sculptHistory, setSculptHistory] = useState<SculptDeltasMap[]>([]);
  const [sculptBrush, setSculptBrush] = useState<SculptBrushSettings>({
    mode: 'orbit',
    radius: 0.065,
    strength: 0.45,
    symmetryX: true,
  });
  const [lightingMood, setLightingMood] = useState<LightingMood>('studio');
  const [viewportBrightness, setViewportBrightness] = useState<number>(1.12);
  const [sceneLight, setSceneLight] = useState<SceneLightSettings>(DEFAULT_SCENE_LIGHT);
  const [customBaseMesh, setCustomBaseMesh] = useState<UploadedBaseMeshAsset | null>(null);
  const [equippedMhAssets, setEquippedMhAssets] = useState<EquippedMakeHumanAsset[]>([]);
  const [mhFitReports, setMhFitReports] = useState<Record<number, FittedAssetReport>>({});
  const [triangleCount, setTriangleCount] = useState<number>(0);
  const [boneCount, setBoneCount] = useState<number>(53);
  const [savingMorphology, setSavingMorphology] = useState(false);

  const [activeClip, setActiveClip] = useState<AnimationClipName>('Idle_Breathing');
  const [activeBvhClip, setActiveBvhClip] = useState<ParsedBvhClip | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [showPreviewProps, setShowPreviewProps] = useState(true);
  const [exportAnimationIds, setExportAnimationIds] = useState<Set<AnimationClipName>>(
    () => new Set(GAME_ANIMATION_CATALOG.filter((c) => c.defaultExport).map((c) => c.id))
  );
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [selectedKitIndex, setSelectedKitIndex] = useState(0);
  const [enabledAccessoryIds, setEnabledAccessoryIds] = useState<Set<string>>(new Set());
  const [accessoryColors, setAccessoryColors] = useState<Record<string, ColorOverridePair>>({});
  const [kitGarmentColors, setKitGarmentColors] = useState<Record<string, ColorOverridePair>>({});
  const [downloadingZip, setDownloadingZip] = useState(false);

  const handleChangeAccessoryColor = (accId: string, patch: ColorOverridePair) => {
    setAccessoryColors((prev) => ({
      ...prev,
      [accId]: { ...prev[accId], ...patch },
    }));
  };

  const handleChangeKitGarmentColor = (key: string, patch: ColorOverridePair) => {
    setKitGarmentColors((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const exportAnimationIdsArray = useMemo(
    () => Array.from(exportAnimationIds),
    [exportAnimationIds]
  );

  const viewportRef = useRef<Viewport3DHandle | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextAutoSaveRef = useRef(true);

  useEffect(() => {
    // Preload MakeHuman CC0 sculpted base mesh in background immediately on app launch
    loadMakeHumanAssets().catch(() => {});
    Promise.all([
      safeFetchJson<ShaderPresetRecord[]>('/api/shaders'),
      safeFetchJson<TexturePresetRecord[]>('/api/texture-presets'),
      safeFetchJson<ProjectRecord[]>('/api/projects'),
      safeFetchJson<MorphologyPresetRecord[]>('/api/morphology-presets'),
    ])
      .then(async ([shaderList, texList, projList, morphList]) => {
        setShaders(Array.isArray(shaderList) ? shaderList : []);
        setTexturePresets(Array.isArray(texList) ? texList : []);
        setProjects(Array.isArray(projList) ? projList : []);
        setMorphologyPresets(Array.isArray(morphList) ? morphList : []);

        if (Array.isArray(shaderList) && shaderList.length > 0) {
          const first = shaderList[0] as ShaderPresetRecord;
          setActiveShaderId(first.id);
          setShaderUniforms(JSON.parse(first.uniforms_json));
        }

        if (Array.isArray(projList) && projList.length > 0) {
          const full = await safeFetchJson<ProjectFullState>(`/api/projects/${projList[0].id}`);
          applyLoadedProject(full);
        }
      })
      .catch(() => {});
  }, []);

  const applyLoadedProject = (full: ProjectFullState) => {
    skipNextAutoSaveRef.current = true;
    setProjectState(full);
    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === full.project.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = full.project;
        return copy;
      }
      return [full.project, ...prev];
    });
    if (full.project.target_shader_id) {
      setActiveShaderId(full.project.target_shader_id);
      const found = shaders.find((s) => s.id === full.project.target_shader_id);
      if (found) setShaderUniforms(JSON.parse(found.uniforms_json));
    }
    setEnabledAccessoryIds(new Set(full.accessories.map((a) => a.id)));

    // Load saved morphology or derive calibrated defaults from scanned proportions
    if (full.morphology) {
      setStyleFamily((full.morphology.style_family as StyleFamily) || 'noir_graphic');
      try {
        setMorphologyParams(clampMorphologyParams(JSON.parse(full.morphology.params_json)));
      } catch {
        setMorphologyParams(DEFAULT_MORPHOLOGY_PARAMS);
      }
      try {
        setFacialExpressions({
          ...DEFAULT_FACIAL_EXPRESSIONS,
          ...JSON.parse(full.morphology.expressions_json || '{}'),
        });
      } catch {
        setFacialExpressions(DEFAULT_FACIAL_EXPRESSIONS);
      }
      try {
        setSculptDeltas(JSON.parse(full.morphology.sculpt_deltas_json || '{}'));
      } catch {
        setSculptDeltas({});
      }
    } else {
      const derived = deriveMorphologyFromProportions(full.project.art_style, full.proportions);
      setStyleFamily(derived.style_family);
      setMorphologyParams(derived.params);
      setFacialExpressions(DEFAULT_FACIAL_EXPRESSIONS);
      setSculptDeltas({});
    }
    setSculptHistory([]);
    setEquippedMhAssets([]);
    setMhFitReports({});
    setAccessoryColors({});
    setKitGarmentColors({});
  };

  const persistMorphologyNow = async (
    pid: string,
    sf: StyleFamily,
    mp: MorphologyParams,
    expr: FacialExpressionWeights,
    deltas: SculptDeltasMap
  ) => {
    setSavingMorphology(true);
    try {
      await safeFetchJson(`/api/projects/${pid}/morphology`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style_family: sf,
          params: mp,
          expressions: expr,
          sculpt_deltas: deltas,
        }),
      });
    } catch {
      // Non-fatal auto-save retry on next edit
    } finally {
      setSavingMorphology(false);
    }
  };

  // Debounced auto-save when sliders, expressions, or clay sculpt deltas change
  useEffect(() => {
    if (!projectState) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    const pid = projectState.project.id;
    saveTimerRef.current = window.setTimeout(() => {
      persistMorphologyNow(pid, styleFamily, morphologyParams, facialExpressions, sculptDeltas);
    }, 650);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [projectState?.project.id, styleFamily, morphologyParams, facialExpressions, sculptDeltas]);

  const handleApplyMorphologyPreset = (preset: MorphologyPresetRecord) => {
    setStyleFamily((preset.style_family as StyleFamily) || 'noir_graphic');
    try {
      setMorphologyParams(clampMorphologyParams(JSON.parse(preset.params_json)));
    } catch {
      setMorphologyParams(DEFAULT_MORPHOLOGY_PARAMS);
    }
    try {
      const d = JSON.parse(preset.sculpt_deltas_json || '{}');
      setSculptHistory((prev) => [...prev.slice(-14), cloneSculptDeltas(sculptDeltas)]);
      setSculptDeltas(d);
    } catch {
      setSculptDeltas({});
    }
  };

  const handleSculptCommit = (nextDeltas: SculptDeltasMap) => {
    setSculptHistory((prev) => [...prev.slice(-19), cloneSculptDeltas(sculptDeltas)]);
    setSculptDeltas(nextDeltas);
  };

  const handleUndoSculpt = () => {
    setSculptHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setSculptDeltas(last);
      return prev.slice(0, -1);
    });
  };

  const handleResetSculpt = () => {
    setSculptHistory((prev) => [...prev.slice(-19), cloneSculptDeltas(sculptDeltas)]);
    setSculptDeltas({});
  };

  const sculptedVertexCount = useMemo(() => {
    let total = 0;
    for (const partMap of Object.values(sculptDeltas)) {
      total += Object.keys(partMap).length;
    }
    return total;
  }, [sculptDeltas]);

  const handleSelectProject = async (projectId: string) => {
    setForceNewProject(false);
    try {
      const full = await safeFetchJson<ProjectFullState>(`/api/projects/${projectId}`);
      applyLoadedProject(full);
    } catch {
      // Ignore transient selection error
    }
  };

  const handleProjectDeleted = async (deletedId: string) => {
    const remaining = projects.filter((p) => p.id !== deletedId);
    setProjects(remaining);
    if (remaining.length > 0) {
      await handleSelectProject(remaining[0].id);
    } else {
      setProjectState(null);
      setActiveStage(1);
    }
  };

  const handleSelectShader = async (shaderId: string) => {
    setActiveShaderId(shaderId);
    const preset = shaders.find((s) => s.id === shaderId);
    if (preset) {
      setShaderUniforms(JSON.parse(preset.uniforms_json));
    }
    if (projectState) {
      safeFetchJson(`/api/projects/${projectState.project.id}/shader`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shader_id: shaderId }),
      }).catch(() => {});
    }
  };

  const activeShaderPreset = useMemo(() => {
    return (
      shaders.find((s) => s.id === activeShaderId) ||
      shaders[0] || {
        id: 'noir_wolf_among_us',
        name: '2D Noir HQ',
        category: 'Stylized',
        description: '',
        uniforms_json: JSON.stringify(DEFAULT_UNIFORMS),
        glsl_vertex: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        glsl_fragment: 'void main(){ gl_FragColor = vec4(0.4,0.6,0.4,1.0); }',
        godot_gdshader: 'shader_type spatial;',
        is_builtin: 1,
      }
    );
  }, [shaders, activeShaderId]);

  const handleDownloadZip = async () => {
    if (!projectState) return;
    setDownloadingZip(true);
    try {
      let glbRiggedBase64 = '';
      let glbShowcaseBase64 = '';
      if (viewportRef.current) {
        const exported = await viewportRef.current.exportGlbBundle();
        glbRiggedBase64 = exported.riggedBase64;
        glbShowcaseBase64 = exported.showcaseBase64;
      }

      const data = await safeFetchJson<{ downloadUrl: string; zipFileName: string }>(
        `/api/projects/${projectState.project.id}/export-zip`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ glbRiggedBase64, glbShowcaseBase64 }),
        }
      );

      const a = document.createElement('a');
      a.href = data.downloadUrl;
      a.download = data.zipFileName;
      a.click();
    } catch (err) {
      console.error('Erro ao empacotar ZIP:', err);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadGlb = async () => {
    if (!projectState || !viewportRef.current) return;
    const { riggedBase64 } = await viewportRef.current.exportGlbBundle();
    if (riggedBase64) {
      triggerGlbDownload(riggedBase64, `${projectState.project.id}_rigged.glb`);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!projectState) return;
    downloadCharacterMarkdown({
      projectState,
      styleFamily,
      morphologyParams,
      facialExpressions,
      equippedMhAssets,
      mhFitReports,
      selectedKitIndex,
      kitGarmentColors,
      enabledAccessoryIds,
      accessoryColors,
      activeShader: activeShaderPreset,
      shaderUniforms,
      sceneLight,
      customBaseMesh,
      activeClip,
      activeBvhClip,
      exportAnimationIds: exportAnimationIdsArray,
    });
  };

  const toggleAccessory = (accId: string) => {
    setEnabledAccessoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(accId)) next.delete(accId);
      else next.add(accId);
      return next;
    });
  };

  const is3DStage = activeStage >= 4 && !inspectorOpen;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-4 lg:gap-8 px-4 lg:px-6 py-3.5 border-b border-slate-800 bg-[#0E1117]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setInspectorOpen(false);
            setActiveStage(1);
          }}
          className="text-base lg:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 font-display"
        >
          Goblin Model Studio
        </a>

        <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-400">
          <button
            type="button"
            onClick={() => {
              setInspectorOpen(false);
              setActiveStage(1);
            }}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !inspectorOpen && activeStage <= 3 ? 'text-slate-100 underline underline-offset-8 decoration-amber-500' : ''
            }`}
          >
            Scanner & Texturas
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectorOpen(false);
              setActiveStage(4);
            }}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !inspectorOpen && (activeStage === 4 || activeStage === 5)
                ? 'text-slate-100 underline underline-offset-8 decoration-amber-500'
                : ''
            }`}
          >
            Corpo & Rig 3D
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectorOpen(false);
              setActiveStage(6);
            }}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !inspectorOpen && (activeStage === 6 || activeStage === 7)
                ? 'text-slate-100 underline underline-offset-8 decoration-amber-500'
                : ''
            }`}
          >
            Kits & Acessórios
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              inspectorOpen ? 'text-amber-400 underline underline-offset-8 decoration-amber-500' : ''
            }`}
          >
            Inspector DB
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setAgentModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Exportar & MCP
          </button>
        </div>
      </header>

      {/* Secondary Workspace Pipeline Stepper + Active Project Selector */}
      <div className="px-6 py-2.5 border-b border-slate-800/80 bg-[#0B0D10] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto py-0.5">
          {PIPELINE_STEPS.map((step) => {
            const active = !inspectorOpen && activeStage === step.id;
            const disabled = step.id >= 3 && !projectState;
            return (
              <button
                key={step.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setInspectorOpen(false);
                  setActiveStage(step.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/50'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          {projects.length > 0 && (
            <>
              <span className="text-slate-500 hidden sm:inline">Projeto:</span>
              <select
                value={projectState?.project.id || ''}
                onChange={(e) => handleSelectProject(e.target.value)}
                aria-label="Selecionar projeto ativo"
                className="px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-slate-200 text-xs max-w-[200px] truncate focus:outline-none focus:border-amber-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setInspectorOpen(false);
              setForceNewProject(true);
              setActiveStage(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-700 text-slate-200 hover:border-amber-500/70 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer md:hidden"
          >
            <Database className="w-3.5 h-3.5" />
            <span>DB</span>
          </button>
        </div>
      </div>

      {/* Main Studio Workspace */}
      <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto flex flex-col gap-6">
        {inspectorOpen ? (
          <ScanInspector projectState={projectState} dbInspectorOnly />
        ) : activeStage === 1 ? (
          <SheetUploader
            projectState={projectState}
            forceNewMode={forceNewProject}
            onClearForceNew={() => setForceNewProject(false)}
            onProjectLoaded={applyLoadedProject}
            onProjectDeleted={handleProjectDeleted}
            onAdvanceStage={setActiveStage}
          />
        ) : activeStage === 2 ? (
          <ScanInspector projectState={projectState} onAdvanceStage={setActiveStage} />
        ) : activeStage === 3 && projectState ? (
          <TextureStudio
            projectState={projectState}
            presets={texturePresets}
            onProjectUpdated={applyLoadedProject}
            onAdvanceStage={setActiveStage}
          />
        ) : is3DStage && projectState ? (
          <div className="flex flex-col lg:flex-row gap-5 items-stretch flex-1">
            {/* Left / Center 3D Viewport + Stage Controls */}
            <div className="flex-1 flex flex-col gap-4 min-w-0">
              {/* Stage Header & Animation Toolbar */}
              <div className="p-3.5 rounded-xl bg-[#12161D] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-semibold text-slate-100">
                    {activeStage === 4 && '04. Modelador Orgânico & Escultura 3D'}
                    {activeStage === 5 && '05. Rigging Humanoide, Expressões & Animações'}
                    {activeStage === 6 &&
                      `06. Comparação Lado a Lado (${projectState.outfitKits.length} Kits Sincronizados)`}
                    {activeStage === 7 &&
                      `07. Modelagem 3 Vistas & Teste de Acessórios (${projectState.accessories.length} Itens)`}
                    {activeStage === 8 && '08. Revisão Final, GLB & Exportação Godot 4.8'}
                  </h1>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {projectState.project.name} · {styleFamily} · {activeShaderPreset.name}
                    {triangleCount > 0 && (
                      <span className="ml-2 font-mono text-slate-400">
                        ({boneCount} ossos · {(triangleCount / 1000).toFixed(1)}k tris · Godot 4.8)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeClip}
                    onChange={(e) => {
                      setActiveBvhClip(null);
                      setActiveClip(e.target.value as AnimationClipName);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-100 cursor-pointer max-w-[210px]"
                  >
                    {ANIMATION_CLIPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {activeBvhClip && (
                    <button
                      type="button"
                      onClick={() => setActiveBvhClip(null)}
                      title="Clique para desativar pose BVH MakeHuman"
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/50 text-[11px] text-emerald-200 cursor-pointer max-w-[160px] truncate"
                    >
                      BVH: {activeBvhClip.name} ×
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-200 hover:border-amber-500 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Pausar' : 'Tocar'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setLightingMood((m) =>
                        m === 'studio' ? 'clay' : m === 'clay' ? 'noir_night' : 'studio'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      lightingMood === 'noir_night'
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                        : lightingMood === 'clay'
                          ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                          : 'bg-[#0E1117] border-slate-700 text-slate-200'
                    }`}
                    title="Alternar iluminação: Estúdio Claro → Argila Escultura → Noir Ciberpunk"
                  >
                    {lightingMood === 'noir_night' ? (
                      <Moon className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>
                      {lightingMood === 'studio'
                        ? 'Estúdio'
                        : lightingMood === 'clay'
                          ? 'Argila'
                          : 'Noir'}
                    </span>
                  </button>

                  <label
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0E1117] border border-slate-700 text-[11px] text-slate-300"
                    title="Brilho / Exposição da Luz no Visualizador"
                  >
                    <span>Luz</span>
                    <input
                      type="range"
                      min={0.75}
                      max={1.7}
                      step={0.05}
                      value={viewportBrightness}
                      onChange={(e) => setViewportBrightness(Number(e.target.value))}
                      className="w-16 accent-amber-500 cursor-pointer"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowSkeleton((s) => !s)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      showSkeleton
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-[#0E1117] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Bone className="w-3.5 h-3.5" />
                    <span>Rig</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => viewportRef.current?.focusFace()}
                    className="p-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-slate-300 hover:text-amber-300 cursor-pointer"
                    title="Focar no Rosto"
                  >
                    <Focus className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => viewportRef.current?.resetCamera()}
                    className="p-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-slate-300 hover:text-slate-100 cursor-pointer"
                    title="Resetar Câmera"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/50 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    title="Salvar ficha completa do personagem em Markdown (.md) com URLs, códigos, cores, gênero e medidas"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Ficha .MD</span>
                  </button>
                </div>
              </div>

              {/* 3D Canvas */}
              <div className="flex-1 min-h-[520px]">
                <Viewport3D
                  ref={viewportRef}
                  projectState={projectState}
                  activeStage={activeStage}
                  shaderPreset={activeShaderPreset}
                  shaderUniforms={shaderUniforms}
                  activeClip={activeClip}
                  activeBvhClip={activeBvhClip}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  showPreviewProps={showPreviewProps}
                  exportAnimationIds={exportAnimationIdsArray}
                  showSkeleton={showSkeleton || activeStage === 5}
                  selectedKitIndex={selectedKitIndex}
                  enabledAccessoryIds={enabledAccessoryIds}
                  styleFamily={styleFamily}
                  morphologyParams={morphologyParams}
                  facialExpressions={facialExpressions}
                  sculptDeltas={sculptDeltas}
                  sculptBrush={sculptBrush}
                  lightingMood={lightingMood}
                  viewportBrightness={viewportBrightness}
                  sceneLight={sceneLight}
                  customBaseMesh={customBaseMesh}
                  equippedMhAssets={equippedMhAssets}
                  accessoryColors={accessoryColors}
                  kitGarmentColors={kitGarmentColors}
                  onSculptCommit={handleSculptCommit}
                  onStatsChange={(st) => {
                    setTriangleCount(st.triangles);
                    setBoneCount(st.bones);
                  }}
                  onFitReportsChange={setMhFitReports}
                />
              </div>

              {/* Stage-specific Bottom Controls */}
              {activeStage === 6 && projectState.outfitKits.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#12161D] border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {projectState.outfitKits.map((kit, idx) => {
                    const garments: Array<{
                      name: string;
                      primary_hex?: string;
                      secondary_hex?: string;
                    }> = JSON.parse(kit.garments_json || '[]');
                    return (
                      <div
                        key={kit.id}
                        className="p-3 rounded-lg bg-[#0E1117] border border-slate-800 text-xs flex flex-col gap-2"
                      >
                        <div className="font-semibold text-amber-300">
                          Instância {idx + 1} · {kit.kit_name}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {garments.map((g, gIdx) => {
                            const gKey = `${kit.id}_${gIdx}`;
                            const ov = kitGarmentColors[gKey];
                            const pHex = ov?.primary || g.primary_hex || '#334155';
                            const sHex = ov?.secondary || g.secondary_hex || '#64748B';
                            return (
                              <div
                                key={gKey}
                                className="flex items-center justify-between gap-2 text-[11px] text-slate-300"
                              >
                                <span className="truncate">{g.name}</span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    type="color"
                                    value={pHex}
                                    onChange={(e) =>
                                      handleChangeKitGarmentColor(gKey, { primary: e.target.value })
                                    }
                                    title="Cor principal da peça"
                                    className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
                                  />
                                  <input
                                    type="color"
                                    value={sHex}
                                    onChange={(e) =>
                                      handleChangeKitGarmentColor(gKey, {
                                        secondary: e.target.value,
                                      })
                                    }
                                    title="Cor secundária / detalhe"
                                    className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeStage === 7 && (
                <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-200">
                      Acessórios (Modelados em 3 Vistas · Toggle & Cores Personalizadas)
                    </span>
                    {projectState.outfitKits.length > 0 && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400">Vestir Kit:</span>
                        {projectState.outfitKits.map((k, idx) => (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => setSelectedKitIndex(idx)}
                            className={`px-2.5 py-1 rounded border cursor-pointer ${
                              selectedKitIndex === idx
                                ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                                : 'bg-[#0E1117] border-slate-800 text-slate-400'
                            }`}
                          >
                            Kit {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {projectState.accessories.map((acc) => {
                      const active = enabledAccessoryIds.has(acc.id);
                      let cfg: { primary_hex?: string; secondary_hex?: string } = {};
                      try {
                        cfg = JSON.parse(acc.mesh_config_json || '{}');
                      } catch {
                        cfg = {};
                      }
                      const ov = accessoryColors[acc.id];
                      const pHex = ov?.primary || cfg.primary_hex || '#D4A359';
                      const sHex = ov?.secondary || cfg.secondary_hex || '#475569';
                      return (
                        <div
                          key={acc.id}
                          className={`flex flex-col gap-2 p-2.5 rounded-lg border text-left text-xs transition-colors ${
                            active
                              ? 'bg-amber-500/12 border-amber-500/60 text-slate-100'
                              : 'bg-[#0E1117] border-slate-800 text-slate-400'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleAccessory(acc.id)}
                            className="flex items-center justify-between gap-2 text-left cursor-pointer w-full"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold truncate">{acc.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                Bone: {acc.attach_bone}
                              </div>
                            </div>
                            {active ? (
                              <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                          </button>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                            <label className="inline-flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                              <span>Principal</span>
                              <input
                                type="color"
                                value={pHex}
                                onChange={(e) =>
                                  handleChangeAccessoryColor(acc.id, { primary: e.target.value })
                                }
                                className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                              <span>Detalhe</span>
                              <input
                                type="color"
                                value={sHex}
                                onChange={(e) =>
                                  handleChangeAccessoryColor(acc.id, { secondary: e.target.value })
                                }
                                className="w-5 h-4 rounded bg-transparent border-0 cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeStage === 8 && (
                <GodotExporterPanel
                  projectState={projectState}
                  activeShader={activeShaderPreset}
                  shaderUniforms={shaderUniforms}
                  onDownloadZip={handleDownloadZip}
                  onDownloadGlb={handleDownloadGlb}
                  onDownloadMarkdown={handleDownloadMarkdown}
                  downloadingZip={downloadingZip}
                />
              )}

              {activeStage < 8 && (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={downloadingZip}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#12161D] border border-slate-800 hover:border-slate-700 text-xs text-slate-300 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>{downloadingZip ? 'Empacotando...' : 'Baixar ZIP do Estado Atual'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStage((s) => Math.min(8, s + 1))}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    Próxima Etapa ({activeStage + 1}/8)
                  </button>
                </div>
              )}
            </div>

            {/* Unified Right Studio Dock: Morphology (MakeHuman/Conan Exiles) + Clay Sculpt + Facial Expressions + Shader */}
            <MorphologyStudioPanel
              projectId={projectState.project.id}
              styleFamily={styleFamily}
              params={morphologyParams}
              expressions={facialExpressions}
              presets={morphologyPresets}
              sculptBrush={sculptBrush}
              canUndoSculpt={sculptHistory.length > 0}
              sculptedVertexCount={sculptedVertexCount}
              savingMorphology={savingMorphology}
              shaders={shaders}
              activeShaderId={activeShaderId}
              shaderUniforms={shaderUniforms}
              sceneLight={sceneLight}
              onChangeStyleFamily={setStyleFamily}
              onChangeParams={setMorphologyParams}
              onChangeExpressions={setFacialExpressions}
              onApplyPreset={handleApplyMorphologyPreset}
              onPresetsChanged={setMorphologyPresets}
              onProjectStateUpdated={applyLoadedProject}
              onChangeSculptBrush={setSculptBrush}
              onUndoSculpt={handleUndoSculpt}
              onResetSculpt={handleResetSculpt}
              onSaveNow={() =>
                persistMorphologyNow(
                  projectState.project.id,
                  styleFamily,
                  morphologyParams,
                  facialExpressions,
                  sculptDeltas
                )
              }
              onFocusFace={() => viewportRef.current?.focusFace()}
              onFocusBody={() => viewportRef.current?.focusFullBody()}
              onSelectShader={handleSelectShader}
              onChangeShaderUniforms={setShaderUniforms}
              onChangeSceneLight={setSceneLight}
              customBaseMesh={customBaseMesh}
              onUploadCustomBaseMesh={setCustomBaseMesh}
              hasProjectSheet={projectState.sheets.length > 0}
              equippedMhAssets={equippedMhAssets}
              mhFitReports={mhFitReports}
              onChangeEquippedMhAssets={setEquippedMhAssets}
              projectAccessories={projectState.accessories}
              enabledAccessoryIds={enabledAccessoryIds}
              accessoryColors={accessoryColors}
              onChangeAccessoryColor={handleChangeAccessoryColor}
              activeClip={activeClip}
              activeBvhClip={activeBvhClip}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              showPreviewProps={showPreviewProps}
              exportAnimationIds={exportAnimationIds}
              onSelectClip={setActiveClip}
              onSelectBvhClip={setActiveBvhClip}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onChangePlaybackSpeed={setPlaybackSpeed}
              onTogglePreviewProps={setShowPreviewProps}
              onChangeExportAnimationIds={setExportAnimationIds}
              onDownloadMarkdown={handleDownloadMarkdown}
            />
          </div>
        ) : (
          <div className="p-8 rounded-xl bg-[#12161D] border border-slate-800 text-center">
            <p className="text-sm text-slate-300">
              Carregue uma folha de referência ou o projeto demo na Etapa 1 para iniciar o pipeline 3D.
            </p>
            <button
              type="button"
              onClick={() => setActiveStage(1)}
              className="mt-4 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Ir para Etapa 1
            </button>
          </div>
        )}
      </main>

      <AgentIntegrationModal
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        projectId={projectState?.project.id || null}
        onDownloadZip={handleDownloadZip}
        downloading={downloadingZip}
      />
    </div>
  );
}
