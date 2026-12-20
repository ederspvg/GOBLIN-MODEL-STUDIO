import type {
  AnimationClipName,
  CharacterGender,
  FacialExpressionWeights,
  GarmentPiece,
  HairStyleId,
  MorphologyParams,
  ProjectFullState,
  SceneLightSettings,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
} from '../types/character.ts';
import type { ColorOverridePair } from '../three/AccessoryBuilder.ts';
import type { UploadedBaseMeshAsset } from '../three/CustomBaseMeshLoader.ts';
import type { ParsedBvhClip } from '../three/MakeHumanBvhRetargeter.ts';
import type {
  EquippedMakeHumanAsset,
  FittedAssetReport,
  MakeHumanBasemesh,
  MakeHumanSlot,
  SourceMeshStats,
} from '../three/MhCloFitter.ts';
import {
  DEFAULT_EYE_IRIS_DISC_PCT,
  MPFB_ASSET_PACKS_URL,
  findClosestEyePresetByHex,
  findEyePreset,
  irisDiscPctToPx1024,
} from './eyeMaterialPacks.ts';
import {
  buildActiveMpfbEyeTargets,
  findEyeShapePreset,
} from './eyeShapePresets.ts';
import { buildMpfbMorphologyMapping } from './mpfbMorphologyMap.ts';
import {
  buildGodotNoirShaderMarkdownSection,
  deriveGodotNoirUniforms,
} from './godotNoirShader.ts';

export interface CharacterMarkdownExportInput {
  projectState: ProjectFullState;
  styleFamily: StyleFamily;
  morphologyParams: MorphologyParams;
  facialExpressions: FacialExpressionWeights;
  equippedMhAssets: EquippedMakeHumanAsset[];
  mhFitReports?: Record<number, FittedAssetReport>;
  selectedKitIndex: number;
  kitGarmentColors: Record<string, ColorOverridePair>;
  enabledAccessoryIds: Set<string>;
  accessoryColors: Record<string, ColorOverridePair>;
  activeShader: ShaderPresetRecord;
  shaderUniforms: ShaderUniformsConfig;
  sceneLight: SceneLightSettings;
  lightingMood?: 'studio' | 'clay' | 'noir_night';
  viewportBrightness?: number;
  sculptDeltas?: Record<string, Record<string, [number, number, number]>>;
  customBaseMesh: UploadedBaseMeshAsset | null;
  activeClip: AnimationClipName;
  activeBvhClip: ParsedBvhClip | null;
  exportAnimationIds: AnimationClipName[];
}

export const POLY_BUDGET_CEILING_TRIS = 10_000;

const MAKEHUMAN_BASE_REPO_URL = 'https://github.com/makehumancommunity/makehuman';
const MAKEHUMAN_COMMUNITY_BASE_URL = 'https://www.makehumancommunity.org';

const SLOT_LABELS_PT: Record<MakeHumanSlot, string> = {
  hair: 'Cabelo / Penteado',
  eyebrows: 'Sobrancelhas',
  outerwear: 'Casaco / Jaqueta',
  top: 'Blusa / Camisa',
  bottom: 'Calça / Saia',
  full_outfit: 'Traje Completo / Vestido',
  footwear: 'Calçado / Botas',
  hat: 'Chapéu / Capuz',
  gloves: 'Luvas',
  facial_hair: 'Barba / Bigode',
  underwear: 'Roupa Íntima',
  accessory: 'Acessório',
};

const STYLE_FAMILY_LABELS_PT: Record<StyleFamily, string> = {
  noir_graphic: 'Noir Graphic (The Wolf Among Us / Alan Wake / Arcane)',
  realistic: 'Realista (Anatomia Natural)',
  cartoon_stylized: 'Cartoon Estilizado (Sea of Thieves)',
  anime: 'Anime (Cavaleiros / Yu Yu / Genshin)',
};

const UNDERWEAR_LABELS_PT: Record<MorphologyParams['underwear_style'], string> = {
  minimal: 'Padrão Simples (Íntima)',
  athletic: 'Esportiva (Regata / Top + Shorts)',
  none: 'Sem Roupa Base (Pele Pura)',
};

const HAIR_STYLE_LABELS_PT: Record<HairStyleId, string> = {
  swept_messy: 'Dimitri — Despenteado Noir',
  pixie_asymmetric: 'Clara — Pixie Assimétrico',
  dreads_bun: 'Mamba — Dreads + Coque Alto',
  spiky_brawler: 'Samir — Curto Espetado Brawler',
  wavy_shoulder: 'Lucrécia — Ondulado nos Ombros',
  seiya_spiky: 'Seiya — Espetado em Camadas',
  shiryu_long: 'Shiryu — Longo Liso nas Costas',
  shun_layered: 'Shun — Médio Repicado Volumoso',
  ikki_sharp: 'Ikki — Pontas Afiadas Fênix',
  hyoga_bangs: 'Hyoga — Franja Assimétrica Longa',
  saori_imperial: 'Saori — Longo Ondulado Imperial',
  yusuke_slick: 'Yusuke — Penteado p/ Trás + Mecha',
  kuwabara_pompadour: 'Kuwabara — Topete Pompadour Alto',
  kurama_flowing: 'Kurama — Longo Repicado Fluido',
  hiei_flames: 'Hiei — Chamas Verticais Dramáticas',
  botan_ponytail: 'Botan — Rabo de Cavalo Alto Lateral',
  keiko_bob: 'Keiko — Bob Clássico com Franja',
  cyber_undercut: 'Cyberpunk — Side-Shave Assimétrico',
  cyber_bob: 'Cyberpunk — Edgerunner Bob Neon',
  runway_sleek: 'Passarela — Wet-Look Slicked Back',
  runway_editorial: 'Passarela — Coque Editorial Esculpido',
  short_noir: 'Curto Clássico Noir',
  long_strands: 'Longo em Mechas',
  punk_locs: 'Locs / Punk Urbano',
  bob_gothic: 'Chanel Gótico',
  bald: 'Careca',
};

function resolveGender(mp: MorphologyParams): CharacterGender {
  if (mp.gender === 'female' || mp.gender === 'male') return mp.gender;
  return mp.bust_volume >= 0.35 ? 'female' : 'male';
}

function fmtNum(v: number, digits = 2): string {
  return Number.isFinite(v) ? v.toFixed(digits) : '0.00';
}

function fmtHex(hex: string | undefined): string {
  if (!hex) return '—';
  return hex.trim().toUpperCase();
}

function hexToRgb01(hex: string | undefined): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [0.5, 0.5, 0.5];
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface MultiplicativeTintInfo {
  targetHex: string;
  diffuseAvgRgb: [number, number, number];
  diffuseAvgHex: string;
  diffuseAvgSource: string;
  tintRgb: [number, number, number];
  godotColorLiteral: string;
}

/**
 * Computes the multiplicative RGB tint required by Blender / Godot so that
 * `diffuse_avg_rgb * tint_rgb ≈ target_rgb`.
 */
export function computeMultiplicativeTint(eq: EquippedMakeHumanAsset): MultiplicativeTintInfo {
  const targetHex = fmtHex(eq.tintHex || eq.parsed.diffuseColorHex || '#808080');
  const fallbackAvg = hexToRgb01(eq.parsed.diffuseColorHex || '#CCCCCC');
  const diffuseAvgRgb: [number, number, number] = eq.parsed.diffuseAvgRgb || fallbackAvg;
  const diffuseAvgHex = fmtHex(eq.parsed.diffuseAvgHex || eq.parsed.diffuseColorHex || '#CCCCCC');
  const diffuseAvgSource = eq.parsed.diffuseAvgSource || 'mhmat_diffuse';

  if (eq.useOriginalTexture) {
    return {
      targetHex,
      diffuseAvgRgb,
      diffuseAvgHex,
      diffuseAvgSource,
      tintRgb: [1, 1, 1],
      godotColorLiteral: 'Color(1.000, 1.000, 1.000, 1.0)',
    };
  }

  const [tr, tg, tb] = hexToRgb01(targetHex);
  const [ar, ag, ab] = diffuseAvgRgb;
  const r = Number(clamp(tr / Math.max(0.04, ar), 0, 4.0).toFixed(3));
  const g = Number(clamp(tg / Math.max(0.04, ag), 0, 4.0).toFixed(3));
  const b = Number(clamp(tb / Math.max(0.04, ab), 0, 4.0).toFixed(3));

  return {
    targetHex,
    diffuseAvgRgb: [
      Number(ar.toFixed(3)),
      Number(ag.toFixed(3)),
      Number(ab.toFixed(3)),
    ],
    diffuseAvgHex,
    diffuseAvgSource,
    tintRgb: [r, g, b],
    godotColorLiteral: `Color(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}, 1.0)`,
  };
}

function formatBasemeshInfo(basemesh?: MakeHumanBasemesh, rawBasemesh?: string | null): string {
  if (basemesh === 'hm09') return rawBasemesh && rawBasemesh !== 'hm09' ? `hm09 (${rawBasemesh})` : 'hm09';
  if (basemesh === 'hm08') return rawBasemesh && rawBasemesh !== 'hm08' ? `hm08 (${rawBasemesh})` : 'hm08';
  return rawBasemesh || 'não declarado';
}

function formatFitStatusLabel(report?: FittedAssetReport): string {
  if (!report) return 'não testado no viewport';
  return report.status === 'distorcao_visivel'
    ? '⚠ Distorção visível no preview'
    : 'Encaixe OK ✓';
}

function formatSourceMeshQualityLabel(stats?: SourceMeshStats): string {
  if (!stats) return 'não medida';
  return stats.isSuspiciousSourceMesh ? '⚠ malha suspeita — testar no preview' : 'regular';
}

function formatBboxSummary(stats?: SourceMeshStats): string {
  if (!stats) return '—';
  const { min, max, size } = stats.bbox;
  return `X:[${min[0].toFixed(2)}, ${max[0].toFixed(2)}] (Δ${size[0].toFixed(2)}) · Y:[${min[1].toFixed(2)}, ${max[1].toFixed(2)}] (Δ${size[1].toFixed(2)}) · Z:[${min[2].toFixed(2)}, ${max[2].toFixed(2)}] (Δ${size[2].toFixed(2)})`;
}

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'personagem_3d'
  );
}

function getAssetUrls(eq: EquippedMakeHumanAsset) {
  const src = eq.parsed.sourceUrls;
  return {
    pageUrl: src?.pageUrl || `${MAKEHUMAN_COMMUNITY_BASE_URL}/node/${eq.nid}`,
    mhcloUrl: src?.mhcloUrl || '',
    objUrl: src?.objUrl || '',
    mhmatUrl: src?.mhmatUrl || '',
    diffuseUrl: src?.diffuseUrl || '',
    thumbUrl: src?.thumbUrl || '',
    renderUrl: src?.renderUrl || '',
  };
}

function getAssetPolyStats(eq: EquippedMakeHumanAsset) {
  const tris =
    eq.parsed.objTriCount ||
    Math.round((eq.parsed.indices?.length || 0) / 3) ||
    0;
  const verts =
    eq.parsed.objVertexCount ||
    eq.parsed.bindingCount ||
    0;
  const faces = eq.parsed.objFaceCount || tris;
  return { verts, faces, tris };
}

/**
 * Builds a complete, verifiable Markdown (.md) technical blueprint for the
 * Blender 5.3 + MPFB2 (hm09) + Godot 4.8 (`gl_compatibility`) pipeline.
 */
export function buildCharacterBlueprintMarkdown(input: CharacterMarkdownExportInput): string {
  const {
    projectState,
    styleFamily,
    morphologyParams: mp,
    facialExpressions: expr,
    equippedMhAssets,
    mhFitReports = {},
    selectedKitIndex,
    kitGarmentColors,
    enabledAccessoryIds,
    accessoryColors,
    activeShader,
    shaderUniforms,
    sceneLight,
    customBaseMesh,
    activeClip,
    activeBvhClip,
    exportAnimationIds,
  } = input;

  const gender = resolveGender(mp);
  const genderLabel = gender === 'female' ? 'Mulher' : 'Homem';
  const heightCm = Math.round(mp.height_m * 100);
  const exportedAt = new Date().toISOString();
  const slug = slugifyFileName(projectState.project.name);

  // Resolve eye packs & calibrated disc %
  const leftEyePreset =
    findEyePreset(mp.eye_left_pack, mp.eye_left_texture) ||
    findClosestEyePresetByHex(mp.eye_left_hex);
  const rightEyePreset =
    findEyePreset(mp.eye_right_pack, mp.eye_right_texture) ||
    findClosestEyePresetByHex(mp.eye_right_hex);
  const eyeDiscPct = Math.round(
    clamp(mp.eye_iris_disc_pct ?? DEFAULT_EYE_IRIS_DISC_PCT, 30, 72)
  );
  const eyeDiscPx1024 = irisDiscPctToPx1024(eyeDiscPct);
  const hasHeterochromia =
    mp.eye_left_hex.trim().toLowerCase() !== mp.eye_right_hex.trim().toLowerCase() ||
    leftEyePreset.fileName !== rightEyePreset.fileName ||
    leftEyePreset.pack !== rightEyePreset.pack;

  const mhHairAsset = equippedMhAssets.find((a) => a.slot === 'hair') || null;
  const mhNonHairAssets = equippedMhAssets.filter((a) => a.slot !== 'hair');

  // Polygon budget + live 3D fit & source mesh quality stats across all equipped MakeHuman assets
  const assetPolyRows = equippedMhAssets.map((eq) => ({
    eq,
    ...getAssetPolyStats(eq),
    tint: computeMultiplicativeTint(eq),
    fitReport: mhFitReports[eq.nid],
    sourceStats: eq.parsed.sourceMeshStats,
  }));
  const totalAssetTris = assetPolyRows.reduce((sum, r) => sum + r.tris, 0);
  const totalAssetVerts = assetPolyRows.reduce((sum, r) => sum + r.verts, 0);
  const overPolyBudget = totalAssetTris > POLY_BUDGET_CEILING_TRIS;
  const targetBudgetRatio = overPolyBudget
    ? Number(Math.max(0.15, (POLY_BUDGET_CEILING_TRIS * 0.92) / Math.max(1, totalAssetTris)).toFixed(2))
    : 1.0;

  const distortedAssets = assetPolyRows.filter((r) => r.fitReport?.status === 'distorcao_visivel');
  const fitOkCount = assetPolyRows.filter((r) => r.fitReport?.status === 'encaixe_ok').length;
  const suspiciousSourceAssets = assetPolyRows.filter((r) => r.sourceStats?.isSuspiciousSourceMesh);
  const hm08Count = equippedMhAssets.filter((a) => a.parsed.basemesh === 'hm08').length;
  const hm09Count = equippedMhAssets.filter((a) => a.parsed.basemesh === 'hm09').length;

  // MPFB2 Morphology Equivalence Map
  const mpfbRows = buildMpfbMorphologyMapping(mp);
  const realMpfbRows = mpfbRows.filter((r) => r.status !== 'studio_only');
  const decorativeRows = mpfbRows.filter((r) => r.status === 'studio_only');

  const lines: string[] = [];

  // Title & Pipeline Header
  lines.push(`# Ficha Técnica Verificável — ${projectState.project.name}`);
  lines.push('');
  lines.push(
    '> Documento técnico portável e verificável gerado pelo **Goblin Model Studio** para replicação determinística no pipeline **Blender 5.3 + MPFB2 + Godot 4.8 (`gl_compatibility`)**.'
  );
  lines.push('');

  // Live 3D Viewport Target Fit & Mesh Quality Summary (basemesh is purely informational — never a blocker)
  if (distortedAssets.length > 0) {
    lines.push('> [!WARNING]');
    lines.push(
      `> **⚠ DISTORÇÃO VISÍVEL NO PREVIEW 3D (${distortedAssets.length} de ${equippedMhAssets.length} peças):** As peças abaixo apresentaram distorção geométrica ao aplicar o fit baricêntrico \`.mhclo\` no viewport 3D (mantidas por escolha manual do usuário):`
    );
    for (const row of distortedAssets) {
      lines.push(
        `> - **${row.eq.title}** (\`NID: ${row.eq.nid}\` · basemesh informativo: \`${formatBasemeshInfo(row.eq.parsed.basemesh, row.eq.parsed.rawBasemesh)}\`): ${row.fitReport!.reasons.join(' · ')}`
      );
    }
    lines.push('');
  } else if (equippedMhAssets.length > 0) {
    lines.push(
      `> **Validação de Target/Encaixe 3D:** ${fitOkCount}/${equippedMhAssets.length} peça(s) com **Encaixe OK** no preview baricêntrico \`.mhclo\` · Estatística de basemesh (informativa): \`${hm09Count}× hm09\`, \`${hm08Count}× hm08\` · Malhas-fonte suspeitas: \`${suspiciousSourceAssets.length}\`.`
    );
    lines.push('');
  } else {
    lines.push(
      '> **Validação de Target/Encaixe 3D:** Nenhuma peça `.mhclo` equipada nesta ficha.'
    );
    lines.push('');
  }

  // 1. Identity, Gender & Base Mesh
  lines.push('## 1. Identidade, Gênero & Base 3D');
  lines.push('');
  lines.push('| Campo | Valor |');
  lines.push('| :--- | :--- |');
  lines.push(`| **Nome do Personagem / Projeto** | ${projectState.project.name} |`);
  lines.push(`| **Código do Projeto** | \`${projectState.project.id}\` |`);
  lines.push(`| **Gênero do Modelo** | **${genderLabel}** (\`${gender}\`) · MPFB2 \`Gender = ${gender === 'male' ? '1.00' : '0.00'}\` |`);
  lines.push(`| **Altura Total** | ${fmtNum(mp.height_m)} m (${heightCm} cm) |`);
  lines.push(`| **Família Anatômica** | ${STYLE_FAMILY_LABELS_PT[styleFamily] || styleFamily} (\`${styleFamily}\`) |`);
  lines.push(`| **Estilo de Arte** | \`${projectState.project.art_style}\` |`);
  lines.push(`| **Pipeline Alvo** | Blender 5.3 + MPFB2 (\`hm09\`) + ${projectState.project.target_engine || 'Godot 4.8'} (\`gl_compatibility\`) |`);
  lines.push(
    `| **Malha Base 3D** | ${
      customBaseMesh
        ? `Malha Customizada (\`${customBaseMesh.fileName}\`)`
        : `MakeHuman / MPFB2 Base Oficial (CC0 · 19.158 vértices · 53 ossos) — ${MAKEHUMAN_BASE_REPO_URL}`
    } |`
  );
  lines.push(`| **Cor da Pele** | \`${fmtHex(mp.skin_hex)}\` |`);
  lines.push(
    `| **Roupa Base (Somente Preview)** | ${UNDERWEAR_LABELS_PT[mp.underwear_style]} (\`${mp.underwear_style}\`) · Cor \`${fmtHex(mp.underwear_hex)}\` — _sem malha externa_ |`
  );
  lines.push(`| **Exportado em (UTC)** | \`${exportedAt}\` |`);
  lines.push('');

  // 2. Calibrated Eyes & Heterochromia by Iris Disc %
  lines.push('## 2. Olhos — Packs MPFB2 Reais & Heterocromia Calibrada por Disco');
  lines.push('');
  lines.push(
    `- **Heterocromia (1 olho de cada cor/textura):** ${
      hasHeterochromia ? '**Sim** (materiais independentes para `eye_l` e `eye_r`)' : 'Não (mesmo material em ambos os olhos)'
    }`
  );
  lines.push(
    `- **Calibração do Disco da Íris:** **\`${eyeDiscPct}%\`** do diâmetro visível do globo ocular → **\`${eyeDiscPx1024} px\`** em textura \`1024×1024\` (referência validada: \`52%\` = \`245 px\` com esclera visível nos cantos e pupila preto puro \`#040406\`).`
  );
  lines.push(`- **URL Oficial dos Asset Packs MPFB2:** ${MPFB_ASSET_PACKS_URL}`);
  lines.push('');
  lines.push('| Olho | Malha | Pack MPFB2 | Textura / `.mhmat` | Cor Alvo (Hex) | Disco Íris (%) | Diâmetro em 1024² |');
  lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
  lines.push(
    `| **Olho Esquerdo** | \`eye_l\` | \`${leftEyePreset.pack}\` | \`${leftEyePreset.fileName}\` / \`${leftEyePreset.mhmatFile}\` | \`${fmtHex(mp.eye_left_hex)}\` | \`${eyeDiscPct}%\` | \`${eyeDiscPx1024} px\` |`
  );
  lines.push(
    `| **Olho Direito** | \`eye_r\` | \`${rightEyePreset.pack}\` | \`${rightEyePreset.fileName}\` / \`${rightEyePreset.mhmatFile}\` | \`${fmtHex(mp.eye_right_hex)}\` | \`${eyeDiscPct}%\` | \`${eyeDiscPx1024} px\` |`
  );
  lines.push('');

  const eyeShapePreset = findEyeShapePreset(mp.eye_shape_preset);
  const activeEyeTargets = buildActiveMpfbEyeTargets(mp);
  lines.push('### 2.1 Formato dos Olhos (Targets Oficiais MakeHuman CC0 — `eyes/*.target`)');
  lines.push('');
  lines.push(
    `- **Preset de Formato dos Olhos:** **${
      mp.eye_shape_preset === 'custom' ? 'Personalizado (MakeHuman)' : eyeShapePreset.label
    }** (\`${mp.eye_shape_preset || 'default'}\`)`
  );
  if (activeEyeTargets.length > 0) {
    lines.push('');
    lines.push('| Controle | Targets MakeHuman / MPFB2 (L/R) | Peso |');
    lines.push('| :--- | :--- | :--- |');
    for (const et of activeEyeTargets) {
      lines.push(
        `| ${et.labelPt} (\`${et.studioKey}\`) | \`${et.targetPair[0]}\`, \`${et.targetPair[1]}\` | \`${et.weight.toFixed(3)}\` |`
      );
    }
  } else {
    lines.push('- _Usando formato padrão neutro do MakeHuman (todos os deltas `eyes/*.target` em `0.000`)._');
  }
  lines.push('');

  // 3. Hair / Hairstyle
  lines.push('## 3. Cabelo / Penteado');
  lines.push('');
  if (mhHairAsset) {
    const urls = getAssetUrls(mhHairAsset);
    const poly = getAssetPolyStats(mhHairAsset);
    const tint = computeMultiplicativeTint(mhHairAsset);
    const hashes = mhHairAsset.parsed.fileHashes;
    const hairFit = mhFitReports[mhHairAsset.nid];
    const hairStats = mhHairAsset.parsed.sourceMeshStats;
    lines.push('- **Origem:** Asset 3D MakeHuman Community (`.mhclo` + `.obj`)');
    lines.push(`- **Nome:** ${mhHairAsset.title}`);
    lines.push(`- **Código (MakeHuman NID):** \`${mhHairAsset.nid}\``);
    lines.push(`- **Basemesh (selo informativo \`.mhclo\`):** \`${formatBasemeshInfo(mhHairAsset.parsed.basemesh, mhHairAsset.parsed.rawBasemesh)}\``);
    lines.push(`- **Status do Target / Encaixe no Preview 3D:** **${formatFitStatusLabel(hairFit)}**${hairFit && hairFit.reasons.length > 0 ? ` — ${hairFit.reasons.join(' · ')}` : ''}`);
    lines.push(`- **Qualidade da Malha-Fonte (\`.obj\`):** **${formatSourceMeshQualityLabel(hairStats)}**${hairStats?.suspiciousReasons.length ? ` — ${hairStats.suspiciousReasons.join(' · ')}` : ''}`);
    lines.push(`- **Autor:** ${mhHairAsset.parsed.author || 'MakeHuman Community'}`);
    lines.push(`- **Licença:** ${mhHairAsset.license}`);
    lines.push(`- **Estatísticas da Malha-Fonte (\`.obj\`):** \`${poly.verts}\` vértices · \`${poly.faces}\` faces · \`${poly.tris}\` tris`);
    if (hairStats) {
      lines.push(`  - **BBox (X/Y/Z em unidades \`.obj\`):** ${formatBboxSummary(hairStats)}`);
      lines.push(`  - **Arestas (\`.obj\`):** mediana \`${hairStats.medianEdgeLength}\` · máxima \`${hairStats.maxEdgeLength}\` (\`${hairStats.maxToMedianRatio}×\` mediana) · **\`${hairStats.longEdgeRatioPct}%\` acima de 2× mediana**`);
    }
    lines.push(`- **Cor Alvo Escolhida:** \`${tint.targetHex}\` (${mhHairAsset.useOriginalTexture ? 'Textura Original' : 'Tint Multiplicativo'})`);
    lines.push(`- **Média do Difuso Original:** \`${tint.diffuseAvgHex}\` · RGB \`[${tint.diffuseAvgRgb.join(', ')}]\` (fonte: \`${tint.diffuseAvgSource}\`)`);
    lines.push(`- **Multiplicador RGB (Tint p/ Blender/Godot):** \`[${tint.tintRgb.join(', ')}]\` → \`${tint.godotColorLiteral}\``);
    lines.push(`- **Página Oficial (NID):** ${urls.pageUrl}`);
    if (urls.mhcloUrl) lines.push(`- **URL \`.mhclo\`:** ${urls.mhcloUrl}${hashes?.mhclo ? ` · SHA-256: \`${hashes.mhclo}\`` : ''}`);
    if (urls.objUrl) lines.push(`- **URL \`.obj\`:** ${urls.objUrl}${hashes?.obj ? ` · SHA-256: \`${hashes.obj}\`` : ''}`);
    if (urls.mhmatUrl) lines.push(`- **URL \`.mhmat\`:** ${urls.mhmatUrl}${hashes?.mhmat ? ` · SHA-256: \`${hashes.mhmat}\`` : ''}`);
    if (urls.diffuseUrl) lines.push(`- **URL Difuso:** ${urls.diffuseUrl}${hashes?.diffuse ? ` · SHA-256: \`${hashes.diffuse}\`` : ''}`);
  } else {
    lines.push('- **Origem:** _Somente Preview Procedural do Estúdio — **sem malha externa (apenas nome/cor)**_. Para replicação automática no MPFB2, equipe um asset de cabelo `.mhclo` na aba Roupas.');
    lines.push(`- **Nome do Penteado:** ${HAIR_STYLE_LABELS_PT[mp.hair_style] || mp.hair_style} (\`${mp.hair_style}\`)`);
    lines.push(`- **Cor Base:** \`${fmtHex(mp.hair_hex)}\` · **Mecha:** \`${fmtHex(mp.hair_accent_hex)}\` · **Volume:** \`${fmtNum(mp.hair_volume)}\``);
  }
  lines.push('');

  // 4. MakeHuman Community Assets (Verifiable URLs, SHA-256, Source Mesh Stats, Live 3D Fit Status & Multiplicative Tint)
  lines.push('## 4. Roupas, Calçados & Acessórios MakeHuman (Target 3D, Estatísticas `.obj`, SHA-256 & Tint RGB)');
  lines.push('');
  if (equippedMhAssets.length === 0) {
    lines.push(
      '_Nenhuma peça `.mhclo` do catálogo MakeHuman Community equipada no momento._'
    );
    lines.push('');
  } else {
    lines.push('### Tabela Resumo de Todos os Assets MakeHuman Equipados');
    lines.push('');
    lines.push('| Slot | Nome | NID | Basemesh (info) | Status Target (Preview 3D) | Malha-Fonte (`.obj`) | Autor | Licença | Tris | Cor Alvo | Tint Multiplicativo RGB |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- | :--- |');
    for (const row of assetPolyRows) {
      const { eq, tris, tint, fitReport, sourceStats } = row;
      lines.push(
        `| ${SLOT_LABELS_PT[eq.slot] || eq.slot} | ${eq.title} | \`${eq.nid}\` | \`${formatBasemeshInfo(eq.parsed.basemesh, eq.parsed.rawBasemesh)}\` | **${formatFitStatusLabel(fitReport)}** | ${formatSourceMeshQualityLabel(sourceStats)} | ${eq.parsed.author || 'MakeHuman'} | ${eq.license} | \`${tris}\` | \`${tint.targetHex}\` | \`[${tint.tintRgb.join(', ')}]\` |`
      );
    }
    lines.push('');

    if (mhNonHairAssets.length > 0) {
      lines.push('### Manifesto Completo de Target 3D, Estatísticas `.obj`, URLs, SHA-256 & Tint por Peça');
      lines.push('');
      for (const eq of mhNonHairAssets) {
        const urls = getAssetUrls(eq);
        const poly = getAssetPolyStats(eq);
        const tint = computeMultiplicativeTint(eq);
        const hashes = eq.parsed.fileHashes;
        const fitReport = mhFitReports[eq.nid];
        const srcStats = eq.parsed.sourceMeshStats;

        lines.push(`#### ${SLOT_LABELS_PT[eq.slot] || eq.slot} — ${eq.title} (\`NID: ${eq.nid}\`)`);
        lines.push(
          `- **Status do Target / Encaixe no Preview 3D:** **${formatFitStatusLabel(fitReport)}**${
            fitReport && fitReport.reasons.length > 0 ? ` — ${fitReport.reasons.join(' · ')}` : ''
          }`
        );
        if (fitReport) {
          lines.push(
            `  - **Métricas Pós-Fit (metros):** BBox \`${fitReport.fittedBbox.size.map((n) => n.toFixed(2)).join('×')} m\` · aresta med \`${(fitReport.fittedMedianEdgeM * 100).toFixed(2)} cm\` · máx \`${(fitReport.fittedMaxEdgeM * 100).toFixed(2)} cm\` · \`>2×med: ${fitReport.fittedLongEdgePct}%\` · penetração corpo \`${fitReport.penetrationPct}%\` · tris degenerados \`${fitReport.degenerateTriPct}%\``
          );
        }
        lines.push(`- **Basemesh (selo informativo \`.mhclo\`):** \`${formatBasemeshInfo(eq.parsed.basemesh, eq.parsed.rawBasemesh)}\``);
        lines.push(`- **Autor:** ${eq.parsed.author || 'MakeHuman Community'} · **Licença:** ${eq.license} · **z_depth:** \`${eq.parsed.zDepth}\``);
        lines.push(
          `- **Qualidade da Malha-Fonte (\`.obj\`):** **${formatSourceMeshQualityLabel(srcStats)}**${
            srcStats?.suspiciousReasons.length ? ` — ${srcStats.suspiciousReasons.join(' · ')}` : ''
          }`
        );
        lines.push(`- **Estatísticas da Malha-Fonte (\`.obj\`):** \`${poly.verts}\` vértices · \`${poly.faces}\` faces · \`${poly.tris}\` triângulos`);
        if (srcStats) {
          lines.push(`  - **BBox (X/Y/Z em unidades \`.obj\`):** ${formatBboxSummary(srcStats)}`);
          lines.push(
            `  - **Comprimento de Arestas (\`.obj\`):** mediana \`${srcStats.medianEdgeLength}\` · máxima \`${srcStats.maxEdgeLength}\` (\`${srcStats.maxToMedianRatio}×\` mediana) · **\`${srcStats.longEdgeRatioPct}%\` de arestas acima de 2× a mediana**`
          );
        }
        lines.push(`- **Cor Alvo Escolhida:** \`${tint.targetHex}\` (${eq.useOriginalTexture ? 'Textura Original sem tint' : 'Tint Multiplicativo'})`);
        lines.push(`- **Média do Difuso Original:** \`${tint.diffuseAvgHex}\` · RGB \`[${tint.diffuseAvgRgb.join(', ')}]\` (fonte: \`${tint.diffuseAvgSource}\`)`);
        lines.push(`- **Multiplicador RGB (Tint):** \`[${tint.tintRgb.join(', ')}]\` → Godot: \`${tint.godotColorLiteral}\``);
        lines.push(`- **Página NID:** ${urls.pageUrl}`);
        lines.push(`- **Arquivo \`.mhclo\`:** ${urls.mhcloUrl || '—'}`);
        lines.push(`  - **SHA-256 (\`.mhclo\`):** \`${hashes?.mhclo || 'não disponível'}\``);
        lines.push(`- **Arquivo \`.obj\`:** ${urls.objUrl || '—'}`);
        lines.push(`  - **SHA-256 (\`.obj\`):** \`${hashes?.obj || 'não disponível'}\``);
        lines.push(`- **Arquivo \`.mhmat\`:** ${urls.mhmatUrl || '—'}`);
        lines.push(`  - **SHA-256 (\`.mhmat\`):** \`${hashes?.mhmat || 'não disponível'}\``);
        lines.push(`- **Textura Difusa:** ${urls.diffuseUrl || '— (material sem textura difusa externa)'}`);
        if (urls.diffuseUrl || hashes?.diffuse) {
          lines.push(`  - **SHA-256 (difuso):** \`${hashes?.diffuse || 'não disponível'}\``);
        }
        lines.push('');
      }
    }
  }

  // 5. Polygon Budget (10,000 tris ceiling for Godot 4.8)
  lines.push(`## 5. Orçamento de Polígonos (Teto Godot 4.8: ${POLY_BUDGET_CEILING_TRIS.toLocaleString('pt-BR')} tris)`);
  lines.push('');
  lines.push(`- **Total de Triângulos (Peças MakeHuman Equipadas):** **\`${totalAssetTris.toLocaleString('pt-BR')} tris\`** (\`${totalAssetVerts.toLocaleString('pt-BR')}\` vértices)`);
  lines.push(
    `- **Status do Orçamento:** ${
      overPolyBudget
        ? `**⚠ ACIMA DO TETO (+${(totalAssetTris - POLY_BUDGET_CEILING_TRIS).toLocaleString('pt-BR')} tris)** — aplicar modificador \`Decimate (Collapse)\` no Blender 5.3 antes de exportar o \`.glb\`.`
        : `**✓ Dentro do teto de ${POLY_BUDGET_CEILING_TRIS.toLocaleString('pt-BR')} tris** (folga de \`${(POLY_BUDGET_CEILING_TRIS - totalAssetTris).toLocaleString('pt-BR')} tris\`).`
    }`
  );
  lines.push('');
  if (assetPolyRows.length > 0) {
    lines.push('| Peça | NID | Vértices | Faces | Triângulos | % do Teto (10k) | Decimate Sugerido (Blender) |');
    lines.push('| :--- | :--- | ---: | ---: | ---: | ---: | :--- |');
    for (const row of assetPolyRows) {
      const pctOfCeiling = ((row.tris / POLY_BUDGET_CEILING_TRIS) * 100).toFixed(1);
      const pieceDecimate =
        overPolyBudget && row.tris > 1200
          ? `\`ratio = ${targetBudgetRatio}\` (→ ~${Math.round(row.tris * targetBudgetRatio)} tris)`
          : 'Manter `1.00` (sem decimate)';
      lines.push(
        `| ${row.eq.title} | \`${row.eq.nid}\` | ${row.verts} | ${row.faces} | **${row.tris}** | ${pctOfCeiling}% | ${pieceDecimate} |`
      );
    }
    lines.push('');
  }

  // 6. Project Outfit Kits & Accessories (explicitly flagging meshless items!)
  const activeKit = projectState.outfitKits[selectedKitIndex] || projectState.outfitKits[0] || null;
  lines.push('## 6. Kits de Roupa & Acessórios do Projeto (Status de Malha)');
  lines.push('');
  lines.push(
    '> Regra de transparência do pipeline: todo item procedural do estúdio sem arquivo `.obj`/`.glb`/`.mhclo` externo é explicitamente marcado como **`sem malha — apenas nome/cor`** para evitar peças fantasmas no gerador.'
  );
  lines.push('');

  if (activeKit) {
    let garments: GarmentPiece[] = [];
    try {
      garments = JSON.parse(activeKit.garments_json || '[]');
    } catch {
      garments = [];
    }
    lines.push(`### Kit Conceitual Selecionado: ${activeKit.kit_name} (\`${activeKit.id}\`)`);
    lines.push('');
    if (garments.length > 0) {
      lines.push('| Peça | Código | Slot | Cor Principal | Cor Secundária | Fonte de Malha |');
      lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
      garments.forEach((g, idx) => {
        const gKey = `${activeKit.id}_${idx}`;
        const ov = kitGarmentColors[gKey];
        const pHex = fmtHex(ov?.primary || g.primary_hex);
        const sHex = fmtHex(ov?.secondary || g.secondary_hex);
        lines.push(
          `| ${g.name} | \`${g.id || gKey}\` | \`${g.slot}\` | \`${pHex}\` | \`${sHex}\` | **sem malha — apenas nome/cor** (substituir por \`.mhclo\` hm09 na Seção 4) |`
        );
      });
      lines.push('');
    }
  }

  if (projectState.accessories.length > 0) {
    lines.push('### Acessórios & Equipamentos do Projeto');
    lines.push('');
    lines.push('| Estado | Nome | Código | Categoria | Osso | Cor Principal | Cor Detalhe | URL / Fonte de Malha |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const acc of projectState.accessories) {
      let cfg: { primary_hex?: string; secondary_hex?: string; mesh_url?: string } = {};
      try {
        cfg = JSON.parse(acc.mesh_config_json || '{}');
      } catch {
        cfg = {};
      }
      const ov = accessoryColors[acc.id];
      const pHex = fmtHex(ov?.primary || cfg.primary_hex || '#D4A359');
      const sHex = fmtHex(ov?.secondary || cfg.secondary_hex || '#475569');
      const active = enabledAccessoryIds.has(acc.id);
      const meshSource = cfg.mesh_url
        ? cfg.mesh_url
        : '**sem malha — apenas nome/cor** (placeholder procedural no preview)';
      lines.push(
        `| ${active ? 'Ativo' : 'Oculto'} | ${acc.name} | \`${acc.id}\` | \`${acc.category}\` | \`${acc.attach_bone}\` | \`${pHex}\` | \`${sHex}\` | ${meshSource} |`
      );
    }
    lines.push('');
  } else {
    lines.push('_Nenhum acessório extra cadastrado neste projeto._');
    lines.push('');
  }

  // 7. Morphology Mapped to Real MPFB2 Sliders & Targets
  lines.push('## 7. Morfologia Mapeada para o MPFB2 (Correspondência Real vs Decorativo)');
  lines.push('');
  lines.push('### 7.1 Parâmetros Replicáveis no MPFB2 (`macrodetails` + Targets Anatômicos/Faciais)');
  lines.push('');
  lines.push('| Parâmetro | Chave no Estúdio | Valor Estúdio | Tipo MPFB2 | Parâmetro / Target Real no MPFB2 | Valor MPFB2 Sugerido | Observação |');
  lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
  for (const row of realMpfbRows) {
    const tipo = row.status === 'mpfb_macro' ? 'Macro Slider' : 'Target (.target)';
    lines.push(
      `| ${row.labelPt} | \`${row.studioKey}\` | \`${row.studioValue}\` | ${tipo} | \`${row.mpfbParameter}\` | \`${row.mpfbValue}\` | ${row.notes} |`
    );
  }
  lines.push('');

  lines.push('### 7.2 Chaves Apenas Decorativas no Preview (Sem Correspondente Direto no MPFB2)');
  lines.push('');
  lines.push('| Parâmetro | Chave no Estúdio | Valor | Status no Pipeline | Como Tratar no Blender/Godot |');
  lines.push('| :--- | :--- | :--- | :--- | :--- |');
  for (const row of decorativeRows) {
    lines.push(
      `| ${row.labelPt} | \`${row.studioKey}\` | \`${row.studioValue}\` | **Decorativo (sem target MPFB2)** | ${row.notes} |`
    );
  }
  lines.push('');

  // 8. Expressions, Lighting & Animations
  lines.push('## 8. Expressões Faciais, Iluminação & Animações');
  lines.push('');
  lines.push(
    `- **Expressões Faciais:** Piscar \`${fmtNum(expr.blink)}\` · Tensão Sobrancelhas \`${fmtNum(expr.brow_tension ?? 0.35)}\` · Raiva/Testa Franzida \`${fmtNum(expr.frown_anger)}\` · Boca Aberta \`${fmtNum(expr.jaw_open)}\` · Sorriso Irônico \`${fmtNum(expr.sneer)}\` · Sorriso \`${fmtNum(expr.smile)}\` · Surpresa \`${fmtNum(expr.surprise)}\``
  );
  lines.push(
    `- **Iluminação da Cena (Preview):** Azimute \`${sceneLight.azimuthDeg}°\` · Elevação \`${sceneLight.elevationDeg}°\` · Intensidade \`${fmtNum(sceneLight.intensity)}\` · Cor \`${fmtHex(sceneLight.color)}\` · Ambiente \`${fmtNum(sceneLight.ambientIntensity)}\``
  );
  lines.push(`- **Animação Ativa no Viewport:** \`${activeClip}\``);
  if (activeBvhClip) {
    lines.push(
      `- **Pose / Animação BVH MakeHuman Ativa:** ${activeBvhClip.name}${
        activeBvhClip.nid ? ` (\`NID: ${activeBvhClip.nid}\`)` : ''
      }${activeBvhClip.author ? ` · Autor: ${activeBvhClip.author}` : ''}${
        activeBvhClip.license ? ` · Licença: ${activeBvhClip.license}` : ''
      }`
    );
    if (activeBvhClip.pageUrl) lines.push(`  - **Página Oficial da Pose:** ${activeBvhClip.pageUrl}`);
    if (activeBvhClip.bvhUrl) lines.push(`  - **URL do Arquivo \`.bvh\`:** ${activeBvhClip.bvhUrl}`);
  }
  lines.push(
    `- **Clipes Selecionados para Exportação (${exportAnimationIds.length}):** ${
      exportAnimationIds.length > 0 ? exportAnimationIds.map((c) => `\`${c}\``).join(', ') : '_Nenhum_'
    }`
  );
  lines.push('');

  // 9. Machine-Readable JSON Blueprint (Schema 2.1 — Verifiable Pipeline + Live 3D Fit Contract)
  const machineBlueprint = {
    schema_version: '2.1',
    pipeline_target: 'Blender 5.3 + MPFB2 + Godot 4.8 (gl_compatibility)',
    exported_at: exportedAt,
    fit_validation_summary: {
      total_equipped: equippedMhAssets.length,
      fit_ok_count: fitOkCount,
      distorted_count: distortedAssets.length,
      suspicious_source_mesh_count: suspiciousSourceAssets.length,
      basemesh_stats_informational: { hm09: hm09Count, hm08: hm08Count },
      distorted_assets: distortedAssets.map((r) => ({
        nid: r.eq.nid,
        title: r.eq.title,
        status: r.fitReport!.status,
        severity: r.fitReport!.severity,
        reasons: r.fitReport!.reasons,
      })),
    },
    polygon_budget: {
      ceiling_tris: POLY_BUDGET_CEILING_TRIS,
      total_asset_tris: totalAssetTris,
      total_asset_verts: totalAssetVerts,
      within_budget: !overPolyBudget,
      suggested_decimate_ratio: targetBudgetRatio,
    },
    character: {
      project_id: projectState.project.id,
      name: projectState.project.name,
      gender,
      gender_label_pt: genderLabel,
      art_style: projectState.project.art_style,
      style_family: styleFamily,
      target_engine: projectState.project.target_engine || 'Godot 4.8',
      base_mesh: customBaseMesh
        ? { type: 'custom', file_name: customBaseMesh.fileName, format: customBaseMesh.format }
        : {
            type: 'makehuman_mpfb2',
            license: 'CC0',
            url: MAKEHUMAN_BASE_REPO_URL,
            vertices: 19158,
            bones: 53,
          },
    },
    appearance: {
      skin_hex: fmtHex(mp.skin_hex),
      underwear_style: mp.underwear_style,
      underwear_hex: fmtHex(mp.underwear_hex),
      eyes: {
        heterochromia: hasHeterochromia,
        iris_disc_pct: eyeDiscPct,
        iris_disc_px_1024: eyeDiscPx1024,
        packs_url: MPFB_ASSET_PACKS_URL,
        left: {
          mesh: 'eye_l',
          pack: leftEyePreset.pack,
          texture: leftEyePreset.fileName,
          mhmat: leftEyePreset.mhmatFile,
          hex: fmtHex(mp.eye_left_hex),
        },
        right: {
          mesh: 'eye_r',
          pack: rightEyePreset.pack,
          texture: rightEyePreset.fileName,
          mhmat: rightEyePreset.mhmatFile,
          hex: fmtHex(mp.eye_right_hex),
        },
        shape: {
          preset: mp.eye_shape_preset || 'default',
          eye_opening: Number((mp.eye_opening ?? 0).toFixed(3)),
          eye_upper_lid: Number((mp.eye_upper_lid ?? 0).toFixed(3)),
          eye_lower_lid: Number((mp.eye_lower_lid ?? 0).toFixed(3)),
          eye_outer_corner: Number((mp.eye_outer_corner ?? 0).toFixed(3)),
          eye_inner_corner: Number((mp.eye_inner_corner ?? 0).toFixed(3)),
          eye_epicanthus: Number((mp.eye_epicanthus ?? 0).toFixed(3)),
          eye_fold_height: Number((mp.eye_fold_height ?? 0).toFixed(3)),
          eye_fold_shape: Number((mp.eye_fold_shape ?? 0).toFixed(3)),
          eye_depth: Number((mp.eye_depth ?? 0).toFixed(3)),
          eye_bags: Number((mp.eye_bags ?? 0).toFixed(3)),
          eye_vertical_pos: Number((mp.eye_vertical_pos ?? 0).toFixed(3)),
          mpfb2_targets: activeEyeTargets,
        },
      },
      hair: mhHairAsset
        ? {
            source: 'makehuman_community',
            nid: mhHairAsset.nid,
            name: mhHairAsset.title,
            basemesh: mhHairAsset.parsed.basemesh || 'unknown',
            raw_basemesh: mhHairAsset.parsed.rawBasemesh || null,
            target_fit_status: mhFitReports[mhHairAsset.nid]?.status || 'nao_testado',
            target_fit_reasons: mhFitReports[mhHairAsset.nid]?.reasons || [],
            source_mesh_stats: mhHairAsset.parsed.sourceMeshStats || null,
            author: mhHairAsset.parsed.author || 'MakeHuman Community',
            license: mhHairAsset.license,
            chosen_color_hex: fmtHex(mhHairAsset.tintHex),
            multiplicative_tint_rgb: computeMultiplicativeTint(mhHairAsset).tintRgb,
            file_hashes_sha256: mhHairAsset.parsed.fileHashes || null,
            urls: getAssetUrls(mhHairAsset),
          }
        : {
            source: 'procedural_studio_preview_only',
            mesh_status: 'sem malha — apenas nome/cor',
            code: mp.hair_style,
            name: HAIR_STYLE_LABELS_PT[mp.hair_style] || mp.hair_style,
            base_color_hex: fmtHex(mp.hair_hex),
            accent_color_hex: fmtHex(mp.hair_accent_hex),
            volume: mp.hair_volume,
          },
    },
    makehuman_assets: assetPolyRows.map(({ eq, verts, faces, tris, tint, fitReport, sourceStats }) => ({
      nid: eq.nid,
      name: eq.title,
      slot: eq.slot,
      slot_label_pt: SLOT_LABELS_PT[eq.slot] || eq.slot,
      raw_category: eq.parsed.rawCategory || eq.slot,
      basemesh: eq.parsed.basemesh || 'unknown',
      raw_basemesh: eq.parsed.rawBasemesh || null,
      author: eq.parsed.author || 'MakeHuman Community',
      license: eq.license,
      z_depth: eq.parsed.zDepth,
      target_fit_preview: fitReport
        ? {
            status: fitReport.status,
            label_pt: formatFitStatusLabel(fitReport),
            severity: fitReport.severity,
            reasons: fitReport.reasons,
            fitted_bbox_m: fitReport.fittedBbox,
            fitted_median_edge_m: fitReport.fittedMedianEdgeM,
            fitted_max_edge_m: fitReport.fittedMaxEdgeM,
            fitted_long_edge_pct: fitReport.fittedLongEdgePct,
            penetration_pct: fitReport.penetrationPct,
            degenerate_tri_pct: fitReport.degenerateTriPct,
            out_of_bounds_m: fitReport.outOfBoundsMeters,
          }
        : {
            status: 'nao_testado',
            label_pt: 'não testado no viewport',
            severity: 'ok',
            reasons: [],
          },
      source_mesh_stats: sourceStats
        ? {
            vertices: sourceStats.vertexCount,
            faces: sourceStats.faceCount,
            triangles: sourceStats.triCount,
            edges: sourceStats.edgeCount,
            bbox_obj_units: sourceStats.bbox,
            median_edge_length: sourceStats.medianEdgeLength,
            max_edge_length: sourceStats.maxEdgeLength,
            long_edge_ratio_pct_over_2x_median: sourceStats.longEdgeRatioPct,
            max_to_median_ratio: sourceStats.maxToMedianRatio,
            is_suspicious_source_mesh: sourceStats.isSuspiciousSourceMesh,
            suspicious_badge: sourceStats.isSuspiciousSourceMesh
              ? 'malha suspeita — testar no preview'
              : null,
            suspicious_reasons: sourceStats.suspiciousReasons,
          }
        : { vertices: verts, faces, triangles: tris },
      chosen_color_hex: tint.targetHex,
      diffuse_avg_hex: tint.diffuseAvgHex,
      diffuse_avg_rgb: tint.diffuseAvgRgb,
      diffuse_avg_source: tint.diffuseAvgSource,
      multiplicative_tint_rgb: tint.tintRgb,
      use_original_texture: eq.useOriginalTexture,
      file_hashes_sha256: eq.parsed.fileHashes || {
        mhclo: null,
        obj: null,
        mhmat: null,
        diffuse: null,
      },
      urls: getAssetUrls(eq),
    })),
    project_accessories: projectState.accessories.map((acc) => {
      let cfg: { primary_hex?: string; secondary_hex?: string; mesh_url?: string } = {};
      try {
        cfg = JSON.parse(acc.mesh_config_json || '{}');
      } catch {
        cfg = {};
      }
      const ov = accessoryColors[acc.id];
      return {
        id: acc.id,
        name: acc.name,
        category: acc.category,
        attach_bone: acc.attach_bone,
        enabled: enabledAccessoryIds.has(acc.id),
        primary_hex: fmtHex(ov?.primary || cfg.primary_hex || '#D4A359'),
        secondary_hex: fmtHex(ov?.secondary || cfg.secondary_hex || '#475569'),
        mesh_url: cfg.mesh_url || null,
        mesh_status: cfg.mesh_url ? 'external_mesh' : 'sem malha — apenas nome/cor',
      };
    }),
    morphology_studio: { ...mp, gender },
    morphology_mpfb2_map: mpfbRows.map((r) => ({
      studio_key: r.studioKey,
      studio_value: r.studioValue,
      status: r.status,
      mpfb_parameter: r.mpfbParameter,
      mpfb_value: r.mpfbValue,
    })),
    facial_expressions: expr,
    godot_noir_shader: {
      preset_id: activeShader.id,
      preset_name: activeShader.name,
      renderer: 'gl_compatibility',
      shader_path: 'res://shaders/uuh_noir_toon.gdshader',
      outline_shader_path: 'res://shaders/uuh_noir_outline.gdshader',
      uniforms: deriveGodotNoirUniforms(shaderUniforms),
      studio_uniforms: shaderUniforms,
    },
    studio_extras: {
      selected_kit_index: selectedKitIndex,
      kit_garment_colors: kitGarmentColors,
      lighting_mood: input.lightingMood || 'studio',
      viewport_brightness: input.viewportBrightness ?? 1.12,
      sculpt_deltas: input.sculptDeltas || {},
    },
    scene_light: sceneLight,
    animations: {
      active_clip: activeClip,
      active_makehuman_bvh: activeBvhClip
        ? {
            id: activeBvhClip.id,
            nid: activeBvhClip.nid ?? null,
            name: activeBvhClip.name,
            author: activeBvhClip.author ?? null,
            license: activeBvhClip.license ?? null,
            page_url: activeBvhClip.pageUrl ?? null,
            bvh_url: activeBvhClip.bvhUrl ?? null,
          }
        : null,
      export_clips: exportAnimationIds,
    },
  };

  lines.push('## 9. Dados Estruturados (JSON Schema 2.1 para Importação Automática)');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(machineBlueprint, null, 2));
  lines.push('```');
  lines.push('');

  // 10. Full Godot 4.8 Noir 2D-in-3D GDShader + Uniforms + GDScript Instantiation Example
  lines.push(...buildGodotNoirShaderMarkdownSection(slug, activeShader, shaderUniforms));

  return lines.join('\n');
}

/**
 * Triggers a clean browser download of the character blueprint as a UTF-8 `.md` file.
 */
export function downloadCharacterMarkdown(input: CharacterMarkdownExportInput): string {
  const markdown = buildCharacterBlueprintMarkdown(input);
  const fileName = `${slugifyFileName(input.projectState.project.name)}_ficha_3d.md`;
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
