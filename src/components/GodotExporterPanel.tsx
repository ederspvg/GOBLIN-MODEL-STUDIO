import { useState } from 'react';
import { Download, Box, Terminal, FileCode2, FileText, Scissors } from 'lucide-react';
import type { ProjectFullState, ShaderPresetRecord, ShaderUniformsConfig } from '../types/character';
import type { GodotGlbExportStats } from '../three/GlbExportHelper';
import { safeFetchJson } from '../utils/safeFetchJson';
import { buildGodotNoirToonShader } from '../utils/godotNoirShader';

interface GodotExporterPanelProps {
  projectState: ProjectFullState;
  activeShader: ShaderPresetRecord;
  shaderUniforms?: ShaderUniformsConfig;
  onDownloadZip: () => Promise<void>;
  onDownloadGlb: () => Promise<void>;
  onDownloadMarkdown: () => void;
  downloadingZip: boolean;
  downloadingGlb?: boolean;
  decimateGlbForGodot: boolean;
  onToggleDecimateGlbForGodot: (enabled: boolean) => void;
  lastGlbStats?: GodotGlbExportStats | null;
  exportError?: string | null;
}

export function GodotExporterPanel({
  projectState,
  activeShader,
  shaderUniforms,
  onDownloadZip,
  onDownloadGlb,
  onDownloadMarkdown,
  downloadingZip,
  downloadingGlb = false,
  decimateGlbForGodot,
  onToggleDecimateGlbForGodot,
  lastGlbStats = null,
  exportError = null,
}: GodotExporterPanelProps) {
  const [blenderResult, setBlenderResult] = useState<string | null>(null);
  const [runningBlender, setRunningBlender] = useState(false);

  const displayedGdShader = shaderUniforms
    ? buildGodotNoirToonShader(shaderUniforms)
    : activeShader.godot_gdshader;

  const handleRunLocalBlender = async () => {
    setRunningBlender(true);
    setBlenderResult(null);
    try {
      const data = await safeFetchJson<{
        ok: boolean;
        durationSec?: number;
        logFile?: string;
        error?: string;
      }>(`/api/projects/${projectState.project.id}/run-blender`, {
        method: 'POST',
      });
      setBlenderResult(
        data.ok
          ? `Build local no Blender concluído em ${data.durationSec}s (log: ${data.logFile}).`
          : data.error || 'Blender não encontrado neste ambiente.'
      );
    } catch (err: unknown) {
      setBlenderResult(err instanceof Error ? err.message : String(err));
    } finally {
      setRunningBlender(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 rounded-xl bg-[#12161D] border border-slate-800">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            08. Exportação Godot 4.8 & Workspace Local do Agente
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            GLB pronto para Godot 4.8 com 1 esqueleto compartilhado, cores PBR bakeadas, sobrancelhas, 21 clips corporais + 5 clips faciais e repouso sério noir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold border border-emerald-500/50 cursor-pointer whitespace-nowrap shrink-0"
            title="Salvar ficha técnica verificável em Markdown (.md) com URLs, SHA-256, tint RGB, mapa MPFB2, olhos e GDShader Godot 4.8"
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Salvar Ficha (.md)</span>
          </button>
          <button
            type="button"
            onClick={onDownloadGlb}
            disabled={downloadingGlb}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium border border-slate-700 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Box className="w-4 h-4 text-sky-400" />
            <span>{downloadingGlb ? 'Exportando .GLB...' : 'Baixar .GLB (Godot 4.8)'}</span>
          </button>
          <button
            type="button"
            onClick={handleRunLocalBlender}
            disabled={runningBlender}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium border border-slate-700 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>{runningBlender ? 'Executando Blender...' : 'Executar Blender Local'}</span>
          </button>
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={downloadingZip}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingZip ? 'Empacotando ZIP...' : 'Baixar Pacote Completo (.zip)'}</span>
          </button>
        </div>
      </div>

      {/* Godot 4.8 GLB Export Optimization Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-[#0E1117] border border-slate-800">
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={decimateGlbForGodot}
            onChange={(e) => onToggleDecimateGlbForGodot(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-amber-500 cursor-pointer"
          />
          <div className="flex flex-col">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Scissors className="w-3.5 h-3.5 text-amber-400" />
              <span>Decimar malha na exportação .GLB (alvo ≤ 15.000 tris visíveis)</span>
            </span>
            <span className="text-[11px] text-slate-400 mt-0.5">
              Preserva esqueleto único, pesos de skinning, morphs faciais e textura dos olhos; desmarcado exporta malha completa sem outlines.
            </span>
          </div>
        </label>

        {lastGlbStats && (
          <div className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-md px-2.5 py-1.5 whitespace-nowrap">
            {lastGlbStats.skinCount} skin · {lastGlbStats.meshCount} meshes ·{' '}
            {(lastGlbStats.triangleCount / 1000).toFixed(1)}k tris · {lastGlbStats.materialCount} PBR
          </div>
        )}
      </div>

      {exportError && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-200">
          Erro na exportação: {exportError}
        </div>
      )}

      {blenderResult && (
        <div className="p-3 rounded-lg bg-[#0E1117] border border-slate-700 text-xs text-slate-300">
          {blenderResult}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-3 rounded-lg bg-[#0E1117] border border-slate-800 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <FileCode2 className="w-4 h-4 text-amber-400" />
            <span>Shader Godot 4.8 gl_compatibility (uuh_noir_toon.gdshader)</span>
          </div>
          <pre className="text-[11px] font-mono text-slate-400 max-h-44 overflow-auto leading-relaxed">
            {displayedGdShader}
          </pre>
        </div>

        <div className="p-3 rounded-lg bg-[#0E1117] border border-slate-800 flex flex-col gap-2 text-xs text-slate-300">
          <div className="font-semibold text-slate-200">Estrutura Inclusa no Pacote (.zip)</div>
          <ul className="font-mono text-[11px] text-slate-400 space-y-1">
            <li>data/charforge.sqlite + data/schemas.json + data/mpfb2_eye_shape_targets.json</li>
            <li>ficha_&lt;personagem&gt;_3d.md + job_manifest.json + run_local_build.py</li>
            <li>mcp_server/index.mjs + opencode.jsonc + mcp_config.json</li>
            <li>.agents/skills/charforge-blender/SKILL.md</li>
            <li>.opencode/skills/charforge-blender/SKILL.md</li>
            <li>blender_pipeline/*.py (7 módulos bpy completos)</li>
            <li>output/godot_4_8_project/ (models/, scenes/, shaders/, materials/, scripts/)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
