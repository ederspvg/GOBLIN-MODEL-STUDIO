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
import type { EquippedMakeHumanAsset, MakeHumanSlot } from '../three/MhCloFitter.ts';

export interface CharacterMarkdownExportInput {
  projectState: ProjectFullState;
  styleFamily: StyleFamily;
  morphologyParams: MorphologyParams;
  facialExpressions: FacialExpressionWeights;
  equippedMhAssets: EquippedMakeHumanAsset[];
  selectedKitIndex: number;
  kitGarmentColors: Record<string, ColorOverridePair>;
  enabledAccessoryIds: Set<string>;
  accessoryColors: Record<string, ColorOverridePair>;
  activeShader: ShaderPresetRecord;
  shaderUniforms: ShaderUniformsConfig;
  sceneLight: SceneLightSettings;
  customBaseMesh: UploadedBaseMeshAsset | null;
  activeClip: AnimationClipName;
  activeBvhClip: ParsedBvhClip | null;
  exportAnimationIds: AnimationClipName[];
}

const MAKEHUMAN_BASE_REPO_URL = 'https://github.com/makehumancommunity/makehuman';
const MAKEHUMAN_COMMUNITY_BASE_URL = 'https://www.makehumancommunity.org';

const SLOT_LABELS_PT: Record<MakeHumanSlot, string> = {
  hair: 'Cabelo / Penteado',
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

/**
 * Builds a complete, portable Markdown (.md) specification of the 3D character
 * including gender, all body & face measurements, independent eye colors (heterochromia),
 * hair, clothes, footwear, accessories, official MakeHuman asset URLs, codes, colors,
 * lighting/shader settings, and a machine-readable JSON block for easy replication in other apps.
 */
export function buildCharacterBlueprintMarkdown(input: CharacterMarkdownExportInput): string {
  const {
    projectState,
    styleFamily,
    morphologyParams: mp,
    facialExpressions: expr,
    equippedMhAssets,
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
  const hasHeterochromia =
    mp.eye_left_hex.trim().toLowerCase() !== mp.eye_right_hex.trim().toLowerCase();
  const exportedAt = new Date().toISOString();

  const mhHairAsset = equippedMhAssets.find((a) => a.slot === 'hair') || null;
  const mhNonHairAssets = equippedMhAssets.filter((a) => a.slot !== 'hair');

  const lines: string[] = [];

  // 1. Header & Identity
  lines.push(`# Ficha Técnica do Personagem 3D — ${projectState.project.name}`);
  lines.push('');
  lines.push(
    '> Documento portável em Markdown gerado pelo **Goblin Model Studio** para replicação fiel deste personagem (gênero, medidas corporais/faciais, olhos, cabelo, roupas, calçados, acessórios, URLs, códigos e cores) em outros aplicativos ou motores 3D.'
  );
  lines.push('');
  lines.push('## 1. Identidade, Gênero & Base 3D');
  lines.push('');
  lines.push('| Campo | Valor |');
  lines.push('| :--- | :--- |');
  lines.push(`| **Nome do Personagem / Projeto** | ${projectState.project.name} |`);
  lines.push(`| **Código do Projeto** | \`${projectState.project.id}\` |`);
  lines.push(`| **Gênero do Modelo** | **${genderLabel}** (\`${gender}\`) |`);
  lines.push(`| **Altura Total** | ${fmtNum(mp.height_m)} m (${heightCm} cm) |`);
  lines.push(`| **Família Anatômica** | ${STYLE_FAMILY_LABELS_PT[styleFamily] || styleFamily} (\`${styleFamily}\`) |`);
  lines.push(`| **Estilo de Arte** | \`${projectState.project.art_style}\` |`);
  lines.push(`| **Motor Alvo** | ${projectState.project.target_engine || 'Godot 4.8'} |`);
  lines.push(
    `| **Malha Base 3D** | ${
      customBaseMesh
        ? `Malha Customizada (\`${customBaseMesh.fileName}\`)`
        : `MakeHuman CC0 Oficial (19.158 vértices · 53 ossos) — ${MAKEHUMAN_BASE_REPO_URL}`
    } |`
  );
  lines.push(`| **Cor da Pele** | \`${fmtHex(mp.skin_hex)}\` |`);
  lines.push(
    `| **Roupa Íntima Base** | ${UNDERWEAR_LABELS_PT[mp.underwear_style]} (\`${mp.underwear_style}\`) · Cor \`${fmtHex(mp.underwear_hex)}\` |`
  );
  lines.push(`| **Exportado em (UTC)** | \`${exportedAt}\` |`);
  lines.push('');

  // 2. Eyes & Heterochromia
  lines.push('## 2. Olhos & Heterocromia');
  lines.push('');
  lines.push(
    `- **Heterocromia (1 olho de cada cor):** ${
      hasHeterochromia ? '**Sim** (cores independentes)' : 'Não (mesma cor em ambos os olhos)'
    }`
  );
  lines.push('');
  lines.push('| Olho | Código / Malha | Cor Escolhida | Fonte / URL Base |');
  lines.push('| :--- | :--- | :--- | :--- |');
  lines.push(
    `| **Olho Esquerdo** | \`eye_l\` / \`eye_left_hex\` | \`${fmtHex(mp.eye_left_hex)}\` | ${MAKEHUMAN_BASE_REPO_URL} |`
  );
  lines.push(
    `| **Olho Direito** | \`eye_r\` / \`eye_right_hex\` | \`${fmtHex(mp.eye_right_hex)}\` | ${MAKEHUMAN_BASE_REPO_URL} |`
  );
  lines.push('');

  // 3. Hair / Hairstyle
  lines.push('## 3. Cabelo / Penteado');
  lines.push('');
  if (mhHairAsset) {
    const urls = getAssetUrls(mhHairAsset);
    lines.push('- **Origem:** Asset 3D MakeHuman Community (`.mhclo` + `.obj`)');
    lines.push(`- **Nome:** ${mhHairAsset.title}`);
    lines.push(`- **Código (MakeHuman NID):** \`${mhHairAsset.nid}\``);
    lines.push(`- **Categoria Original:** ${mhHairAsset.parsed.rawCategory || 'Hair'}`);
    lines.push(`- **Autor:** ${mhHairAsset.parsed.author || 'MakeHuman Community'}`);
    lines.push(`- **Licença:** ${mhHairAsset.license}`);
    lines.push(`- **Cor Escolhida:** \`${fmtHex(mhHairAsset.tintHex)}\``);
    lines.push(`- **Cor Original do Asset:** \`${fmtHex(mhHairAsset.parsed.diffuseColorHex)}\``);
    lines.push(
      `- **Modo de Cor:** ${
        mhHairAsset.useOriginalTexture ? 'Textura Original MakeHuman' : 'Cor Personalizada Aplicada'
      }`
    );
    lines.push(`- **URL da Página Oficial:** ${urls.pageUrl}`);
    if (urls.mhcloUrl) lines.push(`- **URL do .mhclo:** ${urls.mhcloUrl}`);
    if (urls.objUrl) lines.push(`- **URL da Malha .obj:** ${urls.objUrl}`);
    if (urls.mhmatUrl) lines.push(`- **URL do Material .mhmat:** ${urls.mhmatUrl}`);
    if (urls.diffuseUrl) lines.push(`- **URL da Textura Difusa:** ${urls.diffuseUrl}`);
    if (urls.thumbUrl) lines.push(`- **URL da Miniatura:** ${urls.thumbUrl}`);
    if (urls.renderUrl) lines.push(`- **URL do Render:** ${urls.renderUrl}`);
  } else {
    lines.push('- **Origem:** Biblioteca Procedural Estilizada do Estúdio');
    lines.push(`- **Nome do Penteado:** ${HAIR_STYLE_LABELS_PT[mp.hair_style] || mp.hair_style}`);
    lines.push(`- **Código do Penteado:** \`${mp.hair_style}\``);
    lines.push(`- **Cor Base Escolhida:** \`${fmtHex(mp.hair_hex)}\``);
    lines.push(`- **Cor da Mecha / Luz:** \`${fmtHex(mp.hair_accent_hex)}\``);
    lines.push(`- **Volume do Cabelo:** ${fmtNum(mp.hair_volume)}`);
  }
  lines.push('');

  // 4. Equipped MakeHuman Community Assets (Clothes, Footwear, Hats, Gloves, Accessories, etc.)
  lines.push('## 4. Roupas, Calçados, Chapéus, Luvas & Acessórios (MakeHuman Community)');
  lines.push('');
  if (equippedMhAssets.length === 0) {
    lines.push(
      '_Nenhuma peça do catálogo MakeHuman Community equipada no momento (usando apenas corpo base / roupa íntima padrão)._'
    );
    lines.push('');
  } else {
    lines.push('### Tabela Resumo de Todos os Assets MakeHuman Equipados');
    lines.push('');
    lines.push('| Slot | Nome | Código (NID) | Cor Escolhida | Modo | Licença | Página Oficial |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const eq of equippedMhAssets) {
      const urls = getAssetUrls(eq);
      const modeLabel = eq.useOriginalTexture ? 'Textura Original' : 'Cor Personalizada';
      lines.push(
        `| ${SLOT_LABELS_PT[eq.slot] || eq.slot} (\`${eq.slot}\`) | ${eq.title} | \`${eq.nid}\` | \`${fmtHex(eq.tintHex)}\` | ${modeLabel} | ${eq.license} | ${urls.pageUrl} |`
      );
    }
    lines.push('');

    if (mhNonHairAssets.length > 0) {
      lines.push('### Detalhes & URLs Completas de Cada Peça');
      lines.push('');
      for (const eq of mhNonHairAssets) {
        const urls = getAssetUrls(eq);
        lines.push(`#### ${SLOT_LABELS_PT[eq.slot] || eq.slot} — ${eq.title} (\`NID: ${eq.nid}\`)`);
        lines.push(`- **Slot:** \`${eq.slot}\` (${SLOT_LABELS_PT[eq.slot] || eq.slot})`);
        lines.push(`- **Código (MakeHuman NID):** \`${eq.nid}\``);
        lines.push(`- **Categoria Original:** ${eq.parsed.rawCategory || eq.slot}`);
        lines.push(`- **Autor:** ${eq.parsed.author || 'MakeHuman Community'}`);
        lines.push(`- **Licença:** ${eq.license}`);
        lines.push(`- **Camada (z_depth):** ${eq.parsed.zDepth}`);
        lines.push(`- **Cor Escolhida:** \`${fmtHex(eq.tintHex)}\``);
        lines.push(`- **Cor Original do Asset:** \`${fmtHex(eq.parsed.diffuseColorHex)}\``);
        lines.push(
          `- **Modo de Cor:** ${
            eq.useOriginalTexture ? 'Textura Original MakeHuman' : 'Cor Personalizada Aplicada'
          }`
        );
        lines.push(`- **URL da Página Oficial:** ${urls.pageUrl}`);
        if (urls.mhcloUrl) lines.push(`- **URL do .mhclo:** ${urls.mhcloUrl}`);
        if (urls.objUrl) lines.push(`- **URL da Malha .obj:** ${urls.objUrl}`);
        if (urls.mhmatUrl) lines.push(`- **URL do Material .mhmat:** ${urls.mhmatUrl}`);
        if (urls.diffuseUrl) lines.push(`- **URL da Textura Difusa:** ${urls.diffuseUrl}`);
        if (urls.thumbUrl) lines.push(`- **URL da Miniatura:** ${urls.thumbUrl}`);
        if (urls.renderUrl) lines.push(`- **URL do Render:** ${urls.renderUrl}`);
        lines.push('');
      }
    }
  }

  // 5. Project Outfit Kits & 3D Accessories (Stages 6 & 7)
  const activeKit = projectState.outfitKits[selectedKitIndex] || projectState.outfitKits[0] || null;
  if (projectState.outfitKits.length > 0 || projectState.accessories.length > 0) {
    lines.push('## 5. Kits de Roupa & Acessórios 3D do Projeto');
    lines.push('');

    if (activeKit) {
      let garments: GarmentPiece[] = [];
      try {
        garments = JSON.parse(activeKit.garments_json || '[]');
      } catch {
        garments = [];
      }
      lines.push(`### Kit de Roupa Selecionado: ${activeKit.kit_name} (\`${activeKit.id}\`)`);
      lines.push('');
      if (garments.length > 0) {
        lines.push('| Peça | Código | Slot | Caimento | Material | Cor Principal | Cor Secundária |');
        lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
        garments.forEach((g, idx) => {
          const gKey = `${activeKit.id}_${idx}`;
          const ov = kitGarmentColors[gKey];
          const pHex = fmtHex(ov?.primary || g.primary_hex);
          const sHex = fmtHex(ov?.secondary || g.secondary_hex);
          lines.push(
            `| ${g.name} | \`${g.id || gKey}\` | \`${g.slot}\` | ${g.fit} | ${g.material} | \`${pHex}\` | \`${sHex}\` |`
          );
        });
        lines.push('');
      }
    }

    if (projectState.accessories.length > 0) {
      lines.push('### Acessórios 3D do Projeto');
      lines.push('');
      lines.push('| Estado | Nome | Código | Categoria | Osso Anexado | Cor Principal | Cor Detalhe |');
      lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
      for (const acc of projectState.accessories) {
        let cfg: { primary_hex?: string; secondary_hex?: string } = {};
        try {
          cfg = JSON.parse(acc.mesh_config_json || '{}');
        } catch {
          cfg = {};
        }
        const ov = accessoryColors[acc.id];
        const pHex = fmtHex(ov?.primary || cfg.primary_hex || '#D4A359');
        const sHex = fmtHex(ov?.secondary || cfg.secondary_hex || '#475569');
        const active = enabledAccessoryIds.has(acc.id);
        lines.push(
          `| ${active ? 'Ativo' : 'Oculto'} | ${acc.name} | \`${acc.id}\` | \`${acc.category}\` | \`${acc.attach_bone}\` | \`${pHex}\` | \`${sHex}\` |`
        );
      }
      lines.push('');
    }
  }

  // 6. Body Measurements
  lines.push('## 6. Medidas do Corpo (Morfologia Completa)');
  lines.push('');
  lines.push('| Medida Corporal | Chave Técnica | Valor |');
  lines.push('| :--- | :--- | :--- |');
  const bodyRows: Array<[string, string, string]> = [
    ['Gênero Anatômico', 'gender', `${genderLabel} (${gender})`],
    ['Altura Total', 'height_m', `${fmtNum(mp.height_m)} m (${heightCm} cm)`],
    ['Musculatura / Definição', 'muscle_definition', fmtNum(mp.muscle_definition)],
    ['Peso / Gordura Corporal', 'body_fat', fmtNum(mp.body_fat)],
    ['Largura dos Ombros', 'shoulder_width', fmtNum(mp.shoulder_width)],
    ['Volume do Tórax', 'chest_volume', fmtNum(mp.chest_volume)],
    ['Peito / Busto', 'bust_volume', fmtNum(mp.bust_volume)],
    ['Largura da Cintura', 'waist_width', fmtNum(mp.waist_width)],
    ['Largura do Quadril', 'hip_width', fmtNum(mp.hip_width)],
    ['Volume dos Glúteos', 'glute_volume', fmtNum(mp.glute_volume)],
    ['Comprimento dos Braços', 'arm_length', fmtNum(mp.arm_length)],
    ['Espessura dos Braços', 'arm_thickness', fmtNum(mp.arm_thickness)],
    ['Comprimento das Pernas', 'leg_length', fmtNum(mp.leg_length)],
    ['Espessura das Pernas', 'leg_thickness', fmtNum(mp.leg_thickness)],
    ['Tamanho das Mãos', 'hand_scale', fmtNum(mp.hand_scale)],
    ['Tamanho dos Pés', 'foot_scale', fmtNum(mp.foot_scale)],
    ['Comprimento do Pescoço', 'neck_length', fmtNum(mp.neck_length)],
    ['Espessura do Pescoço', 'neck_thickness', fmtNum(mp.neck_thickness)],
    ['Postura / Curvatura', 'posture_slouch', fmtNum(mp.posture_slouch)],
  ];
  for (const [label, key, val] of bodyRows) {
    lines.push(`| ${label} | \`${key}\` | ${val} |`);
  }
  lines.push('');

  // 7. Face & Head Measurements
  lines.push('## 7. Medidas do Rosto, Cabeça & Acabamento Facial');
  lines.push('');
  lines.push('| Medida Facial | Chave Técnica | Valor |');
  lines.push('| :--- | :--- | :--- |');
  const faceRows: Array<[string, string, string]> = [
    ['Escala da Cabeça', 'head_scale', fmtNum(mp.head_scale)],
    ['Largura do Rosto', 'face_width', fmtNum(mp.face_width)],
    ['Largura do Maxilar', 'jaw_width', fmtNum(mp.jaw_width)],
    ['Angulosidade do Maxilar', 'jaw_sharpness', fmtNum(mp.jaw_sharpness)],
    ['Comprimento do Queixo', 'chin_length', fmtNum(mp.chin_length)],
    ['Proeminência Maçã do Rosto', 'cheekbone_prominence', fmtNum(mp.cheekbone_prominence)],
    ['Bochecha Funda (Noir)', 'cheek_hollow', fmtNum(mp.cheek_hollow)],
    ['Arcada Superciliar', 'brow_ridge', fmtNum(mp.brow_ridge)],
    ['Tamanho dos Olhos', 'eye_size', fmtNum(mp.eye_size)],
    ['Espaçamento dos Olhos', 'eye_spacing', fmtNum(mp.eye_spacing)],
    ['Inclinação dos Olhos', 'eye_tilt', fmtNum(mp.eye_tilt)],
    ['Comprimento do Nariz', 'nose_length', fmtNum(mp.nose_length)],
    ['Largura do Nariz', 'nose_width', fmtNum(mp.nose_width)],
    ['Ponte Nasal', 'nose_bridge', fmtNum(mp.nose_bridge)],
    ['Largura da Boca', 'mouth_width', fmtNum(mp.mouth_width)],
    ['Volume dos Lábios', 'lip_fullness', fmtNum(mp.lip_fullness)],
    ['Tamanho das Orelhas', 'ear_size', fmtNum(mp.ear_size)],
    ['Orelha Pontuda', 'ear_pointiness', fmtNum(mp.ear_pointiness)],
    ['Barba / Sombreamento Facial', 'facial_hair', fmtNum(mp.facial_hair)],
    ['Delineado dos Olhos', 'eyeliner_intensity', fmtNum(mp.eyeliner_intensity)],
    ['Cicatriz Facial', 'facial_scar', fmtNum(mp.facial_scar)],
    ['Nanquim / Cavidades Noir', 'noir_ink_crevice', fmtNum(mp.noir_ink_crevice)],
  ];
  for (const [label, key, val] of faceRows) {
    lines.push(`| ${label} | \`${key}\` | ${val} |`);
  }
  lines.push('');

  // 8. Expressions, Shader, Lighting & Animations
  lines.push('## 8. Expressões Faciais, Shader, Iluminação & Animações');
  lines.push('');
  lines.push(
    `- **Expressões Faciais:** Piscar \`${fmtNum(expr.blink)}\` · Boca Aberta \`${fmtNum(expr.jaw_open)}\` · Sorriso \`${fmtNum(expr.smile)}\` · Raiva/Tensão \`${fmtNum(expr.frown_anger)}\` · Susto \`${fmtNum(expr.surprise)}\` · Sorriso Irônico \`${fmtNum(expr.sneer)}\``
  );
  lines.push(
    `- **Shader Ativo:** ${activeShader.name} (\`${activeShader.id}\`) · Bandas: \`${shaderUniforms.bands}\` · Contorno: \`${fmtNum(shaderUniforms.outlineThickness, 4)}\` (\`${fmtHex(shaderUniforms.outlineColor)}\`) · Sombra: \`${fmtHex(shaderUniforms.shadowTint)}\` · Rim Light: \`${fmtHex(shaderUniforms.rimColor)}\` (\`${fmtNum(shaderUniforms.rimIntensity)}\`)`
  );
  lines.push(
    `- **Iluminação da Cena:** Azimute \`${sceneLight.azimuthDeg}°\` · Elevação \`${sceneLight.elevationDeg}°\` · Intensidade \`${fmtNum(sceneLight.intensity)}\` · Cor \`${fmtHex(sceneLight.color)}\` · Ambiente \`${fmtNum(sceneLight.ambientIntensity)}\``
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
    if (activeBvhClip.pageUrl) {
      lines.push(`  - **Página Oficial da Pose:** ${activeBvhClip.pageUrl}`);
    }
    if (activeBvhClip.bvhUrl) {
      lines.push(`  - **URL do Arquivo .bvh:** ${activeBvhClip.bvhUrl}`);
    }
  }
  lines.push(
    `- **Clipes Selecionados para Exportação (${exportAnimationIds.length}):** ${
      exportAnimationIds.length > 0
        ? exportAnimationIds.map((c) => `\`${c}\``).join(', ')
        : '_Nenhum_'
    }`
  );
  lines.push('');

  // 9. Machine-Readable JSON Blueprint for Automated Replication
  const machineBlueprint = {
    schema_version: '1.0',
    exported_at: exportedAt,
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
            type: 'makehuman_cc0',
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
        left_hex: fmtHex(mp.eye_left_hex),
        right_hex: fmtHex(mp.eye_right_hex),
      },
      hair: mhHairAsset
        ? {
            source: 'makehuman_community',
            nid: mhHairAsset.nid,
            name: mhHairAsset.title,
            category: mhHairAsset.parsed.rawCategory || 'Hair',
            author: mhHairAsset.parsed.author || 'MakeHuman Community',
            license: mhHairAsset.license,
            chosen_color_hex: fmtHex(mhHairAsset.tintHex),
            original_color_hex: fmtHex(mhHairAsset.parsed.diffuseColorHex),
            use_original_texture: mhHairAsset.useOriginalTexture,
            urls: getAssetUrls(mhHairAsset),
          }
        : {
            source: 'procedural_studio',
            code: mp.hair_style,
            name: HAIR_STYLE_LABELS_PT[mp.hair_style] || mp.hair_style,
            base_color_hex: fmtHex(mp.hair_hex),
            accent_color_hex: fmtHex(mp.hair_accent_hex),
            volume: mp.hair_volume,
          },
    },
    makehuman_assets: equippedMhAssets.map((eq) => ({
      nid: eq.nid,
      name: eq.title,
      slot: eq.slot,
      slot_label_pt: SLOT_LABELS_PT[eq.slot] || eq.slot,
      raw_category: eq.parsed.rawCategory || eq.slot,
      author: eq.parsed.author || 'MakeHuman Community',
      license: eq.license,
      z_depth: eq.parsed.zDepth,
      chosen_color_hex: fmtHex(eq.tintHex),
      original_color_hex: fmtHex(eq.parsed.diffuseColorHex),
      use_original_texture: eq.useOriginalTexture,
      urls: getAssetUrls(eq),
    })),
    project_accessories: projectState.accessories.map((acc) => {
      let cfg: { primary_hex?: string; secondary_hex?: string } = {};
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
      };
    }),
    morphology: { ...mp, gender },
    facial_expressions: expr,
    shader: {
      id: activeShader.id,
      name: activeShader.name,
      uniforms: shaderUniforms,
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

  lines.push('## 9. Dados Estruturados (JSON para Importação Automática)');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(machineBlueprint, null, 2));
  lines.push('```');
  lines.push('');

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
