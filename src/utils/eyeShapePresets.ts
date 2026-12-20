import type { EyeShapePresetId, MorphologyParams } from '../types/character.ts';

export interface EyeShapeParams {
  eye_shape_preset?: EyeShapePresetId;
  eye_opening?: number;      // -1..+1 -> eyes/l-eye-height1-decr | incr
  eye_upper_lid?: number;    // -1..+1 -> eyes/l-eye-height2-decr | incr
  eye_lower_lid?: number;    // -1..+1 -> eyes/l-eye-height3-decr | incr
  eye_outer_corner?: number; // -1..+1 -> eyes/l-eye-corner1-down | up
  eye_inner_corner?: number; // -1..+1 -> eyes/l-eye-corner2-down | up
  eye_epicanthus?: number;   // -1..+1 -> eyes/l-eye-epicanthus-out | in
  eye_fold_height?: number;  // -1..+1 -> eyes/l-eye-eyefold-down | up
  eye_fold_shape?: number;   // -1..+1 -> eyes/l-eye-eyefold-concave | convex
  eye_depth?: number;        // -1..+1 -> eyes/l-eye-push1-in | out
  eye_bags?: number;         //  0..+1 -> eyes/l-eye-bag-incr + eye-bag-out
  eye_vertical_pos?: number; // -1..+1 -> eyes/l-eye-trans-down | up
}

export interface EyeShapePreset {
  id: Exclude<EyeShapePresetId, 'custom'>;
  label: string;
  shortHint: string;
  description: string;
  values: Required<Omit<EyeShapeParams, 'eye_shape_preset'>> & {
    eye_size?: number;
    eye_tilt?: number;
  };
}

export const DEFAULT_EYE_SHAPE_VALUES: Required<Omit<EyeShapeParams, 'eye_shape_preset'>> = {
  eye_opening: 0,
  eye_upper_lid: 0,
  eye_lower_lid: 0,
  eye_outer_corner: 0,
  eye_inner_corner: 0,
  eye_epicanthus: 0,
  eye_fold_height: 0,
  eye_fold_shape: 0,
  eye_depth: 0,
  eye_bags: 0,
  eye_vertical_pos: 0,
};

export const EYE_SHAPE_PRESETS: EyeShapePreset[] = [
  {
    id: 'default',
    label: 'Padrão MakeHuman',
    shortHint: 'Anatomia neutra hm08/hm09',
    description: 'Formato equilibrado padrão do MakeHuman sem distorção extra.',
    values: {
      ...DEFAULT_EYE_SHAPE_VALUES,
    },
  },
  {
    id: 'noir_narrow',
    label: 'Noir Cerrado',
    shortHint: 'Estreito · encovado · duro',
    description: 'Olhar estreito e encovado com pálpebra encapuzada e olheira discreta (estilo detetive noir).',
    values: {
      eye_opening: -0.62,
      eye_upper_lid: -0.45,
      eye_lower_lid: 0.22,
      eye_outer_corner: 0.15,
      eye_inner_corner: -0.25,
      eye_epicanthus: 0.0,
      eye_fold_height: -0.58,
      eye_fold_shape: 0.35,
      eye_depth: -0.65,
      eye_bags: 0.42,
      eye_vertical_pos: 0.0,
    },
  },
  {
    id: 'almond_feline',
    label: 'Amendoado / Felino',
    shortHint: 'Canto puxado · elegante',
    description: 'Olhos amendoados com canto externo elevado e pálpebra superior bem desenhada.',
    values: {
      eye_opening: -0.22,
      eye_upper_lid: 0.32,
      eye_lower_lid: 0.18,
      eye_outer_corner: 0.78,
      eye_inner_corner: -0.22,
      eye_epicanthus: 0.12,
      eye_fold_height: 0.2,
      eye_fold_shape: -0.15,
      eye_depth: -0.18,
      eye_bags: 0.0,
      eye_vertical_pos: 0.05,
    },
  },
  {
    id: 'asian_epicanthic',
    label: 'Oriental / Epicântico',
    shortHint: 'Prega epicântica · puxado',
    description: 'Usa o target autêntico MakeHuman epicanthus-in com pálpebra suave e canto externo levemente elevado.',
    values: {
      eye_opening: -0.46,
      eye_upper_lid: -0.32,
      eye_lower_lid: 0.12,
      eye_outer_corner: 0.48,
      eye_inner_corner: -0.18,
      eye_epicanthus: 0.92,
      eye_fold_height: -0.62,
      eye_fold_shape: 0.45,
      eye_depth: 0.25,
      eye_bags: 0.05,
      eye_vertical_pos: 0.04,
    },
  },
  {
    id: 'round_expressive',
    label: 'Arredondado / Aberto',
    shortHint: 'Abertura alta · expressivo',
    description: 'Olhos mais altos e arredondados, com pálpebra aberta e olhar jovem/expressivo.',
    values: {
      eye_opening: 0.72,
      eye_upper_lid: 0.62,
      eye_lower_lid: -0.45,
      eye_outer_corner: 0.05,
      eye_inner_corner: 0.12,
      eye_epicanthus: -0.25,
      eye_fold_height: 0.48,
      eye_fold_shape: -0.25,
      eye_depth: 0.18,
      eye_bags: 0.0,
      eye_vertical_pos: 0.0,
    },
  },
  {
    id: 'tired_droopy',
    label: 'Cansado / Olheiras',
    shortHint: 'Canto caído · bolsas noir',
    description: 'Canto externo caído, pálpebra pesada e bolsas marcadas (personagem exausto / veterano).',
    values: {
      eye_opening: -0.35,
      eye_upper_lid: -0.48,
      eye_lower_lid: -0.28,
      eye_outer_corner: -0.78,
      eye_inner_corner: 0.15,
      eye_epicanthus: 0.0,
      eye_fold_height: -0.52,
      eye_fold_shape: 0.3,
      eye_depth: -0.55,
      eye_bags: 0.88,
      eye_vertical_pos: -0.12,
    },
  },
  {
    id: 'intense_hooded',
    label: 'Encapuzado / Predador',
    shortHint: 'Pálpebra pesada · profundo',
    description: 'Pálpebra superior pesada sobre o globo ocular, canto interno agudo e órbita funda.',
    values: {
      eye_opening: -0.78,
      eye_upper_lid: -0.68,
      eye_lower_lid: 0.38,
      eye_outer_corner: 0.42,
      eye_inner_corner: -0.55,
      eye_epicanthus: 0.2,
      eye_fold_height: -0.88,
      eye_fold_shape: 0.72,
      eye_depth: -0.85,
      eye_bags: 0.35,
      eye_vertical_pos: 0.06,
    },
  },
  {
    id: 'anime_wide',
    label: 'Estilizado / Amplo',
    shortHint: 'Vertical largo · estilizado',
    description: 'Abertura vertical ampla e pálpebra arqueada para estética graphic novel / anime.',
    values: {
      eye_opening: 0.92,
      eye_upper_lid: 0.85,
      eye_lower_lid: -0.55,
      eye_outer_corner: 0.25,
      eye_inner_corner: 0.05,
      eye_epicanthus: -0.3,
      eye_fold_height: 0.65,
      eye_fold_shape: -0.35,
      eye_depth: 0.1,
      eye_bags: 0.0,
      eye_vertical_pos: -0.08,
    },
  },
];

export const VALID_EYE_SHAPE_PRESETS = new Set<EyeShapePresetId>([
  'default',
  'noir_narrow',
  'almond_feline',
  'asian_epicanthic',
  'round_expressive',
  'tired_droopy',
  'intense_hooded',
  'anime_wide',
  'custom',
]);

export function findEyeShapePreset(id?: string): EyeShapePreset {
  return EYE_SHAPE_PRESETS.find((p) => p.id === id) || EYE_SHAPE_PRESETS[0];
}

export interface MpfbEyeTargetEntry {
  studioKey: keyof MorphologyParams;
  labelPt: string;
  targetPair: [string, string];
  weight: number;
}

/**
 * Produces the exact MakeHuman / MPFB2 `eyes/*.target` file weights currently active on `mp`,
 * ready for Markdown blueprint export, ZIP `data/mpfb2_eye_shape_targets.json`, and Blender/MPFB2 replication.
 */
export function buildActiveMpfbEyeTargets(mp: MorphologyParams): MpfbEyeTargetEntry[] {
  const entries: MpfbEyeTargetEntry[] = [];
  const pushBi = (
    studioKey: keyof MorphologyParams,
    labelPt: string,
    val: number,
    posBase: string,
    negBase: string
  ) => {
    if (!Number.isFinite(val) || Math.abs(val) < 0.01) return;
    const base = val > 0 ? posBase : negBase;
    entries.push({
      studioKey,
      labelPt,
      targetPair: [`eyes/l-${base}.target`, `eyes/r-${base}.target`],
      weight: Number(Math.abs(val).toFixed(3)),
    });
  };

  pushBi('eye_opening', 'Abertura dos Olhos', mp.eye_opening ?? 0, 'eye-height1-incr', 'eye-height1-decr');
  pushBi('eye_upper_lid', 'Arco Pálpebra Superior', mp.eye_upper_lid ?? 0, 'eye-height2-incr', 'eye-height2-decr');
  pushBi('eye_lower_lid', 'Curva Pálpebra Inferior', mp.eye_lower_lid ?? 0, 'eye-height3-incr', 'eye-height3-decr');
  pushBi('eye_outer_corner', 'Canto Externo', mp.eye_outer_corner ?? 0, 'eye-corner1-up', 'eye-corner1-down');
  pushBi('eye_inner_corner', 'Canto Interno', mp.eye_inner_corner ?? 0, 'eye-corner2-up', 'eye-corner2-down');
  pushBi('eye_epicanthus', 'Prega Epicântica', mp.eye_epicanthus ?? 0, 'eye-epicanthus-in', 'eye-epicanthus-out');
  pushBi('eye_fold_height', 'Altura da Prega Palpebral', mp.eye_fold_height ?? 0, 'eye-eyefold-up', 'eye-eyefold-down');
  pushBi('eye_fold_shape', 'Volume da Prega (Côncava/Convexa)', mp.eye_fold_shape ?? 0, 'eye-eyefold-convex', 'eye-eyefold-concave');
  pushBi('eye_depth', 'Profundidade / Encovamento', mp.eye_depth ?? 0, 'eye-push1-out', 'eye-push1-in');
  pushBi('eye_vertical_pos', 'Posição Vertical dos Olhos', mp.eye_vertical_pos ?? 0, 'eye-trans-up', 'eye-trans-down');

  const bags = mp.eye_bags ?? 0;
  if (bags >= 0.01) {
    entries.push({
      studioKey: 'eye_bags',
      labelPt: 'Bolsas / Olheiras',
      targetPair: ['eyes/l-eye-bag-incr.target', 'eyes/r-eye-bag-incr.target'],
      weight: Number(bags.toFixed(3)),
    });
    entries.push({
      studioKey: 'eye_bags',
      labelPt: 'Projeção de Olheiras',
      targetPair: ['eyes/l-eye-bag-out.target', 'eyes/r-eye-bag-out.target'],
      weight: Number((bags * 0.65).toFixed(3)),
    });
  }

  const spacingDelta = (mp.eye_spacing - 1.0) * 3.0;
  if (Math.abs(spacingDelta) >= 0.02) {
    const base = spacingDelta > 0 ? 'eye-trans-out' : 'eye-trans-in';
    entries.push({
      studioKey: 'eye_spacing',
      labelPt: 'Espaçamento dos Olhos',
      targetPair: [`eyes/l-${base}.target`, `eyes/r-${base}.target`],
      weight: Number(Math.min(1.2, Math.abs(spacingDelta)).toFixed(3)),
    });
  }

  return entries;
}
