import { Lightbulb, Sliders, Sparkles } from 'lucide-react';
import type {
  SceneLightSettings,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';

interface ShaderPanelProps {
  shaders: ShaderPresetRecord[];
  activeShaderId: string;
  uniforms: ShaderUniformsConfig;
  sceneLight?: SceneLightSettings;
  onSelectShader: (shaderId: string) => void;
  onChangeUniforms: (next: ShaderUniformsConfig) => void;
  onChangeSceneLight?: (next: SceneLightSettings) => void;
  embedded?: boolean;
}

const LAMP_PRESETS: Array<{
  label: string;
  patch: Partial<SceneLightSettings>;
}> = [
  {
    label: 'Estúdio',
    patch: { azimuthDeg: 28, elevationDeg: 32, intensity: 1.15, color: '#FFF6EA', ambientIntensity: 0.42 },
  },
  {
    label: 'Poste Noir',
    patch: { azimuthDeg: -52, elevationDeg: 58, intensity: 1.35, color: '#FFB86B', ambientIntensity: 0.24 },
  },
  {
    label: 'Neon Ciber',
    patch: { azimuthDeg: 68, elevationDeg: 18, intensity: 1.45, color: '#FF4FD8', ambientIntensity: 0.26 },
  },
  {
    label: 'Luar Frio',
    patch: { azimuthDeg: -38, elevationDeg: 45, intensity: 1.25, color: '#7DD3FC', ambientIntensity: 0.28 },
  },
  {
    label: 'Contra-Luz',
    patch: { azimuthDeg: 155, elevationDeg: 26, intensity: 1.5, color: '#FFE4A3', ambientIntensity: 0.34 },
  },
];

export function ShaderPanel({
  shaders,
  activeShaderId,
  uniforms,
  sceneLight,
  onSelectShader,
  onChangeUniforms,
  onChangeSceneLight,
  embedded = false,
}: ShaderPanelProps) {
  const activePreset = shaders.find((s) => s.id === activeShaderId) || shaders[0];

  const updateField = <K extends keyof ShaderUniformsConfig>(
    key: K,
    value: ShaderUniformsConfig[K]
  ) => {
    onChangeUniforms({ ...uniforms, [key]: value });
  };

  const updateLight = <K extends keyof SceneLightSettings>(
    key: K,
    value: SceneLightSettings[K]
  ) => {
    if (!sceneLight || !onChangeSceneLight) return;
    onChangeSceneLight({ ...sceneLight, [key]: value });
  };

  return (
    <aside
      className={
        embedded
          ? 'w-full flex flex-col gap-4'
          : 'w-full lg:w-80 shrink-0 bg-[#12161D] border border-slate-800 rounded-xl p-4 flex flex-col gap-4'
      }
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-100">Shader & Lâmpada 2D/3D</h2>
        </div>
        <span className="text-xs text-slate-400 font-mono">GLSL · Godot 4.8</span>
      </div>

      {/* Interactive Movable Scene Lamp Simulator */}
      {sceneLight && onChangeSceneLight && (
        <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-[#0E1117] border border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Lâmpada da Cena (Simulador)</span>
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={sceneLight.showLampGizmo}
                onChange={(e) => updateLight('showLampGizmo', e.target.checked)}
                className="accent-amber-500 cursor-pointer"
              />
              <span>Ver 3D</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1">
            {LAMP_PRESETS.map((lp) => (
              <button
                key={lp.label}
                type="button"
                onClick={() => onChangeSceneLight({ ...sceneLight, ...lp.patch })}
                className="px-2 py-1 rounded bg-[#12161D] border border-slate-700 hover:border-amber-500/70 text-[10px] text-slate-300 hover:text-amber-200 cursor-pointer"
              >
                {lp.label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Posição Horizontal (Ângulo)</span>
              <span className="font-mono text-slate-400 tabular-nums">{sceneLight.azimuthDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={2}
              value={sceneLight.azimuthDeg}
              onChange={(e) => updateLight('azimuthDeg', Number(e.target.value))}
              className="accent-amber-500 h-1.5 cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Altura da Lâmpada (Elevação)</span>
              <span className="font-mono text-slate-400 tabular-nums">{sceneLight.elevationDeg}°</span>
            </div>
            <input
              type="range"
              min={-15}
              max={85}
              step={2}
              value={sceneLight.elevationDeg}
              onChange={(e) => updateLight('elevationDeg', Number(e.target.value))}
              className="accent-amber-500 h-1.5 cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Intensidade da Lâmpada</span>
              <span className="font-mono text-slate-400 tabular-nums">
                {Math.round(sceneLight.intensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.35}
              max={2.2}
              step={0.05}
              value={sceneLight.intensity}
              onChange={(e) => updateLight('intensity', Number(e.target.value))}
              className="accent-amber-500 h-1.5 cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Luz Ambiente (Preenchimento)</span>
              <span className="font-mono text-slate-400 tabular-nums">
                {Math.round(sceneLight.ambientIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.14}
              max={0.8}
              step={0.02}
              value={sceneLight.ambientIntensity}
              onChange={(e) => updateLight('ambientIntensity', Number(e.target.value))}
              className="accent-amber-500 h-1.5 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#12161D] border border-slate-800 text-[11px] text-slate-300">
            <span>Cor da Lâmpada</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-slate-400">{sceneLight.color}</span>
              <input
                type="color"
                value={sceneLight.color}
                onChange={(e) => updateLight('color', e.target.value)}
                className="w-7 h-5 rounded bg-transparent border-0 cursor-pointer"
              />
            </div>
          </label>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-slate-400">Estilo de Renderização 2D / 3D</label>
        <div className="flex flex-col gap-1.5">
          {shaders.map((shader) => {
            const active = shader.id === activeShaderId;
            return (
              <button
                key={shader.id}
                type="button"
                onClick={() => onSelectShader(shader.id)}
                className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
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
          <span>Parâmetros do Shader</span>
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
            max={0.025}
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
            <span className="text-slate-400">Rim Light (Silhueta)</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {Math.round(uniforms.rimIntensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.2}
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
