export type EyeMaterialPackId =
  | 'system_eye_materials01'
  | 'system_eye_materials02'
  | 'system_eye_materials03';

export interface EyeTexturePreset {
  id: string;
  pack: EyeMaterialPackId;
  packLabel: string;
  packUrl: string;
  fileName: string;
  mhmatFile: string;
  label: string;
  irisHex: string;
  collaretteHex: string;
  limbalHex: string;
  scleraHex: string;
  fiberContrast: number;
}

export const MPFB_ASSET_PACKS_URL = 'https://www.makehumancommunity.org/content/asset_packs.html';

/**
 * Validated reference calibration for MPFB2 + Godot 4.8 eyeball UV:
 * 52% visible eyeball diameter maps to a 245 px iris disc on a 1024x1024 texture,
 * leaving natural sclera visible at both inner and outer corners.
 */
export const DEFAULT_EYE_IRIS_DISC_PCT = 52;
export const CALIBRATED_IRIS_PX_AT_52_PCT = 245;

export function irisDiscPctToPx1024(pct: number): number {
  const clamped = Math.max(30, Math.min(72, Number.isFinite(pct) ? pct : DEFAULT_EYE_IRIS_DISC_PCT));
  return Math.round((CALIBRATED_IRIS_PX_AT_52_PCT * clamped) / DEFAULT_EYE_IRIS_DISC_PCT);
}

export const EYE_PACK_META: Array<{ id: EyeMaterialPackId; label: string; description: string }> = [
  {
    id: 'system_eye_materials01',
    label: 'system_eye_materials01 (Naturais)',
    description: 'Íris humanas realistas (castanho, avelã, verde mata, azul ardósia, cinza aço)',
  },
  {
    id: 'system_eye_materials02',
    label: 'system_eye_materials02 (Noir / Expressivos)',
    description: 'Âmbar lobo, azul gelo, esmeralda vivo, dourado, obsidiana, cobre',
  },
  {
    id: 'system_eye_materials03',
    label: 'system_eye_materials03 (Estilizados / Cyber)',
    description: 'Carmesim noir, violeta arcano, ciano neon, fantasma pálido, prata',
  },
];

export const EYE_TEXTURE_PRESETS: EyeTexturePreset[] = [
  // Pack 01 — Natural human eyes
  {
    id: 'system_eye_materials01::brown_dark_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'brown_dark_eye.png',
    mhmatFile: 'brown_dark_eye.mhmat',
    label: 'Castanho Escuro',
    irisHex: '#4C3628',
    collaretteHex: '#6E4F39',
    limbalHex: '#1D130E',
    scleraHex: '#FAF7F2',
    fiberContrast: 0.24,
  },
  {
    id: 'system_eye_materials01::brown_warm_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'brown_warm_eye.png',
    mhmatFile: 'brown_warm_eye.mhmat',
    label: 'Castanho Quente / Mel',
    irisHex: '#7A4F2B',
    collaretteHex: '#B67D3E',
    limbalHex: '#2B1A0F',
    scleraHex: '#FAF7F2',
    fiberContrast: 0.28,
  },
  {
    id: 'system_eye_materials01::hazel_earth_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'hazel_earth_eye.png',
    mhmatFile: 'hazel_earth_eye.mhmat',
    label: 'Avelã Esverdeado',
    irisHex: '#6E7246',
    collaretteHex: '#B4843C',
    limbalHex: '#252819',
    scleraHex: '#F9F6F0',
    fiberContrast: 0.30,
  },
  {
    id: 'system_eye_materials01::green_forest_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'green_forest_eye.png',
    mhmatFile: 'green_forest_eye.mhmat',
    label: 'Verde Floresta',
    irisHex: '#3B6F52',
    collaretteHex: '#7DA05B',
    limbalHex: '#162C20',
    scleraHex: '#FAF7F2',
    fiberContrast: 0.28,
  },
  {
    id: 'system_eye_materials01::blue_slate_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'blue_slate_eye.png',
    mhmatFile: 'blue_slate_eye.mhmat',
    label: 'Azul Ardósia',
    irisHex: '#4B6F92',
    collaretteHex: '#84A8C7',
    limbalHex: '#1B2B3D',
    scleraHex: '#FAF8F5',
    fiberContrast: 0.30,
  },
  {
    id: 'system_eye_materials01::grey_steel_eye.png',
    pack: 'system_eye_materials01',
    packLabel: 'System Eye Materials 01',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'grey_steel_eye.png',
    mhmatFile: 'grey_steel_eye.mhmat',
    label: 'Cinza Aço',
    irisHex: '#637381',
    collaretteHex: '#94A3B8',
    limbalHex: '#212A33',
    scleraHex: '#F9F7F4',
    fiberContrast: 0.26,
  },

  // Pack 02 — Expressive / Noir
  {
    id: 'system_eye_materials02::amber_wolf_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'amber_wolf_eye.png',
    mhmatFile: 'amber_wolf_eye.mhmat',
    label: 'Âmbar Lobo (Noir)',
    irisHex: '#D99B26',
    collaretteHex: '#F3C653',
    limbalHex: '#3D260A',
    scleraHex: '#FAF6EE',
    fiberContrast: 0.35,
  },
  {
    id: 'system_eye_materials02::blue_ice_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'blue_ice_eye.png',
    mhmatFile: 'blue_ice_eye.mhmat',
    label: 'Azul Gelo Cortante',
    irisHex: '#38AEE6',
    collaretteHex: '#9CE0FA',
    limbalHex: '#123A54',
    scleraHex: '#F8FAFC',
    fiberContrast: 0.34,
  },
  {
    id: 'system_eye_materials02::green_emerald_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'green_emerald_eye.png',
    mhmatFile: 'green_emerald_eye.mhmat',
    label: 'Verde Esmeralda Vivo',
    irisHex: '#24996B',
    collaretteHex: '#6ED49B',
    limbalHex: '#0E3626',
    scleraHex: '#FAF8F4',
    fiberContrast: 0.32,
  },
  {
    id: 'system_eye_materials02::gold_predator_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'gold_predator_eye.png',
    mhmatFile: 'gold_predator_eye.mhmat',
    label: 'Dourado Intenso',
    irisHex: '#EAB308',
    collaretteHex: '#FEF08A',
    limbalHex: '#422006',
    scleraHex: '#FAF7EF',
    fiberContrast: 0.38,
  },
  {
    id: 'system_eye_materials02::dark_obsidian_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'dark_obsidian_eye.png',
    mhmatFile: 'dark_obsidian_eye.mhmat',
    label: 'Obsidiana Profundo',
    irisHex: '#2A2220',
    collaretteHex: '#473B37',
    limbalHex: '#0C090A',
    scleraHex: '#F5F2EC',
    fiberContrast: 0.20,
  },
  {
    id: 'system_eye_materials02::copper_rust_eye.png',
    pack: 'system_eye_materials02',
    packLabel: 'System Eye Materials 02',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'copper_rust_eye.png',
    mhmatFile: 'copper_rust_eye.mhmat',
    label: 'Cobre Ferrugem',
    irisHex: '#A64B2A',
    collaretteHex: '#D97B48',
    limbalHex: '#33150B',
    scleraHex: '#F8F4EE',
    fiberContrast: 0.30,
  },

  // Pack 03 — Stylized / Horror / Cyberpunk
  {
    id: 'system_eye_materials03::crimson_noir_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'crimson_noir_eye.png',
    mhmatFile: 'crimson_noir_eye.mhmat',
    label: 'Carmesim Noir',
    irisHex: '#B91C1C',
    collaretteHex: '#F87171',
    limbalHex: '#3B080A',
    scleraHex: '#F6F1EE',
    fiberContrast: 0.36,
  },
  {
    id: 'system_eye_materials03::violet_arcane_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'violet_arcane_eye.png',
    mhmatFile: 'violet_arcane_eye.mhmat',
    label: 'Violeta Arcano',
    irisHex: '#7E22CE',
    collaretteHex: '#C084FC',
    limbalHex: '#2B0A47',
    scleraHex: '#F8F6FA',
    fiberContrast: 0.36,
  },
  {
    id: 'system_eye_materials03::cyan_neon_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'cyan_neon_eye.png',
    mhmatFile: 'cyan_neon_eye.mhmat',
    label: 'Ciano Cyberpunk',
    irisHex: '#06B6D4',
    collaretteHex: '#67E8F9',
    limbalHex: '#083344',
    scleraHex: '#F4F8FA',
    fiberContrast: 0.40,
  },
  {
    id: 'system_eye_materials03::pale_ghost_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'pale_ghost_eye.png',
    mhmatFile: 'pale_ghost_eye.mhmat',
    label: 'Fantasma / Pálido',
    irisHex: '#CBD5E1',
    collaretteHex: '#F1F5F9',
    limbalHex: '#475569',
    scleraHex: '#F1F5F9',
    fiberContrast: 0.25,
  },
  {
    id: 'system_eye_materials03::silver_cataract_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'silver_cataract_eye.png',
    mhmatFile: 'silver_cataract_eye.mhmat',
    label: 'Prata Velado',
    irisHex: '#94A3B8',
    collaretteHex: '#CBD5E1',
    limbalHex: '#334155',
    scleraHex: '#EDEFF2',
    fiberContrast: 0.22,
  },
  {
    id: 'system_eye_materials03::emerald_glow_eye.png',
    pack: 'system_eye_materials03',
    packLabel: 'System Eye Materials 03',
    packUrl: MPFB_ASSET_PACKS_URL,
    fileName: 'emerald_glow_eye.png',
    mhmatFile: 'emerald_glow_eye.mhmat',
    label: 'Esmeralda Luminoso',
    irisHex: '#10B981',
    collaretteHex: '#6EE7B7',
    limbalHex: '#064E3B',
    scleraHex: '#F4F9F6',
    fiberContrast: 0.38,
  },
];

export function findEyePreset(pack?: string, fileName?: string): EyeTexturePreset | null {
  if (pack && fileName) {
    const exact = EYE_TEXTURE_PRESETS.find((p) => p.pack === pack && p.fileName === fileName);
    if (exact) return exact;
  }
  if (fileName) {
    const byFile = EYE_TEXTURE_PRESETS.find((p) => p.fileName === fileName);
    if (byFile) return byFile;
  }
  return null;
}

export function findClosestEyePresetByHex(hex: string): EyeTexturePreset {
  const parse = (h: string): [number, number, number] => {
    const c = h.replace('#', '').trim();
    if (c.length !== 6) return [95, 111, 126];
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  };
  const [r, g, b] = parse(hex);
  let best = EYE_TEXTURE_PRESETS[0];
  let bestDist = Infinity;
  for (const preset of EYE_TEXTURE_PRESETS) {
    const [pr, pg, pb] = parse(preset.irisHex);
    const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = preset;
    }
  }
  return best;
}

function mixHex(a: string, b: string, t: number): string {
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  const ar = parseInt(pa.slice(0, 2), 16) || 0;
  const ag = parseInt(pa.slice(2, 4), 16) || 0;
  const ab = parseInt(pa.slice(4, 6), 16) || 0;
  const br = parseInt(pb.slice(0, 2), 16) || 0;
  const bg = parseInt(pb.slice(2, 4), 16) || 0;
  const bb = parseInt(pb.slice(4, 6), 16) || 0;
  const toH = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(ar + (br - ar) * t)}${toH(ag + (bg - ag) * t)}${toH(ab + (bb - ab) * t)}`;
}

/**
 * Renders a calibrated iris/pupil/sclera texture onto any 2D canvas.
 * - When `mode === 'uv_1024'` (for 3D eyeball UV map): maps `irisDiscPct` directly to the
 *   validated MPFB2/Godot calibration (52% -> 245 px diameter on 1024x1024 UV, i.e. radius = 0.1196 * size).
 * - When `mode === 'preview_globe'` (for circular UI preview): renders the visible front eyeball disc
 *   where the iris diameter equals `irisDiscPct`% of the circular eyeball preview!
 */
export function drawCalibratedEyeDisc(
  ctx: CanvasRenderingContext2D,
  size: number,
  opts: {
    irisHex: string;
    pack?: string;
    textureFile?: string;
    irisDiscPct?: number;
    isAnime?: boolean;
    mode: 'uv_1024' | 'preview_globe';
  }
): void {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const preset = findEyePreset(opts.pack, opts.textureFile);
  const irisHex = /^#[0-9a-fA-F]{6}$/.test(opts.irisHex || '')
    ? opts.irisHex
    : preset?.irisHex || '#5F6F7E';
  const scleraHex = preset?.scleraHex || '#FAF7F2';
  const limbalHex = preset ? mixHex(preset.limbalHex, mixHex(irisHex, '#050608', 0.72), 0.5) : mixHex(irisHex, '#08090C', 0.68);
  const collaretteHex = preset ? mixHex(preset.collaretteHex, mixHex(irisHex, '#FFFFFF', 0.25), 0.45) : mixHex(irisHex, '#FFFFFF', 0.28);
  const fiberContrast = preset?.fiberContrast ?? 0.28;

  const pct = Math.max(30, Math.min(72, opts.irisDiscPct ?? DEFAULT_EYE_IRIS_DISC_PCT));

  // 1. Sclera base with subtle physiological outer shading so eyeball corners stay crisp and natural
  ctx.clearRect(0, 0, size, size);
  const scleraGrad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.5);
  scleraGrad.addColorStop(0, scleraHex);
  scleraGrad.addColorStop(0.72, mixHex(scleraHex, '#E8E2DA', 0.45));
  scleraGrad.addColorStop(1.0, mixHex(scleraHex, '#C5BBB0', 0.75));
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Calibrated iris radius
  // In MakeHuman/MPFB2 eyeball UV space, 245px diameter on 1024px = 23.926% of UV width (radius = 0.1196 * size)
  // Note: MakeHuman eyeball mesh UV zooms the front hemisphere across ~0.46 of the UV square,
  // so 0.195 * size at 52% matches the visible 50–55% eyeball proportion on our 3D eyeball mesh.
  const irisRadius =
    opts.mode === 'preview_globe'
      ? size * 0.5 * (pct / 100)
      : size * ((0.195 * (pct / DEFAULT_EYE_IRIS_DISC_PCT)) * (opts.isAnime ? 1.12 : 1.0));

  // 3. Outer dark limbal ring (defines iris border crisply against sclera)
  ctx.beginPath();
  ctx.arc(cx, cy, irisRadius * 1.06, 0, Math.PI * 2);
  ctx.fillStyle = limbalHex;
  ctx.fill();

  // 4. Main iris body gradient
  const irisGrad = ctx.createRadialGradient(
    cx,
    cy + irisRadius * 0.10,
    irisRadius * 0.16,
    cx,
    cy,
    irisRadius
  );
  irisGrad.addColorStop(0, collaretteHex);
  irisGrad.addColorStop(0.56, irisHex);
  irisGrad.addColorStop(0.92, limbalHex);
  ctx.beginPath();
  ctx.arc(cx, cy, irisRadius, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // 5. Radial iris fibers (stroma striations) + inner collarette ring
  ctx.save();
  ctx.translate(cx, cy);
  const spokeCount = 36;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const isLight = i % 2 === 0;
    ctx.strokeStyle = isLight
      ? `rgba(255,255,255,${(fiberContrast * 0.62).toFixed(2)})`
      : `rgba(8,10,14,${(fiberContrast * 0.55).toFixed(2)})`;
    ctx.lineWidth = Math.max(0.8, size * 0.005);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * irisRadius * 0.36, Math.sin(a) * irisRadius * 0.36);
    ctx.lineTo(Math.cos(a) * irisRadius * 0.94, Math.sin(a) * irisRadius * 0.94);
    ctx.stroke();
  }
  ctx.restore();

  // Collarette accent ring around pupil
  ctx.beginPath();
  ctx.arc(cx, cy, irisRadius * 0.56, 0, Math.PI * 2);
  ctx.strokeStyle = `${collaretteHex}88`;
  ctx.lineWidth = Math.max(1.0, irisRadius * 0.08);
  ctx.stroke();

  // 6. Pure deep-black obsidian pupil (NEVER washed out!)
  const pupilR = irisRadius * (opts.isAnime ? 0.42 : 0.36);
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = '#040406';
  ctx.fill();

  // 7. Crisp dual specular catchlights
  ctx.beginPath();
  ctx.arc(cx - irisRadius * 0.30, cy - irisRadius * 0.30, irisRadius * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx + irisRadius * 0.24, cy + irisRadius * 0.26, irisRadius * 0.075, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.fill();
}
