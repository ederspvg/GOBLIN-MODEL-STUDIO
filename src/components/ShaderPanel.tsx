import { Sliders, Sparkles } from 'lucide-react';
import type { ShaderPresetRecord, ShaderUniformsConfig } from '../types/character';

interface ShaderPanelProps {
  shaders: ShaderPresetRecord[];
  activeShaderId: string;
  uniforms: ShaderUniformsConfig;
  onSelectShader: (shaderId: string) => void;
  onChangeUniforms: (next: ShaderUniformsConfig) => void;
}

export function ShaderPanel({
  shaders,
  activeShaderId,
  uniforms,
  onSelectShader,
  onChangeUniforms,
}: ShaderPanelProps) {
  const activePreset = shaders.find((s) => s.id === activeShaderId) || shaders[0];

  const updateField = <K extends keyof ShaderUniformsConfig>(
    key: K,
    value: ShaderUniformsConfig[K]
  ) => {
    onChangeUniforms({ ...uniforms, [key]: value });
  };

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-[#12161D] border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-100">Shader Studio 2D/3D</h2>
        </div>
        <span className="text-xs text-slate-400 font-mono">GLSL · Godot 4.8</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-slate-400">Preset de Renderização</label>
        <div className="flex flex-col gap-1.5">
          {shaders.map((shader) => {
            const active = shader.id === activeShaderId;
            return (
              <button
                key={shader.id}
                type="button"
                onClick={() => onSelectShader(shader.id)}
                className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                  active
                    ? 'bg-amber-500/12 border-amber-500/60 text-amber-100'
                    : 'bg-[#0E1117] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold truncate">{shader.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{shader.category}</div>
              </button>
            );
          })}
        </div>
      </div>

      {activePreset && (
        <p className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-3">
          {activePreset.description}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t border-slate-800/80 pt-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <Sliders className="w-3.5 h-3.5 text-slate-400" />
          <span>Parâmetros em Tempo Real</span>
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Bandas Cel-Shading</span>
            <span className="font-mono text-slate-200 tabular-nums">{uniforms.bands}</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={uniforms.bands}
            onChange={(e) => updateField('bands', Number(e.target.value))}
            className="accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Contorno Inverted Hull</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {(uniforms.outlineThickness * 1000).toFixed(1)} mm
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.03}
            step={0.001}
            value={uniforms.outlineThickness}
            onChange={(e) => updateField('outlineThickness', Number(e.target.value))}
            className="accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Hachura Nanquim (Noir)</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {Math.round(uniforms.hatchStrength * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={uniforms.hatchStrength}
            onChange={(e) => updateField('hatchStrength', Number(e.target.value))}
            className="accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Rim Light</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {Math.round(uniforms.rimIntensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.4}
            step={0.05}
            value={uniforms.rimIntensity}
            onChange={(e) => updateField('rimIntensity', Number(e.target.value))}
            className="accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Retícula Halftone (HQ)</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {uniforms.halftoneScale.toFixed(0)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={80}
            step={2}
            value={uniforms.halftoneScale}
            onChange={(e) => updateField('halftoneScale', Number(e.target.value))}
            className="accent-amber-500 cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Contorno</span>
            <input
              type="color"
              value={uniforms.outlineColor}
              onChange={(e) => updateField('outlineColor', e.target.value)}
              className="w-full h-8 rounded bg-transparent border border-slate-700 cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Sombra</span>
            <input
              type="color"
              value={uniforms.shadowTint}
              onChange={(e) => updateField('shadowTint', e.target.value)}
              className="w-full h-8 rounded bg-transparent border border-slate-700 cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Rim</span>
            <input
              type="color"
              value={uniforms.rimColor}
              onChange={(e) => updateField('rimColor', e.target.value)}
              className="w-full h-8 rounded bg-transparent border border-slate-700 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
