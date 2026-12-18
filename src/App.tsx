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
} from 'lucide-react';
import type {
  AnimationClipName,
  ProjectFullState,
  ProjectRecord,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  TexturePresetRecord,
} from './types/character';
import { SheetUploader } from './components/SheetUploader';
import { ScanInspector } from './components/ScanInspector';
import { TextureStudio } from './components/TextureStudio';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { ShaderPanel } from './components/ShaderPanel';
import { AgentIntegrationModal } from './components/AgentIntegrationModal';
import { GodotExporterPanel } from './components/GodotExporterPanel';
import { ANIMATION_CLIPS } from './three/RigAndAnimations';
import { triggerGlbDownload } from './three/GlbExportHelper';

const PIPELINE_STEPS = [
  { id: 1, label: '1. Folhas & Scanner' },
  { id: 2, label: '2. Banco & Proporções' },
  { id: 3, label: '3. Texturas IA' },
  { id: 4, label: '4. Corpo Base 3D' },
  { id: 5, label: '5. Rig & Animações' },
  { id: 6, label: '6. Kits Lado a Lado' },
  { id: 7, label: '7. Acessórios' },
  { id: 8, label: '8. Exportar & Agentes' },
];

const DEFAULT_UNIFORMS: ShaderUniformsConfig = {
  bands: 3,
  outlineThickness: 0.016,
  outlineColor: '#0A0B0E',
  shadowTint: '#162438',
  rimIntensity: 0.72,
  rimColor: '#5EEAD4',
  hatchDensity: 18,
  hatchStrength: 0.65,
  halftoneScale: 0,
  quantizeSteps: 0,
  specularStrength: 0.25,
};

export default function App() {
  const [activeStage, setActiveStage] = useState<number>(1);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectState, setProjectState] = useState<ProjectFullState | null>(null);
  const [shaders, setShaders] = useState<ShaderPresetRecord[]>([]);
  const [texturePresets, setTexturePresets] = useState<TexturePresetRecord[]>([]);

  const [activeShaderId, setActiveShaderId] = useState<string>('noir_wolf_among_us');
  const [shaderUniforms, setShaderUniforms] = useState<ShaderUniformsConfig>(DEFAULT_UNIFORMS);

  const [activeClip, setActiveClip] = useState<AnimationClipName>('Idle_Breathing');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [selectedKitIndex, setSelectedKitIndex] = useState(0);
  const [enabledAccessoryIds, setEnabledAccessoryIds] = useState<Set<string>>(new Set());
  const [downloadingZip, setDownloadingZip] = useState(false);

  const viewportRef = useRef<Viewport3DHandle | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/shaders').then((r) => r.json()),
      fetch('/api/texture-presets').then((r) => r.json()),
      fetch('/api/projects').then((r) => r.json()),
    ])
      .then(async ([shaderList, texList, projList]) => {
        setShaders(Array.isArray(shaderList) ? shaderList : []);
        setTexturePresets(Array.isArray(texList) ? texList : []);
        setProjects(Array.isArray(projList) ? projList : []);

        if (Array.isArray(shaderList) && shaderList.length > 0) {
          const first = shaderList[0] as ShaderPresetRecord;
          setActiveShaderId(first.id);
          setShaderUniforms(JSON.parse(first.uniforms_json));
        }

        if (Array.isArray(projList) && projList.length > 0) {
          const fullRes = await fetch(`/api/projects/${projList[0].id}`);
          if (fullRes.ok) {
            const full = (await fullRes.json()) as ProjectFullState;
            applyLoadedProject(full);
          }
        }
      })
      .catch(() => {});
  }, []);

  const applyLoadedProject = (full: ProjectFullState) => {
    setProjectState(full);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === full.project.id);
      return exists ? prev : [full.project, ...prev];
    });
    if (full.project.target_shader_id) {
      setActiveShaderId(full.project.target_shader_id);
      const found = shaders.find((s) => s.id === full.project.target_shader_id);
      if (found) setShaderUniforms(JSON.parse(found.uniforms_json));
    }
    setEnabledAccessoryIds(new Set(full.accessories.map((a) => a.id)));
  };

  const handleSelectProject = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}`);
    if (res.ok) {
      const full = (await res.json()) as ProjectFullState;
      applyLoadedProject(full);
    }
  };

  const handleSelectShader = async (shaderId: string) => {
    setActiveShaderId(shaderId);
    const preset = shaders.find((s) => s.id === shaderId);
    if (preset) {
      setShaderUniforms(JSON.parse(preset.uniforms_json));
    }
    if (projectState) {
      await fetch(`/api/projects/${projectState.project.id}/shader`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shader_id: shaderId }),
      });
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

      const res = await fetch(`/api/projects/${projectState.project.id}/export-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ glbRiggedBase64, glbShowcaseBase64 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao empacotar ZIP.');

      const a = document.createElement('a');
      a.href = data.downloadUrl;
      a.download = data.zipFileName;
      a.click();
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
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-800 bg-[#0E1117]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setInspectorOpen(false);
            setActiveStage(1);
          }}
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 font-display"
        >
          Goblin Model Studio
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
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
            Conectar OpenCode / Antigravity & Baixar ZIP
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

        <div className="flex items-center gap-2 text-xs">
          {projects.length > 0 && (
            <select
              value={projectState?.project.id || ''}
              onChange={(e) => handleSelectProject(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-[#12161D] border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-amber-500"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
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
            onProjectLoaded={applyLoadedProject}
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
                    {activeStage === 4 && '04. Corpo Base 3D (Apenas Roupas de Baixo)'}
                    {activeStage === 5 && '05. Rigging Humanoide & Animações Godot 4.8'}
                    {activeStage === 6 &&
                      `06. Comparação Lado a Lado (${projectState.outfitKits.length} Kits Sincronizados)`}
                    {activeStage === 7 &&
                      `07. Modelagem 3 Vistas & Teste de Acessórios (${projectState.accessories.length} Itens)`}
                    {activeStage === 8 && '08. Revisão Final, GLB & Exportação Godot 4.8'}
                  </h1>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {projectState.project.name} · Estilo {projectState.project.art_style} · Shader{' '}
                    {activeShaderPreset.name}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeClip}
                    onChange={(e) => setActiveClip(e.target.value as AnimationClipName)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-100 cursor-pointer"
                  >
                    {ANIMATION_CLIPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-200 hover:border-amber-500 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Pausar' : 'Tocar'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSkeleton((s) => !s)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      showSkeleton
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                        : 'bg-[#0E1117] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Bone className="w-3.5 h-3.5" />
                    <span>Esqueleto</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => viewportRef.current?.resetCamera()}
                    className="p-1.5 rounded-lg bg-[#0E1117] border border-slate-700 text-slate-300 hover:text-slate-100 cursor-pointer"
                    title="Resetar Câmera"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 3D Canvas */}
              <div className="flex-1 min-h-[460px]">
                <Viewport3D
                  ref={viewportRef}
                  projectState={projectState}
                  activeStage={activeStage}
                  shaderPreset={activeShaderPreset}
                  shaderUniforms={shaderUniforms}
                  activeClip={activeClip}
                  isPlaying={isPlaying}
                  showSkeleton={showSkeleton || activeStage === 5}
                  selectedKitIndex={selectedKitIndex}
                  enabledAccessoryIds={enabledAccessoryIds}
                />
              </div>

              {/* Stage-specific Bottom Controls */}
              {activeStage === 6 && projectState.outfitKits.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#12161D] border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {projectState.outfitKits.map((kit, idx) => (
                    <div
                      key={kit.id}
                      className="p-3 rounded-lg bg-[#0E1117] border border-slate-800 text-xs"
                    >
                      <div className="font-semibold text-amber-300">
                        Instância {idx + 1} · {kit.kit_name}
                      </div>
                      <div className="text-slate-400 mt-1">
                        {JSON.parse(kit.garments_json || '[]')
                          .map((g: { name: string }) => g.name)
                          .join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeStage === 7 && (
                <div className="p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-200">
                      Acessórios (Modelados em 3 Vistas & Encaixados no Esqueleto)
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
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => toggleAccessory(acc.id)}
                          className={`flex items-center justify-between p-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500/12 border-amber-500/60 text-slate-100'
                              : 'bg-[#0E1117] border-slate-800 text-slate-400'
                          }`}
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
                      );
                    })}
                  </div>
                </div>
              )}

              {activeStage === 8 && (
                <GodotExporterPanel
                  projectState={projectState}
                  activeShader={activeShaderPreset}
                  onDownloadZip={handleDownloadZip}
                  onDownloadGlb={handleDownloadGlb}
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

            {/* Persistent Right Shader Studio Panel */}
            <ShaderPanel
              shaders={shaders}
              activeShaderId={activeShaderId}
              uniforms={shaderUniforms}
              onSelectShader={handleSelectShader}
              onChangeUniforms={setShaderUniforms}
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
