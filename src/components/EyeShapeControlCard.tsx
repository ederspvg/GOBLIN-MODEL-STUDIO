import { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, Focus, RotateCcw } from 'lucide-react';
import type { EyeShapePresetId, MorphologyParams } from '../types/character';
import {
  DEFAULT_EYE_SHAPE_VALUES,
  EYE_SHAPE_PRESETS,
  type EyeShapeParams,
} from '../utils/eyeShapePresets';

export interface EyeShapePatch extends EyeShapeParams {
  eye_size?: number;
  eye_spacing?: number;
  eye_tilt?: number;
}

interface EyeShapeControlCardProps {
  params: MorphologyParams;
  onChangeEyeShape: (patch: EyeShapePatch) => void;
  onFocusFace?: () => void;
  defaultSlidersOpen?: boolean;
}

const FINE_SLIDERS: Array<{
  key: keyof Omit<EyeShapeParams, 'eye_shape_preset'>;
  label: string;
  min: number;
  max: number;
  leftHint: string;
  rightHint: string;
  targetTag: string;
}> = [
  {
    key: 'eye_opening',
    label: 'Abertura dos Olhos',
    min: -1,
    max: 1,
    leftHint: 'Cerrado',
    rightHint: 'Aberto',
    targetTag: 'eye-height1',
  },
  {
    key: 'eye_upper_lid',
    label: 'Arco Pálpebra Superior',
    min: -1,
    max: 1,
    leftHint: 'Reta/Pesada',
    rightHint: 'Arqueada',
    targetTag: 'eye-height2',
  },
  {
    key: 'eye_lower_lid',
    label: 'Curva Pálpebra Inferior',
    min: -1,
    max: 1,
    leftHint: 'Arredondada',
    rightHint: 'Reta/Tensa',
    targetTag: 'eye-height3',
  },
  {
    key: 'eye_outer_corner',
    label: 'Canto Externo',
    min: -1,
    max: 1,
    leftHint: 'Caído',
    rightHint: 'Puxado',
    targetTag: 'eye-corner1',
  },
  {
    key: 'eye_inner_corner',
    label: 'Canto Interno',
    min: -1,
    max: 1,
    leftHint: 'Agudo',
    rightHint: 'Elevado',
    targetTag: 'eye-corner2',
  },
  {
    key: 'eye_epicanthus',
    label: 'Prega Epicântica (Oriental)',
    min: -1,
    max: 1,
    leftHint: 'Aberta',
    rightHint: 'Epicântica',
    targetTag: 'eye-epicanthus',
  },
  {
    key: 'eye_fold_height',
    label: 'Altura da Prega Palpebral',
    min: -1,
    max: 1,
    leftHint: 'Encapuzada',
    rightHint: 'Alta',
    targetTag: 'eye-eyefold',
  },
  {
    key: 'eye_fold_shape',
    label: 'Volume da Prega',
    min: -1,
    max: 1,
    leftHint: 'Côncava',
    rightHint: 'Convexa',
    targetTag: 'eyefold-shape',
  },
  {
    key: 'eye_depth',
    label: 'Profundidade / Encovamento',
    min: -1,
    max: 1,
    leftHint: 'Fundo Noir',
    rightHint: 'Saltado',
    targetTag: 'eye-push1',
  },
  {
    key: 'eye_bags',
    label: 'Bolsas / Olheiras',
    min: 0,
    max: 1,
    leftHint: 'Liso',
    rightHint: 'Marcado',
    targetTag: 'eye-bag',
  },
  {
    key: 'eye_vertical_pos',
    label: 'Altura Vertical na Órbita',
    min: -1,
    max: 1,
    leftHint: 'Mais Baixo',
    rightHint: 'Mais Alto',
    targetTag: 'eye-trans-y',
  },
];

export function EyeShapeControlCard({
  params,
  onChangeEyeShape,
  onFocusFace,
  defaultSlidersOpen = false,
}: EyeShapeControlCardProps) {
  const [slidersOpen, setSlidersOpen] = useState(defaultSlidersOpen);
  const activePreset: EyeShapePresetId = params.eye_shape_preset || 'default';

  const applyPreset = (presetId: Exclude<EyeShapePresetId, 'custom'>) => {
    const found = EYE_SHAPE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    onChangeEyeShape({
      eye_shape_preset: found.id,
      ...found.values,
    });
    onFocusFace?.();
  };

  const resetShape = () => {
    onChangeEyeShape({
      eye_shape_preset: 'default',
      ...DEFAULT_EYE_SHAPE_VALUES,
    });
  };

  return (
    <div className="rounded-lg bg-[#0E1117] border border-amber-500/30 p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>Formato dos Olhos (MakeHuman CC0)</span>
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={resetShape}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 cursor-pointer"
            title="Restaurar formato padrão MakeHuman"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          {onFocusFace && (
            <button
              type="button"
              onClick={onFocusFace}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 cursor-pointer"
              title="Aproximar câmera no rosto para ver o formato dos olhos"
            >
              <Focus className="w-3 h-3" />
              <span>Rosto</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-400 leading-snug">
        Targets reais <code>eyes/*.target</code> do MakeHuman/MPFB2 (pálpebras, cantos, prega epicântica, encovamento e olheiras), exportados no <code>.glb</code>, <code>.md</code> e <code>.zip</code>.
      </p>

      {/* 8 One-Click MakeHuman Eye Shape Presets */}
      <div className="grid grid-cols-2 gap-1.5">
        {EYE_SHAPE_PRESETS.map((preset) => {
          const isSelected = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className={`px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#12161D] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-[11px] font-semibold truncate">{preset.label}</div>
              <div className="text-[9px] text-slate-400 truncate">{preset.shortHint}</div>
            </button>
          );
        })}
      </div>

      {/* Collapsible Fine-Tuning Sliders for all 11 MakeHuman CC0 Eye Shape Targets */}
      <button
        type="button"
        onClick={() => setSlidersOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2 py-1.5 rounded-md bg-[#12161D] border border-slate-800 hover:border-slate-700 text-[11px] text-slate-300 cursor-pointer"
      >
        <span>
          Ajuste Fino MakeHuman ({FINE_SLIDERS.length} targets)
          {activePreset === 'custom' ? ' · Personalizado' : ''}
        </span>
        {slidersOpen ? (
          <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>

      {slidersOpen && (
        <div className="flex flex-col gap-2.5 p-2 rounded-md bg-[#12161D] border border-slate-800">
          {FINE_SLIDERS.map((s) => {
            const val = Number(params[s.key] ?? 0);
            return (
              <label key={s.key} className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-200">{s.label}</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={0.02}
                  value={val}
                  onChange={(e) =>
                    onChangeEyeShape({
                      eye_shape_preset: 'custom',
                      [s.key]: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500 h-1.5 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[9px] text-slate-500">
                  <span>{s.leftHint}</span>
                  <span className="font-mono text-slate-600">{s.targetTag}</span>
                  <span>{s.rightHint}</span>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
