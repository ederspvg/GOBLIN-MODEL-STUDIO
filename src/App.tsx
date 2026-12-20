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
  FileUp,
  FolderOpen,
  Save,
  Loader2,
} from 'lucide-react';
import type {
  AnimationClipName,
  FacialExpressionClipName,
  FacialExpressionWeights,
  MorphologyParams,
  MorphologyPresetRecord,
  ProjectFullState,
  ProjectLibrarySummary,
  ProjectStudioState,
  SavedMakeHumanAssetRef,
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
import { ProjectLibraryModal } from './components/ProjectLibraryModal';
import { GodotExporterPanel } from './components/GodotExporterPanel';
import { ANIMATION_CLIPS } from './three/RigAndAnimations';
import { GAME_ANIMATION_CATALOG } from './three/GameActionAnimations';
import {
  fetchAndParseMakeHumanBvhPose,
  type ParsedBvhClip,
} from './three/MakeHumanBvhRetargeter';
import { DEFAULT_SCENE_LIGHT } from './three/ShadersGLSL';
import JSZip from 'jszip';
import { triggerGlbBytesDownload, type GodotGlbExportStats } from './three/GlbExportHelper';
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
import {
  fetchParsedMhCloAsset,
  type EquippedMakeHumanAsset,
  type FittedAssetReport,
  type MakeHumanSlot,
} from './three/MhCloFitter';
import type { ColorOverridePair } from './three/AccessoryBuilder';
import {
  buildCharacterBlueprintMarkdown,
  downloadCharacterMarkdown,
} from './utils/characterMarkdownExporter';
import { buildActiveMpfbEyeTargets } from './utils/eyeShapePresets';
import { parseCharacterBlueprintMarkdown } from './utils/characterMarkdownImporter';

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
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [forceNewProject, setForceNewProject] = useState(false);
  const [importingMd, setImportingMd] = useState(false);
  const [importMdError, setImportMdError] = useState<string | null>(null);
  const [restoringMessage, setRestoringMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectLibrarySummary[]>([]);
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
  const [activeFacialClip, setActiveFacialClip] = useState<FacialExpressionClipName | null>(null);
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
  const [downloadingGlb, setDownloadingGlb] = useState(false);
  const [decimateGlbForGodot, setDecimateGlbForGodot] = useState(false);
  const [lastGlbStats, setLastGlbStats] = useState<GodotGlbExportStats | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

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
  const topMdInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextAutoSaveRef = useRef(true);
  const loadSessionRef = useRef(0);
  const hydratingAssetsRef = useRef(false);
  const lastExportedAtRef = useRef<string | null>(null);
  const concludedAtRef = useRef<string | null>(null);

  const refreshProjectsList = async () => {
    try {
      const list = await safeFetchJson<ProjectLibrarySummary[]>('/api/projects');
      if (Array.isArray(list)) setProjects(list);
    } catch {
      // ignore transient refresh failure
    }
  };

  useEffect(() => {
    // Preload MakeHuman CC0 sculpted base mesh in background immediately on app launch
    loadMakeHumanAssets().catch(() => {});
    Promise.all([
      safeFetchJson<ShaderPresetRecord[]>('/api/shaders'),
      safeFetchJson<TexturePresetRecord[]>('/api/texture-presets'),
      safeFetchJson<ProjectLibrarySummary[]>('/api/projects'),
      safeFetchJson<MorphologyPresetRecord[]>('/api/morphology-presets'),
    ])
      .then(async ([shaderList, texList, projList, morphList]) => {
        const safeShaders = Array.isArray(shaderList) ? shaderList : [];
        setShaders(safeShaders);
        setTexturePresets(Array.isArray(texList) ? texList : []);
        setProjects(Array.isArray(projList) ? projList : []);
        setMorphologyPresets(Array.isArray(morphList) ? morphList : []);

        if (safeShaders.length > 0) {
          const first = safeShaders[0];
          setActiveShaderId(first.id);
          setShaderUniforms(JSON.parse(first.uniforms_json));
        }

        if (Array.isArray(projList) && projList.length > 0) {
          const full = await safeFetchJson<ProjectFullState>(`/api/projects/${projList[0].id}`);
          applyLoadedProject(full, { shaderCatalog: safeShaders });
        }
      })
      .catch(() => {});
  }, []);

  const buildStudioStateSnapshot = (overrides?: {
    lastExportedAt?: string | null;
    concludedAt?: string | null;
    activeStageOverride?: number;
  }): ProjectStudioState => {
    const mhRefs: SavedMakeHumanAssetRef[] = equippedMhAssets.map((a) => ({
      nid: a.nid,
      title: a.title,
      slot: a.slot,
      license: a.license,
      tintHex: a.tintHex,
      useOriginalTexture: a.useOriginalTexture,
      thumbUrl: a.thumbProxyUrl,
    }));
    return {
      activeStage: overrides?.activeStageOverride ?? activeStage,
      equippedMhAssets: mhRefs,
      selectedKitIndex,
      kitGarmentColors,
      enabledAccessoryIds: Array.from(enabledAccessoryIds),
      accessoryColors,
      shaderUniforms,
      sceneLight,
      lightingMood,
      viewportBrightness,
      activeClip,
      activeBvhNid: activeBvhClip?.nid ?? null,
      activeBvhName: activeBvhClip?.name ?? null,
      exportAnimationIds: Array.from(exportAnimationIds),
      lastExportedAt:
        overrides && 'lastExportedAt' in overrides
          ? overrides.lastExportedAt
          : lastExportedAtRef.current,
      concludedAt:
        overrides && 'concludedAt' in overrides
          ? overrides.concludedAt
          : concludedAtRef.current,
    };
  };

  const persistFullProjectNow = async (
    pid: string,
    options?: {
      markExported?: boolean;
      markConcluded?: boolean;
      showToast?: boolean;
      overrideMorph?: {
        style_family: StyleFamily;
        params: MorphologyParams;
        expressions: FacialExpressionWeights;
        sculpt_deltas: SculptDeltasMap;
      };
    }
  ) => {
    setSavingMorphology(true);
    try {
      const now = new Date().toISOString();
      if (options?.markExported) {
        lastExportedAtRef.current = now;
        concludedAtRef.current = now;
      } else if (options?.markConcluded) {
        concludedAtRef.current = now;
      }

      const morph = options?.overrideMorph || {
        style_family: styleFamily,
        params: morphologyParams,
        expressions: facialExpressions,
        sculpt_deltas: sculptDeltas,
      };
      const snapshot = buildStudioStateSnapshot();

      const res = await safeFetchJson<{ ok: boolean; projects?: ProjectLibrarySummary[] }>(
        `/api/projects/${pid}/studio-state`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target_shader_id: activeShaderId,
            morphology: morph,
            state: snapshot,
          }),
        }
      );
      if (Array.isArray(res.projects)) {
        setProjects(res.projects);
      }
      if (options?.showToast) {
        setSavedNotice('Projeto salvo na biblioteca ✓');
        window.setTimeout(() => setSavedNotice(null), 2600);
      }
    } catch {
      // Non-fatal auto-save retry on next edit
    } finally {
      setSavingMorphology(false);
    }
  };

  const applyLoadedProject = (
    full: ProjectFullState,
    options?: { openIn3D?: boolean; shaderCatalog?: ShaderPresetRecord[] }
  ) => {
    const session = ++loadSessionRef.current;
    skipNextAutoSaveRef.current = true;
    hydratingAssetsRef.current = false;
    setRestoringMessage(null);
    setProjectState(full);

    const shaderList = options?.shaderCatalog || shaders;

    // Parse persisted studio state if present
    let savedStudio: Partial<ProjectStudioState> | null = null;
    if (full.studioState?.state_json) {
      try {
        savedStudio = JSON.parse(full.studioState.state_json) as Partial<ProjectStudioState>;
      } catch {
        savedStudio = null;
      }
    }

    lastExportedAtRef.current = savedStudio?.lastExportedAt ?? full.exports[0]?.created_at ?? null;
    concludedAtRef.current = savedStudio?.concludedAt ?? null;

    if (full.project.target_shader_id) {
      setActiveShaderId(full.project.target_shader_id);
      const found = shaderList.find((s) => s.id === full.project.target_shader_id);
      if (savedStudio?.shaderUniforms) {
        setShaderUniforms({ ...DEFAULT_UNIFORMS, ...savedStudio.shaderUniforms });
      } else if (found) {
        setShaderUniforms(JSON.parse(found.uniforms_json));
      }
    } else if (savedStudio?.shaderUniforms) {
      setShaderUniforms({ ...DEFAULT_UNIFORMS, ...savedStudio.shaderUniforms });
    }

    // Restore accessories enabled state & custom colors
    if (Array.isArray(savedStudio?.enabledAccessoryIds)) {
      const validIds = new Set(full.accessories.map((a) => a.id));
      setEnabledAccessoryIds(
        new Set(savedStudio.enabledAccessoryIds.filter((id) => validIds.has(id)))
      );
    } else {
      setEnabledAccessoryIds(new Set(full.accessories.map((a) => a.id)));
    }
    setAccessoryColors(savedStudio?.accessoryColors || {});

    // Restore kit selection & kit colors
    setSelectedKitIndex(
      typeof savedStudio?.selectedKitIndex === 'number'
        ? Math.max(0, Math.min(Math.max(0, full.outfitKits.length - 1), savedStudio.selectedKitIndex))
        : 0
    );
    setKitGarmentColors(savedStudio?.kitGarmentColors || {});

    // Restore lighting & animations
    setSceneLight(savedStudio?.sceneLight ? { ...DEFAULT_SCENE_LIGHT, ...savedStudio.sceneLight } : DEFAULT_SCENE_LIGHT);
    setLightingMood(savedStudio?.lightingMood || 'studio');
    setViewportBrightness(
      typeof savedStudio?.viewportBrightness === 'number' ? savedStudio.viewportBrightness : 1.12
    );
    setActiveClip(savedStudio?.activeClip || 'Idle_Breathing');
    setActiveBvhClip(null);
    if (Array.isArray(savedStudio?.exportAnimationIds) && savedStudio.exportAnimationIds.length > 0) {
      setExportAnimationIds(new Set(savedStudio.exportAnimationIds));
    } else {
      setExportAnimationIds(
        new Set(GAME_ANIMATION_CATALOG.filter((c) => c.defaultExport).map((c) => c.id))
      );
    }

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

    // Jump straight into the saved 3D stage when reopening from Library or importing MD
    if (options?.openIn3D) {
      const targetStage =
        typeof savedStudio?.activeStage === 'number' && savedStudio.activeStage >= 4 && savedStudio.activeStage <= 8
          ? savedStudio.activeStage
          : 4;
      setInspectorOpen(false);
      setActiveStage(targetStage);
    }

    // Hydrate saved MakeHuman clothes/hair & BVH pose asynchronously so exact look returns automatically
    const savedAssets = Array.isArray(savedStudio?.equippedMhAssets)
      ? savedStudio.equippedMhAssets.filter((a) => Number.isInteger(Number(a?.nid)) && Number(a.nid) > 0)
      : [];
    const savedBvhNid =
      typeof savedStudio?.activeBvhNid === 'number' && savedStudio.activeBvhNid > 0
        ? savedStudio.activeBvhNid
        : null;

    if (savedAssets.length > 0 || savedBvhNid) {
      hydratingAssetsRef.current = true;
      setRestoringMessage(
        savedAssets.length > 0
          ? `Restaurando ${savedAssets.length} ${savedAssets.length === 1 ? 'peça MakeHuman salva' : 'peças MakeHuman salvas'}...`
          : 'Restaurando pose MakeHuman salva...'
      );

      Promise.all([
        Promise.all(
          savedAssets.map(async (ref): Promise<EquippedMakeHumanAsset | null> => {
            try {
              const parsed = await fetchParsedMhCloAsset(Number(ref.nid));
              return {
                nid: Number(ref.nid),
                title: ref.title || parsed.title || `Asset #${ref.nid}`,
                slot: ((ref.slot || parsed.slot || 'accessory') as MakeHumanSlot),
                license: ref.license || parsed.license || 'CC0',
                thumbProxyUrl: ref.thumbUrl || `/api/makehuman-assets/thumb/${ref.nid}`,
                tintHex: ref.tintHex || parsed.diffuseColorHex || '#FFFFFF',
                useOriginalTexture:
                  typeof ref.useOriginalTexture === 'boolean' ? ref.useOriginalTexture : true,
                parsed,
              };
            } catch {
              return null;
            }
          })
        ),
        savedBvhNid
          ? fetchAndParseMakeHumanBvhPose(savedBvhNid).catch(() => null)
          : Promise.resolve(null),
      ])
        .then(([hydratedList, hydratedBvh]) => {
          if (loadSessionRef.current !== session) return;
          skipNextAutoSaveRef.current = true;
          const validEquipped = hydratedList.filter(
            (x): x is EquippedMakeHumanAsset => x !== null
          );
          setEquippedMhAssets(validEquipped);
          if (hydratedBvh) {
            setActiveBvhClip(hydratedBvh);
          }
          hydratingAssetsRef.current = false;
          setRestoringMessage(null);
        })
        .catch(() => {
          if (loadSessionRef.current !== session) return;
          hydratingAssetsRef.current = false;
          setRestoringMessage(null);
        });
    }

    refreshProjectsList();
  };

  // Debounced auto-save of complete project state (morphology + clothes + colors + accessories + shader + light + animations)
  useEffect(() => {
    if (!projectState) return;
    if (hydratingAssetsRef.current) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    const pid = projectState.project.id;
    saveTimerRef.current = window.setTimeout(() => {
      persistFullProjectNow(pid);
    }, 750);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [
    projectState?.project.id,
    activeStage,
    styleFamily,
    morphologyParams,
    facialExpressions,
    sculptDeltas,
    equippedMhAssets,
    selectedKitIndex,
    kitGarmentColors,
    enabledAccessoryIds,
    accessoryColors,
    activeShaderId,
    shaderUniforms,
    sceneLight,
    lightingMood,
    viewportBrightness,
    activeClip,
    activeBvhClip,
    exportAnimationIds,
  ]);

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

  const handleSelectProject = async (projectId: string, openIn3D = false) => {
    setForceNewProject(false);
    try {
      const full = await safeFetchJson<ProjectFullState>(`/api/projects/${projectId}`);
      applyLoadedProject(full, { openIn3D });
    } catch {
      // Ignore transient selection error
    }
  };

  const handleDuplicateProject = async (projectId: string) => {
    try {
      const duplicated = await safeFetchJson<ProjectFullState>(
        `/api/projects/${projectId}/duplicate`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) }
      );
      applyLoadedProject(duplicated, { openIn3D: true });
      setLibraryOpen(false);
    } catch (err) {
      setImportMdError(err instanceof Error ? err.message : 'Erro ao duplicar projeto.');
    }
  };

  const handleDeleteProjectById = async (projectId: string) => {
    try {
      await safeFetchJson(`/api/projects/${projectId}`, { method: 'DELETE' });
      await handleProjectDeleted(projectId);
    } catch {
      // ignore
    }
  };

  const handleImportMarkdownFile = async (file: File) => {
    setImportMdError(null);
    setImportingMd(true);
    try {
      const text = await file.text();
      const parsed = parseCharacterBlueprintMarkdown(text);
      const created = await safeFetchJson<ProjectFullState>('/api/projects/import-blueprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parsed.name,
          art_style: parsed.art_style,
          target_shader_id: parsed.target_shader_id,
          target_engine: parsed.target_engine,
          style_family: parsed.style_family,
          morphology_params: parsed.morphology_params,
          facial_expressions: parsed.facial_expressions,
          sculpt_deltas: parsed.sculpt_deltas,
          project_accessories: parsed.project_accessories,
          studio_state: parsed.studio_state,
        }),
      });
      setForceNewProject(false);
      setLibraryOpen(false);
      applyLoadedProject(created, { openIn3D: true });
      setSavedNotice(
        `Personagem "${parsed.name}" recriado (${parsed.summary.mhAssetCount} peças MH · ${parsed.summary.gender === 'female' ? 'Mulher' : 'Homem'}) ✓`
      );
      window.setTimeout(() => setSavedNotice(null), 4000);
    } catch (err) {
      setImportMdError(
        err instanceof Error ? err.message : 'Não foi possível ler a ficha Markdown (.md).'
      );
    } finally {
      setImportingMd(false);
    }
  };

  const handleProjectDeleted = async (deletedId: string) => {
    const remaining = projects.filter((p) => p.id !== deletedId);
    setProjects(remaining);
    if (projectState?.project.id === deletedId) {
      if (remaining.length > 0) {
        await handleSelectProject(remaining[0].id);
      } else {
        setProjectState(null);
        setActiveStage(1);
      }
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
    setExportError(null);
    try {
      // Persist latest eye shapes, eyebrows, morphology & studio state into SQLite BEFORE building ZIP
      await persistFullProjectNow(projectState.project.id, { markExported: true });

      // Request lightweight server workspace ZIP without uploading large GLB payloads (avoids HTTP 413)
      const [data, exportedGlbs] = await Promise.all([
        safeFetchJson<{
          downloadUrl: string;
          zipFileName: string;
          manifest?: { slug?: string };
        }>(`/api/projects/${projectState.project.id}/export-zip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }),
        viewportRef.current
          ? viewportRef.current.exportGlbBundle({ decimateTo15k: decimateGlbForGodot })
          : Promise.resolve({ riggedBytes: null, showcaseBytes: null, stats: null }),
      ]);

      if (exportedGlbs.stats) {
        setLastGlbStats(exportedGlbs.stats);
      }

      // Fetch the base workspace ZIP and merge live GLB models + verifiable .md blueprint + MPFB2 eye targets JSON
      const baseRes = await fetch(data.downloadUrl, {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!baseRes.ok) {
        throw new Error(`Falha ao baixar pacote base do workspace (HTTP ${baseRes.status}).`);
      }

      const baseZipBuffer = await baseRes.arrayBuffer();
      const zip = await JSZip.loadAsync(baseZipBuffer);
      const slug =
        data.manifest?.slug ||
        data.zipFileName.replace(/^charforge_workspace_/, '').replace(/\.zip$/i, '') ||
        'character';
      const rootFolder = `charforge_workspace_${slug}`;

      if (exportedGlbs.riggedBytes) {
        zip.file(
          `${rootFolder}/output/godot_4_8_project/models/${slug}_rigged.glb`,
          exportedGlbs.riggedBytes,
          { compression: 'STORE' }
        );
      }
      if (exportedGlbs.showcaseBytes) {
        zip.file(
          `${rootFolder}/output/godot_4_8_project/models/${slug}_showcase_kits.glb`,
          exportedGlbs.showcaseBytes,
          { compression: 'STORE' }
        );
      }

      // Include full verifiable Markdown blueprint (with MakeHuman eye shape targets, eyebrows, SHA-256, tint RGB & GDShader)
      const markdownBlueprint = buildCharacterBlueprintMarkdown({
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
        activeClip,
        activeBvhClip,
        exportAnimationIds: exportAnimationIdsArray,
        customBaseMesh,
        lightingMood,
        viewportBrightness,
        sculptDeltas,
      });
      zip.file(`${rootFolder}/ficha_${slug}_3d.md`, markdownBlueprint);

      // Include dedicated machine-readable MakeHuman / MPFB2 eye shape targets JSON for Blender 5.3 + MPFB2
      const activeEyeTargets = buildActiveMpfbEyeTargets(morphologyParams);
      zip.file(
        `${rootFolder}/data/mpfb2_eye_shape_targets.json`,
        JSON.stringify(
          {
            source: 'MakeHuman Official CC0 targets (makehuman/data/targets/eyes)',
            license: 'CC0 1.0 Universal',
            preset: morphologyParams.eye_shape_preset || 'default',
            targets: activeEyeTargets,
          },
          null,
          2
        )
      );

      const mergedBlob = await zip.generateAsync({ type: 'blob' });
      const blobUrl = URL.createObjectURL(mergedBlob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = data.zipFileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(blobUrl);
      }, 60000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setExportError(msg);
      console.error('Erro ao empacotar ZIP:', err);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadGlb = async () => {
    if (!projectState || !viewportRef.current) return;
    setDownloadingGlb(true);
    setExportError(null);
    try {
      const { riggedBytes, stats } = await viewportRef.current.exportGlbBundle({
        decimateTo15k: decimateGlbForGodot,
      });
      if (stats) {
        setLastGlbStats(stats);
      }
      if (riggedBytes) {
        const suffix = decimateGlbForGodot ? '_15k_rigged.glb' : '_rigged.glb';
        triggerGlbBytesDownload(riggedBytes, `${projectState.project.id}${suffix}`);
        await persistFullProjectNow(projectState.project.id, { markExported: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setExportError(msg);
      console.error('Erro ao exportar GLB:', err);
    } finally {
      setDownloadingGlb(false);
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
      lightingMood,
      viewportBrightness,
      sculptDeltas,
      customBaseMesh,
      activeClip,
      activeBvhClip,
      exportAnimationIds: exportAnimationIdsArray,
    });
    persistFullProjectNow(projectState.project.id, { markExported: true });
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

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={topMdInputRef}
            type="file"
            accept=".md,.markdown,.txt,.json,text/markdown,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportMarkdownFile(file);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            disabled={importingMd}
            onClick={() => topMdInputRef.current?.click()}
            title="Recriar personagem completo a partir de uma ficha .md exportada"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>{importingMd ? 'Recriando...' : 'Importar .MD'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportMdError(null);
              refreshProjectsList();
              setLibraryOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#12161D] border border-slate-700 hover:border-amber-500/60 hover:text-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Biblioteca ({projects.length})</span>
          </button>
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
                onChange={(e) => handleSelectProject(e.target.value, true)}
                aria-label="Selecionar projeto ativo"
                className="px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-slate-200 text-xs max-w-[200px] truncate focus:outline-none focus:border-amber-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.equipped_mh_count > 0 ? ` (${p.equipped_mh_count} peças)` : ''}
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

      {/* Status banner when restoring MakeHuman assets or importing MD */}
      {(restoringMessage || savedNotice || importMdError) && (
        <div className="px-6 pt-3 max-w-[1600px] w-full mx-auto">
          {restoringMessage && (
            <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{restoringMessage}</span>
            </div>
          )}
          {savedNotice && !restoringMessage && (
            <div className="px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">
              {savedNotice}
            </div>
          )}
          {importMdError && !libraryOpen && (
            <div className="px-3.5 py-2 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200 flex items-center justify-between gap-2">
              <span>{importMdError}</span>
              <button
                type="button"
                onClick={() => setImportMdError(null)}
                className="text-red-300 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Studio Workspace */}
      <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto flex flex-col gap-6">
        {inspectorOpen ? (
          <ScanInspector projectState={projectState} dbInspectorOnly />
        ) : activeStage === 1 ? (
          <SheetUploader
            projectState={projectState}
            projectCount={projects.length}
            importingMd={importingMd}
            forceNewMode={forceNewProject}
            onClearForceNew={() => setForceNewProject(false)}
            onProjectLoaded={(state) => applyLoadedProject(state)}
            onProjectDeleted={handleProjectDeleted}
            onAdvanceStage={setActiveStage}
            onOpenLibrary={() => {
              setImportMdError(null);
              refreshProjectsList();
              setLibraryOpen(true);
            }}
            onImportMarkdownFile={handleImportMarkdownFile}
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
                    disabled={savingMorphology}
                    onClick={() =>
                      persistFullProjectNow(projectState.project.id, {
                        markConcluded: true,
                        showToast: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/50 text-xs font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                    title="Salvar estado completo do personagem na Biblioteca de Projetos (medidas, roupas, cores, acessórios, shader e animações)"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingMorphology ? 'Salvando...' : 'Salvar'}</span>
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
                  activeFacialClip={activeFacialClip}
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
                  downloadingGlb={downloadingGlb}
                  decimateGlbForGodot={decimateGlbForGodot}
                  onToggleDecimateGlbForGodot={setDecimateGlbForGodot}
                  lastGlbStats={lastGlbStats}
                  exportError={exportError}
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
                persistFullProjectNow(projectState.project.id, {
                  markConcluded: true,
                  showToast: true,
                })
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
              activeFacialClip={activeFacialClip}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              showPreviewProps={showPreviewProps}
              exportAnimationIds={exportAnimationIds}
              onSelectClip={setActiveClip}
              onSelectBvhClip={setActiveBvhClip}
              onSelectFacialClip={setActiveFacialClip}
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
              Carregue uma folha de referência, abra um personagem salvo na Biblioteca ou importe uma ficha <code className="text-amber-300">.md</code>.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setActiveStage(1)}
                className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Ir para Etapa 1
              </button>
              <button
                type="button"
                onClick={() => {
                  refreshProjectsList();
                  setLibraryOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-[#0E1117] border border-slate-700 text-slate-200 text-sm cursor-pointer"
              >
                Abrir Biblioteca ({projects.length})
              </button>
            </div>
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

      <ProjectLibraryModal
        open={libraryOpen}
        projects={projects}
        activeProjectId={projectState?.project.id || null}
        importingMd={importingMd}
        importError={importMdError}
        onClose={() => setLibraryOpen(false)}
        onOpenProject={(pid, openIn3D) => handleSelectProject(pid, openIn3D)}
        onDuplicateProject={handleDuplicateProject}
        onDeleteProject={handleDeleteProjectById}
        onImportMarkdownFile={handleImportMarkdownFile}
        onCreateNewProject={() => {
          setInspectorOpen(false);
          setForceNewProject(true);
          setActiveStage(1);
        }}
      />
    </div>
  );
}
