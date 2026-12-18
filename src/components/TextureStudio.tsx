import { useState } from 'react';
import { Palette, Sparkles, Layers } from 'lucide-react';
import type { ProjectFullState, TexturePresetRecord } from '../types/character';

interface TextureStudioProps {
  projectState: ProjectFullState;
  presets: TexturePresetRecord[];
  onProjectUpdated: (state: ProjectFullState) => void;
  onAdvanceStage: (stage: number) => void;
}

export function TextureStudio({
  projectState,
  presets,
  onProjectUpdated,
  onAdvanceStage,
}: TextureStudioProps) {
  const [selectedPreset, setSelectedPreset] = useState<string>(
    presets[0]?.id || 'noir_wolf_among_us'
  );
  const [customPrompt, setCustomPrompt] = useState('');
  const [useAiGuidance, setUseAiGuidance] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePreset = presets.find((p) => p.id === selectedPreset) || presets[0];

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectState.project.id}/textures/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset_id: selectedPreset,
          target_type: 'character_base',
          target_ref_id: projectState.project.id,
          custom_prompt: customPrompt,
          use_ai_guidance: useAiGuidance,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao sintetizar texturas.');
      onProjectUpdated(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const latestTex = projectState.textures[projectState.textures.length - 1];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            03. Texturas IA & Atlas UV com Presets Editáveis
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Sintetize mapas Albedo, Normal, Roughness e Ink Hatching alinhados ao estilo visual escolhido.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAdvanceStage(4)}
          className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Avançar para Corpo Base 3D
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/50 border border-red-800 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Palette className="w-4 h-4 text-amber-400" />
            <span>Presets de Texturização</span>
          </div>

          <div className="flex flex-col gap-2">
            {presets.map((preset) => {
              const active = preset.id === selectedPreset;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPreset(preset.id)}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/12 border-amber-500/60 text-amber-100'
                      : 'bg-[#0E1117] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{preset.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                    {preset.prompt_modifier}
                  </div>
                </button>
              );
            })}
          </div>

          {activePreset && (
            <div className="flex flex-col gap-2 border-t border-slate-800 pt-3">
              <label className="text-xs font-medium text-slate-300">
                Ajuste / Prompt Editável do Atlas
              </label>
              <textarea
                rows={3}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={activePreset.prompt_modifier}
                className="w-full p-2.5 rounded-lg bg-[#0E1117] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAiGuidance}
                  onChange={(e) => setUseAiGuidance(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Usar orientação cromática do Gemini (`gemini-4-hydrogen`)</span>
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Sintetizando Mapas PNG...' : 'Gerar Mapas de Textura'}</span>
          </button>
        </div>

        <div className="lg:col-span-7 p-4 rounded-xl bg-[#12161D] border border-slate-800 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Mapas UV Gerados (Albedo · Normal · Roughness · Ink)</span>
            </div>
            {latestTex && (
              <span className="text-xs font-mono text-slate-400">{latestTex.preset_id}</span>
            )}
          </div>

          {!latestTex ? (
            <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-center p-6 rounded-lg bg-[#0E1117] border border-dashed border-slate-800">
              <p className="text-sm text-slate-300">Nenhuma textura gerada para este projeto ainda.</p>
              <p className="text-xs text-slate-500 mt-1">
                Escolha um preset ao lado e clique em "Gerar Mapas de Textura".
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Albedo UV', latestTex.albedo_path],
                  ['Normal Map', latestTex.normal_path],
                  ['Roughness', latestTex.roughness_path],
                  ['Ink Line / Hatch', latestTex.ink_line_path],
                ].map(([label, filePath]) => (
                  <div
                    key={String(label)}
                    className="rounded-lg bg-[#0E1117] border border-slate-800 overflow-hidden"
                  >
                    <div className="aspect-square bg-slate-950 flex items-center justify-center">
                      {filePath ? (
                        <img
                          src={`/api/files?path=${encodeURIComponent(filePath)}`}
                          alt={String(label)}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs text-slate-500">N/A</span>
                      )}
                    </div>
                    <div className="px-2.5 py-1.5 text-xs font-medium text-slate-200 border-t border-slate-800">
                      {label}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-lg bg-[#0E1117] border border-slate-800 text-xs text-slate-300">
                <span className="text-slate-400">Receita aplicada: </span>
                {latestTex.prompt_used}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
