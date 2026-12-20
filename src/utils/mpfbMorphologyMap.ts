import type { CharacterGender, MorphologyParams } from '../types/character.ts';

export type MpfbMappingStatus = 'mpfb_macro' | 'mpfb_target' | 'studio_only';

export interface MpfbMorphologyMappingRow {
  studioKey: keyof MorphologyParams;
  labelPt: string;
  studioValue: string | number;
  status: MpfbMappingStatus;
  mpfbParameter: string;
  mpfbValue: string;
  notes: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
}

function fmt(v: number, digits = 3): string {
  return Number.isFinite(v) ? v.toFixed(digits) : '0.000';
}

function normalizeAroundOne(v: number, min: number, max: number): number {
  if (v >= 1.0) {
    return Math.min(1, (v - 1.0) / Math.max(0.01, max - 1.0));
  }
  return Math.max(-1, (v - 1.0) / Math.max(0.01, 1.0 - min));
}

/**
 * Maps every Goblin Model Studio `MorphologyParams` key to its real MPFB2 (MakeHuman Plugin For Blender 2)
 * macro slider or facial/body target, explicitly distinguishing real motor parameters from
 * Studio-only / decorative preview keys so exported blueprints never pretend decorative keys are replicable.
 */
export function buildMpfbMorphologyMapping(mp: MorphologyParams): MpfbMorphologyMappingRow[] {
  const gender: CharacterGender =
    mp.gender === 'female' || mp.gender === 'male'
      ? mp.gender
      : mp.bust_volume >= 0.35
        ? 'female'
        : 'male';

  // MPFB2 macro scale: gender 0.0 = female, 1.0 = male
  const mpfbGender = gender === 'male' ? 1.0 : 0.0;
  // MPFB2 height macro: 0.0 (~1.45m) .. 0.5 (~1.72m) .. 1.0 (~2.02m)
  const mpfbHeight = clamp01((mp.height_m - 1.45) / (2.02 - 1.45));
  const mpfbMuscle = clamp01(mp.muscle_definition);
  const mpfbWeight = clamp01(0.2 + mp.body_fat * 0.75);
  const mpfbProportions = clamp01(0.5 + (mp.leg_length - 1.0) * 1.1);
  const mpfbBreast = gender === 'female' ? clamp01(mp.bust_volume) : 0.0;

  return [
    // --- Real MPFB2 Macro Sliders ---
    {
      studioKey: 'gender',
      labelPt: 'Gênero Anatômico',
      studioValue: gender,
      status: 'mpfb_macro',
      mpfbParameter: 'macrodetails/Gender (0=female, 1=male)',
      mpfbValue: fmt(mpfbGender, 2),
      notes: 'Slider macro principal do MPFB2 (hm09)',
    },
    {
      studioKey: 'height_m',
      labelPt: 'Altura Total (m)',
      studioValue: Number(mp.height_m.toFixed(2)),
      status: 'mpfb_macro',
      mpfbParameter: 'macrodetails-height/Height',
      mpfbValue: `${fmt(mpfbHeight, 3)} (${Math.round(mp.height_m * 100)} cm)`,
      notes: 'Mapeamento linear 1.45m..2.02m -> 0.0..1.0 no MPFB2',
    },
    {
      studioKey: 'muscle_definition',
      labelPt: 'Musculatura / Definição',
      studioValue: Number(mp.muscle_definition.toFixed(2)),
      status: 'mpfb_macro',
      mpfbParameter: 'macrodetails-universal/Muscle',
      mpfbValue: fmt(mpfbMuscle, 3),
      notes: 'Correspondência direta 1:1 com slider Muscle do MPFB2',
    },
    {
      studioKey: 'body_fat',
      labelPt: 'Peso / Gordura Corporal',
      studioValue: Number(mp.body_fat.toFixed(2)),
      status: 'mpfb_macro',
      mpfbParameter: 'macrodetails-universal/Weight',
      mpfbValue: fmt(mpfbWeight, 3),
      notes: '0.50 = peso neutro MPFB2; ajustado com base em body_fat',
    },
    {
      studioKey: 'bust_volume',
      labelPt: 'Peito / Busto',
      studioValue: Number(mp.bust_volume.toFixed(2)),
      status: 'mpfb_macro',
      mpfbParameter: 'breast/BreastSize (somente feminino)',
      mpfbValue: fmt(mpfbBreast, 3),
      notes: 'Aplicado quando gender=female; mantido em 0.0 para male',
    },
    {
      studioKey: 'leg_length',
      labelPt: 'Comprimento das Pernas',
      studioValue: Number(mp.leg_length.toFixed(2)),
      status: 'mpfb_macro',
      mpfbParameter: 'macrodetails-proportions/BodyProportions + legs/legs-scale-vert',
      mpfbValue: `${fmt(mpfbProportions, 3)} (delta ${fmt(normalizeAroundOne(mp.leg_length, 0.78, 1.28), 2)})`,
      notes: 'Controla proporção torso/pernas no MPFB2',
    },

    // --- Real MPFB2 Body Targets ---
    {
      studioKey: 'shoulder_width',
      labelPt: 'Largura dos Ombros',
      studioValue: Number(mp.shoulder_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'shoulders/shoulders-dist-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.shoulder_width, 0.72, 1.42), 3),
      notes: 'Negativo aplica decr, positivo aplica incr',
    },
    {
      studioKey: 'chest_volume',
      labelPt: 'Volume do Tórax',
      studioValue: Number(mp.chest_volume.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'torso/torso-scale-horiz + torso/torso-scale-depth',
      mpfbValue: fmt(normalizeAroundOne(mp.chest_volume, 0.70, 1.45), 3),
      notes: 'Expande/contrai caixa torácica',
    },
    {
      studioKey: 'waist_width',
      labelPt: 'Largura da Cintura',
      studioValue: Number(mp.waist_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'stomach/stomach-waist-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.waist_width, 0.65, 1.45), 3),
      notes: 'Afina ou alarga a linha da cintura',
    },
    {
      studioKey: 'hip_width',
      labelPt: 'Largura do Quadril',
      studioValue: Number(mp.hip_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'hip/hip-scale-horiz-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.hip_width, 0.72, 1.42), 3),
      notes: 'Ajuste horizontal da bacia',
    },
    {
      studioKey: 'glute_volume',
      labelPt: 'Volume dos Glúteos',
      studioValue: Number(mp.glute_volume.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'buttocks/buttocks-volume-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.glute_volume, 0.65, 1.45), 3),
      notes: 'Projeção posterior dos glúteos',
    },
    {
      studioKey: 'arm_length',
      labelPt: 'Comprimento dos Braços',
      studioValue: Number(mp.arm_length.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'armslegs/upperarm-length + lowerarm-length',
      mpfbValue: fmt(normalizeAroundOne(mp.arm_length, 0.80, 1.25), 3),
      notes: 'Dividir igualmente entre upperarm e lowerarm',
    },
    {
      studioKey: 'arm_thickness',
      labelPt: 'Espessura dos Braços',
      studioValue: Number(mp.arm_thickness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'armslegs/upperarm-scale-depth + lowerarm-scale-depth',
      mpfbValue: fmt(normalizeAroundOne(mp.arm_thickness, 0.70, 1.45), 3),
      notes: 'Volume muscular/gordura dos braços',
    },
    {
      studioKey: 'leg_thickness',
      labelPt: 'Espessura das Pernas',
      studioValue: Number(mp.leg_thickness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'armslegs/upperleg-scale-depth + lowerleg-scale-depth',
      mpfbValue: fmt(normalizeAroundOne(mp.leg_thickness, 0.70, 1.45), 3),
      notes: 'Volume de coxas e panturrilhas',
    },
    {
      studioKey: 'hand_scale',
      labelPt: 'Tamanho das Mãos',
      studioValue: Number(mp.hand_scale.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'armslegs/l-hand-scale + r-hand-scale',
      mpfbValue: fmt(normalizeAroundOne(mp.hand_scale, 0.75, 1.55), 3),
      notes: 'Aplicar simetricamente em esquerda e direita',
    },
    {
      studioKey: 'foot_scale',
      labelPt: 'Tamanho dos Pés',
      studioValue: Number(mp.foot_scale.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'armslegs/l-foot-scale + r-foot-scale',
      mpfbValue: fmt(normalizeAroundOne(mp.foot_scale, 0.75, 1.50), 3),
      notes: 'Aplicar simetricamente em esquerda e direita',
    },
    {
      studioKey: 'neck_length',
      labelPt: 'Comprimento do Pescoço',
      studioValue: Number(mp.neck_length.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'neck/neck-scale-vert-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.neck_length, 0.72, 1.35), 3),
      notes: 'Altura cervical',
    },
    {
      studioKey: 'neck_thickness',
      labelPt: 'Espessura do Pescoço',
      studioValue: Number(mp.neck_thickness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'neck/neck-scale-horiz + neck-scale-depth',
      mpfbValue: fmt(normalizeAroundOne(mp.neck_thickness, 0.72, 1.40), 3),
      notes: 'Diâmetro do pescoço',
    },

    // --- Real MPFB2 Head & Face Targets ---
    {
      studioKey: 'head_scale',
      labelPt: 'Escala da Cabeça',
      studioValue: Number(mp.head_scale.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'head/head-scale-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.head_scale, 0.78, 1.42), 3),
      notes: 'Escala global do crânio',
    },
    {
      studioKey: 'face_width',
      labelPt: 'Largura do Rosto',
      studioValue: Number(mp.face_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'head/head-scale-horiz-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.face_width, 0.75, 1.35), 3),
      notes: 'Largura facial total',
    },
    {
      studioKey: 'jaw_width',
      labelPt: 'Largura do Maxilar',
      studioValue: Number(mp.jaw_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'chin/chin-jaw-width-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.jaw_width, 0.65, 1.45), 3),
      notes: 'Largura da mandíbula inferior',
    },
    {
      studioKey: 'jaw_sharpness',
      labelPt: 'Angulosidade do Maxilar',
      studioValue: Number(mp.jaw_sharpness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'head/head-angular-in|out',
      mpfbValue: fmt((mp.jaw_sharpness - 0.5) * 2, 3),
      notes: '0.5 = neutro; >0.5 rosto mais angular/quadrado',
    },
    {
      studioKey: 'chin_length',
      labelPt: 'Comprimento do Queixo',
      studioValue: Number(mp.chin_length.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'chin/chin-height-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.chin_length, 0.65, 1.45), 3),
      notes: 'Altura vertical do queixo',
    },
    {
      studioKey: 'cheekbone_prominence',
      labelPt: 'Maçã do Rosto',
      studioValue: Number(mp.cheekbone_prominence.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'cheek/l-cheek-bones-decr|incr + r-cheek-bones',
      mpfbValue: fmt((mp.cheekbone_prominence - 0.45) * 1.8, 3),
      notes: 'Proeminência zigomática',
    },
    {
      studioKey: 'cheek_hollow',
      labelPt: 'Bochecha Funda (Noir)',
      studioValue: Number(mp.cheek_hollow.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'cheek/l-cheek-inner-decr + r-cheek-inner-decr',
      mpfbValue: fmt(-clamp01(mp.cheek_hollow), 3),
      notes: 'Escava a região sub-zigomática',
    },
    {
      studioKey: 'brow_ridge',
      labelPt: 'Arcada Superciliar',
      studioValue: Number(mp.brow_ridge.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'forehead/forehead-trans-forward',
      mpfbValue: fmt((mp.brow_ridge - 0.4) * 1.5, 3),
      notes: 'Projeção da testa/arcada',
    },
    {
      studioKey: 'eye_size',
      labelPt: 'Tamanho dos Olhos',
      studioValue: Number(mp.eye_size.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-scale + r-eye-scale',
      mpfbValue: fmt(normalizeAroundOne(mp.eye_size, 0.65, 1.55), 3),
      notes: 'Escala da órbita e globo ocular',
    },
    {
      studioKey: 'eye_spacing',
      labelPt: 'Espaçamento dos Olhos',
      studioValue: Number(mp.eye_spacing.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-trans-in|out + r-eye-trans-in|out',
      mpfbValue: fmt(normalizeAroundOne(mp.eye_spacing, 0.78, 1.28), 3),
      notes: 'Distância interpupilar',
    },
    {
      studioKey: 'eye_tilt',
      labelPt: 'Inclinação dos Olhos',
      studioValue: Number(mp.eye_tilt.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-corner1-up|down + r-eye-corner1-up|down',
      mpfbValue: fmt(mp.eye_tilt, 3),
      notes: 'Inclinação geral dos olhos',
    },
    {
      studioKey: 'eye_opening',
      labelPt: 'Abertura dos Olhos (MakeHuman)',
      studioValue: Number((mp.eye_opening ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-height1-decr|incr + r-eye-height1-decr|incr',
      mpfbValue: fmt(mp.eye_opening ?? 0, 3),
      notes: 'Negativo = olhos cerrados/estreitos; positivo = olhos abertos/arredondados',
    },
    {
      studioKey: 'eye_upper_lid',
      labelPt: 'Arco Pálpebra Superior',
      studioValue: Number((mp.eye_upper_lid ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-height2-decr|incr + r-eye-height2-decr|incr',
      mpfbValue: fmt(mp.eye_upper_lid ?? 0, 3),
      notes: 'Curvatura superior da pálpebra',
    },
    {
      studioKey: 'eye_lower_lid',
      labelPt: 'Curva Pálpebra Inferior',
      studioValue: Number((mp.eye_lower_lid ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-height3-decr|incr + r-eye-height3-decr|incr',
      mpfbValue: fmt(mp.eye_lower_lid ?? 0, 3),
      notes: 'Linha da pálpebra inferior',
    },
    {
      studioKey: 'eye_outer_corner',
      labelPt: 'Canto Externo dos Olhos',
      studioValue: Number((mp.eye_outer_corner ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-corner1-down|up + r-eye-corner1-down|up',
      mpfbValue: fmt(mp.eye_outer_corner ?? 0, 3),
      notes: 'Negativo = canto caído; positivo = olho puxado/felino',
    },
    {
      studioKey: 'eye_inner_corner',
      labelPt: 'Canto Interno dos Olhos',
      studioValue: Number((mp.eye_inner_corner ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-corner2-down|up + r-eye-corner2-down|up',
      mpfbValue: fmt(mp.eye_inner_corner ?? 0, 3),
      notes: 'Inclinação do canto nasal/lacrimal',
    },
    {
      studioKey: 'eye_epicanthus',
      labelPt: 'Prega Epicântica (Oriental)',
      studioValue: Number((mp.eye_epicanthus ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-epicanthus-out|in + r-eye-epicanthus-out|in',
      mpfbValue: fmt(mp.eye_epicanthus ?? 0, 3),
      notes: 'Positivo aplica prega epicântica autêntica MakeHuman',
    },
    {
      studioKey: 'eye_fold_height',
      labelPt: 'Altura da Prega Palpebral',
      studioValue: Number((mp.eye_fold_height ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-eyefold-down|up + r-eye-eyefold-down|up',
      mpfbValue: fmt(mp.eye_fold_height ?? 0, 3),
      notes: 'Negativo = pálpebra encapuzada (hooded noir); positivo = prega alta',
    },
    {
      studioKey: 'eye_fold_shape',
      labelPt: 'Volume da Prega Palpebral',
      studioValue: Number((mp.eye_fold_shape ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-eyefold-concave|convex + r-eye-eyefold-concave|convex',
      mpfbValue: fmt(mp.eye_fold_shape ?? 0, 3),
      notes: 'Negativo = côncava; positivo = convexa/pesada',
    },
    {
      studioKey: 'eye_depth',
      labelPt: 'Profundidade / Encovamento',
      studioValue: Number((mp.eye_depth ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-push1-in|out + r-eye-push1-in|out',
      mpfbValue: fmt(mp.eye_depth ?? 0, 3),
      notes: 'Negativo = olhos fundos/encovados; positivo = saltados',
    },
    {
      studioKey: 'eye_bags',
      labelPt: 'Bolsas / Olheiras',
      studioValue: Number((mp.eye_bags ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-bag-incr + eye-bag-out (L/R)',
      mpfbValue: fmt(mp.eye_bags ?? 0, 3),
      notes: 'Marcação sub-ocular e olheiras noir',
    },
    {
      studioKey: 'eye_vertical_pos',
      labelPt: 'Altura Vertical dos Olhos',
      studioValue: Number((mp.eye_vertical_pos ?? 0).toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'eyes/l-eye-trans-down|up + r-eye-trans-down|up',
      mpfbValue: fmt(mp.eye_vertical_pos ?? 0, 3),
      notes: 'Deslocamento vertical da órbita ocular',
    },
    {
      studioKey: 'nose_length',
      labelPt: 'Comprimento do Nariz',
      studioValue: Number(mp.nose_length.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'nose/nose-scale-vert-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.nose_length, 0.65, 1.48), 3),
      notes: 'Altura vertical do nariz',
    },
    {
      studioKey: 'nose_width',
      labelPt: 'Largura do Nariz',
      studioValue: Number(mp.nose_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'nose/nose-scale-horiz-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.nose_width, 0.65, 1.48), 3),
      notes: 'Largura das narinas',
    },
    {
      studioKey: 'nose_bridge',
      labelPt: 'Ponte Nasal',
      studioValue: Number(mp.nose_bridge.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'nose/nose-hump-decr|incr',
      mpfbValue: fmt((mp.nose_bridge - 0.5) * 2, 3),
      notes: 'Curvatura/projeção do dorso nasal',
    },
    {
      studioKey: 'mouth_width',
      labelPt: 'Largura da Boca',
      studioValue: Number(mp.mouth_width.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'mouth/mouth-scale-horiz-decr|incr',
      mpfbValue: fmt(normalizeAroundOne(mp.mouth_width, 0.70, 1.35), 3),
      notes: 'Comprimento horizontal dos lábios',
    },
    {
      studioKey: 'lip_fullness',
      labelPt: 'Volume dos Lábios',
      studioValue: Number(mp.lip_fullness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'mouth/mouth-upperlip-volume + mouth-lowerlip-volume',
      mpfbValue: fmt(normalizeAroundOne(mp.lip_fullness, 0.25, 1.45), 3),
      notes: 'Espessura dos lábios superior e inferior',
    },
    {
      studioKey: 'ear_size',
      labelPt: 'Tamanho das Orelhas',
      studioValue: Number(mp.ear_size.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'ears/l-ear-scale + r-ear-scale',
      mpfbValue: fmt(normalizeAroundOne(mp.ear_size, 0.65, 1.55), 3),
      notes: 'Escala simétrica das orelhas',
    },
    {
      studioKey: 'ear_pointiness',
      labelPt: 'Orelha Pontuda',
      studioValue: Number(mp.ear_pointiness.toFixed(2)),
      status: 'mpfb_target',
      mpfbParameter: 'ears/l-ear-shape-pointed + r-ear-shape-pointed',
      mpfbValue: fmt(clamp01(mp.ear_pointiness), 3),
      notes: 'Deformação élfica/pontuda no topo da hélice',
    },

    // --- Studio-Only / Decorative Keys (NO direct MPFB2 target!) ---
    {
      studioKey: 'posture_slouch',
      labelPt: 'Postura / Curvatura',
      studioValue: Number(mp.posture_slouch.toFixed(2)),
      status: 'studio_only',
      mpfbParameter: '— (sem target MPFB2)',
      mpfbValue: 'N/A',
      notes: 'Decorativo no preview; no Blender/Godot replicar via pose de Spine/Chest no Rig',
    },
    {
      studioKey: 'noir_ink_crevice',
      labelPt: 'Nanquim / Cavidades Noir',
      studioValue: Number(mp.noir_ink_crevice.toFixed(2)),
      status: 'studio_only',
      mpfbParameter: '— (sem target MPFB2)',
      mpfbValue: 'N/A',
      notes: 'Somente preview/shader (bake de AO ou textura de pele no Blender)',
    },
    {
      studioKey: 'facial_hair',
      labelPt: 'Sombreamento de Barba (2D)',
      studioValue: Number(mp.facial_hair.toFixed(2)),
      status: 'studio_only',
      mpfbParameter: '— (usar asset .mhclo hm09 ou textura de pele)',
      mpfbValue: 'N/A',
      notes: 'Somente preview; não gera malha no MPFB2',
    },
    {
      studioKey: 'eyeliner_intensity',
      labelPt: 'Delineado Noir dos Olhos',
      studioValue: Number(mp.eyeliner_intensity.toFixed(2)),
      status: 'studio_only',
      mpfbParameter: '— (overlay de textura facial)',
      mpfbValue: 'N/A',
      notes: 'Somente preview; replicar na textura difusa facial ou pack de maquiagem',
    },
    {
      studioKey: 'facial_scar',
      labelPt: 'Cicatriz Facial (Garras)',
      studioValue: Number(mp.facial_scar.toFixed(2)),
      status: 'studio_only',
      mpfbParameter: '— (decal/textura de pele customizada)',
      mpfbValue: 'N/A',
      notes: 'Somente preview; pintar no albedo/normal da cabeça no Blender',
    },
    {
      studioKey: 'underwear_style',
      labelPt: 'Roupa Íntima Base (Preview)',
      studioValue: mp.underwear_style,
      status: 'studio_only',
      mpfbParameter: '— (somente preview do estúdio)',
      mpfbValue: 'N/A',
      notes: 'No MPFB2 usar peças reais .mhclo hm09',
    },
    {
      studioKey: 'hair_style',
      labelPt: 'Cabelo Procedural do Estúdio',
      studioValue: mp.hair_style,
      status: 'studio_only',
      mpfbParameter: '— (somente preview quando sem .mhclo de cabelo)',
      mpfbValue: 'N/A',
      notes: 'Para replicar no MPFB2, equipar asset .mhclo hm09 de cabelo na aba Roupas',
    },
  ];
}
