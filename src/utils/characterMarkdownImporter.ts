import type {
  AnimationClipName,
  ArtStyle,
  CharacterGender,
  FacialExpressionWeights,
  MorphologyParams,
  ProjectStudioState,
  SavedMakeHumanAssetRef,
  SceneLightSettings,
  SculptDeltasMap,
  ShaderUniformsConfig,
  StyleFamily,
} from '../types/character.ts';
import {
  clampMorphologyParams,
  DEFAULT_FACIAL_EXPRESSIONS,
  DEFAULT_MORPHOLOGY_PARAMS,
} from './morphologyDefaults.ts';
import { DEFAULT_EYE_IRIS_DISC_PCT, findEyePreset } from './eyeMaterialPacks.ts';

export interface ImportedBlueprintAccessory {
  name: string;
  category: string;
  attach_bone: string;
  enabled: boolean;
  primary_hex: string;
  secondary_hex: string;
  mesh_url: string | null;
}

export interface ParsedCharacterBlueprint {
  name: string;
  art_style: ArtStyle;
  target_shader_id: string;
  target_engine: string;
  style_family: StyleFamily;
  morphology_params: MorphologyParams;
  facial_expressions: FacialExpressionWeights;
  sculpt_deltas: SculptDeltasMap;
  project_accessories: ImportedBlueprintAccessory[];
  studio_state: ProjectStudioState;
  summary: {
    schemaVersion: string;
    gender: CharacterGender;
    heightM: number;
    mhAssetCount: number;
    accessoryCount: number;
    parsedFromJson: boolean;
  };
}

function asObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function asNum(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function asHex(v: unknown, fallback: string): string {
  const s = typeof v === 'string' ? v.trim() : '';
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
}

function extractBlueprintJson(markdown: string): Record<string, unknown> | null {
  const jsonBlocks = Array.from(markdown.matchAll(/```json\s*([\s\S]*?)```/gi));
  // Prefer the block that looks like our character schema (contains morphology_studio or character or makehuman_assets)
  for (let i = jsonBlocks.length - 1; i >= 0; i--) {
    const raw = jsonBlocks[i][1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const obj = asObj(parsed);
      if (obj && (obj.morphology_studio || obj.character || obj.makehuman_assets || obj.schema_version)) {
        return obj;
      }
    } catch {
      // keep trying other blocks
    }
  }
  // If user pasted raw JSON directly
  const trimmed = markdown.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = asObj(JSON.parse(trimmed));
      if (obj && (obj.morphology_studio || obj.character || obj.makehuman_assets)) {
        return obj;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function parseSlotFromText(raw: unknown): string {
  const s = String(raw || '').toLowerCase();
  const allowed = new Set([
    'hair',
    'eyebrows',
    'outerwear',
    'top',
    'bottom',
    'full_outfit',
    'footwear',
    'hat',
    'gloves',
    'facial_hair',
    'underwear',
    'accessory',
  ]);
  if (allowed.has(s)) return s;
  if (s.includes('sobrancelh') || s.includes('eyebrow') || s.includes('brow')) return 'eyebrows';
  if (s.includes('cabelo') || s.includes('hair')) return 'hair';
  if (s.includes('casaco') || s.includes('coat') || s.includes('jacket') || s.includes('outer')) return 'outerwear';
  if (s.includes('calca') || s.includes('calça') || s.includes('pant') || s.includes('trouser') || s.includes('skirt')) return 'bottom';
  if (s.includes('calcado') || s.includes('calçado') || s.includes('shoe') || s.includes('boot')) return 'footwear';
  if (s.includes('barba') || s.includes('beard') || s.includes('facial')) return 'facial_hair';
  if (s.includes('chapeu') || s.includes('chapéu') || s.includes('hat')) return 'hat';
  if (s.includes('luva') || s.includes('glove')) return 'gloves';
  if (s.includes('vestido') || s.includes('dress') || s.includes('suit') || s.includes('full')) return 'full_outfit';
  if (s.includes('camisa') || s.includes('blusa') || s.includes('shirt') || s.includes('top')) return 'top';
  return 'accessory';
}

function parseFallbackFromMarkdownText(markdown: string): ParsedCharacterBlueprint {
  const titleMatch = markdown.match(/^#\s+Ficha Técnica 3D\s+[—-]\s+(.+)$/m) || markdown.match(/^#\s+(.+)$/m);
  const name = (titleMatch?.[1] || 'Personagem Importado (MD)').trim().slice(0, 80);

  const genderLine = markdown.match(/\*\*Gênero:\*\*[^\n]*?(Mulher|Feminino|female|Homem|Masculino|male)/i);
  const isFemale = Boolean(genderLine && /mulher|feminino|female/i.test(genderLine[1]));
  const gender: CharacterGender = isFemale ? 'female' : 'male';

  const heightMatch = markdown.match(/height_m[`*:\s|]+([0-9]+(?:[.,][0-9]+)?)/i) ||
    markdown.match(/\*\*Altura:\*\*[^\n]*?([0-9]+(?:[.,][0-9]+)?)\s*m/i);
  const heightM = heightMatch ? Number(heightMatch[1].replace(',', '.')) : isFemale ? 1.68 : 1.80;

  const skinMatch = markdown.match(/\*\*Cor da Pele:\*\*\s*`?(#[0-9a-fA-F]{6})`?/i);
  const leftEyeMatch = markdown.match(/Olho Esquerdo[^\n]*?(#[0-9a-fA-F]{6})/i);
  const rightEyeMatch = markdown.match(/Olho Direito[^\n]*?(#[0-9a-fA-F]{6})/i);

  // Extract any MakeHuman NIDs mentioned in Markdown tables or bullets
  const seenNids = new Set<number>();
  const assets: SavedMakeHumanAssetRef[] = [];
  const nidRegex = /(?:makehumancommunity\.org\/(?:clothes|hair|node)\/|NID:\s*|nid[`":\s]+)(\d{2,6})/gi;
  let m: RegExpExecArray | null;
  while ((m = nidRegex.exec(markdown)) !== null) {
    const nid = Number(m[1]);
    if (!Number.isInteger(nid) || nid <= 0 || seenNids.has(nid)) continue;
    seenNids.add(nid);
    const context = markdown.slice(Math.max(0, m.index - 180), Math.min(markdown.length, m.index + 240));
    const hexInCtx = context.match(/#[0-9a-fA-F]{6}/)?.[0] || '#FFFFFF';
    const slot = parseSlotFromText(context);
    assets.push({
      nid,
      title: `MakeHuman Asset #${nid}`,
      slot,
      license: 'CC0',
      tintHex: hexInCtx.toUpperCase(),
      useOriginalTexture: hexInCtx.toUpperCase() === '#FFFFFF',
    });
  }

  const mp = clampMorphologyParams({
    ...DEFAULT_MORPHOLOGY_PARAMS,
    gender,
    height_m: Number.isFinite(heightM) ? heightM : 1.78,
    bust_volume: isFemale ? 0.56 : 0.08,
    skin_hex: skinMatch?.[1]?.toUpperCase() || DEFAULT_MORPHOLOGY_PARAMS.skin_hex,
    eye_left_hex: leftEyeMatch?.[1]?.toUpperCase() || DEFAULT_MORPHOLOGY_PARAMS.eye_left_hex,
    eye_right_hex: rightEyeMatch?.[1]?.toUpperCase() || leftEyeMatch?.[1]?.toUpperCase() || DEFAULT_MORPHOLOGY_PARAMS.eye_right_hex,
  });

  return {
    name,
    art_style: 'noir_comic',
    target_shader_id: 'noir_wolf_among_us',
    target_engine: 'godot_4_8',
    style_family: 'noir_graphic',
    morphology_params: mp,
    facial_expressions: { ...DEFAULT_FACIAL_EXPRESSIONS },
    sculpt_deltas: {},
    project_accessories: [],
    studio_state: {
      activeStage: 4,
      equippedMhAssets: assets,
      selectedKitIndex: 0,
      kitGarmentColors: {},
      enabledAccessoryIds: [],
      accessoryColors: {},
      lightingMood: 'studio',
      viewportBrightness: 1.12,
      activeClip: 'Idle_Breathing',
    },
    summary: {
      schemaVersion: 'markdown-fallback',
      gender,
      heightM: mp.height_m,
      mhAssetCount: assets.length,
      accessoryCount: 0,
      parsedFromJson: false,
    },
  };
}

/**
 * Parses a Goblin Model Studio exported `.md` character blueprint (Schema 1.0, 2.0, 2.1, or Markdown fallback)
 * into a complete recreation payload preserving gender, measurements, eyes, MakeHuman clothes/hair + colors,
 * accessories, shader uniforms, scene lighting, and animations.
 */
export function parseCharacterBlueprintMarkdown(markdownText: string): ParsedCharacterBlueprint {
  const trimmed = String(markdownText || '').trim();
  if (!trimmed) {
    throw new Error('O arquivo Markdown está vazio.');
  }

  const json = extractBlueprintJson(trimmed);
  if (!json) {
    return parseFallbackFromMarkdownText(trimmed);
  }

  const character = asObj(json.character) || {};
  const appearance = asObj(json.appearance) || {};
  const eyes = asObj(appearance.eyes) || {};
  const leftEye = asObj(eyes.left) || {};
  const rightEye = asObj(eyes.right) || {};
  const hairObj = asObj(appearance.hair) || {};
  const morphRaw = asObj(json.morphology_studio) || asObj(json.morphology) || {};
  const exprRaw = asObj(json.facial_expressions) || {};
  const shaderObj = asObj(json.godot_noir_shader) || asObj(json.shader) || {};
  const extrasObj = asObj(json.studio_extras) || {};
  const lightRaw = asObj(json.scene_light) || {};
  const animObj = asObj(json.animations) || {};

  // Gender resolution
  const rawGender = String(character.gender || morphRaw.gender || '').toLowerCase();
  const gender: CharacterGender =
    rawGender === 'female' || rawGender === 'mulher'
      ? 'female'
      : rawGender === 'male' || rawGender === 'homem'
        ? 'male'
        : asNum(morphRaw.bust_volume, 0.1) >= 0.36
          ? 'female'
          : 'male';

  // Merge appearance & eye texture packs into morphology params so older 2.0/2.1 schemas restore 100%
  const mergedMorphInput: Record<string, unknown> = {
    ...morphRaw,
    gender,
  };

  if (typeof appearance.skin_hex === 'string') mergedMorphInput.skin_hex = appearance.skin_hex;
  if (typeof appearance.underwear_style === 'string') {
    mergedMorphInput.underwear_style = appearance.underwear_style;
  }
  if (typeof appearance.underwear_hex === 'string') {
    mergedMorphInput.underwear_hex = appearance.underwear_hex;
  }

  // Eye colors + packs + iris disc size
  if (typeof leftEye.hex === 'string') mergedMorphInput.eye_left_hex = leftEye.hex;
  if (typeof rightEye.hex === 'string') mergedMorphInput.eye_right_hex = rightEye.hex;
  if (typeof leftEye.pack === 'string') mergedMorphInput.eye_left_pack = leftEye.pack;
  if (typeof leftEye.texture === 'string') mergedMorphInput.eye_left_texture = leftEye.texture;
  if (typeof rightEye.pack === 'string') mergedMorphInput.eye_right_pack = rightEye.pack;
  if (typeof rightEye.texture === 'string') mergedMorphInput.eye_right_texture = rightEye.texture;
  if (eyes.iris_disc_pct !== undefined) {
    mergedMorphInput.eye_iris_disc_pct = asNum(eyes.iris_disc_pct, DEFAULT_EYE_IRIS_DISC_PCT);
  }
  // Ensure resolved pack/texture exist if specified
  if (typeof mergedMorphInput.eye_left_pack === 'string' && typeof mergedMorphInput.eye_left_texture === 'string') {
    const p = findEyePreset(mergedMorphInput.eye_left_pack, mergedMorphInput.eye_left_texture);
    if (p) {
      mergedMorphInput.eye_left_pack = p.pack;
      mergedMorphInput.eye_left_texture = p.fileName;
    }
  }
  if (typeof mergedMorphInput.eye_right_pack === 'string' && typeof mergedMorphInput.eye_right_texture === 'string') {
    const p = findEyePreset(mergedMorphInput.eye_right_pack, mergedMorphInput.eye_right_texture);
    if (p) {
      mergedMorphInput.eye_right_pack = p.pack;
      mergedMorphInput.eye_right_texture = p.fileName;
    }
  }

  // MakeHuman CC0 eye shape preset & targets
  const eyeShapeObj = asObj(eyes.shape);
  if (eyeShapeObj) {
    if (typeof eyeShapeObj.preset === 'string') mergedMorphInput.eye_shape_preset = eyeShapeObj.preset;
    const eyeShapeKeys = [
      'eye_opening',
      'eye_upper_lid',
      'eye_lower_lid',
      'eye_outer_corner',
      'eye_inner_corner',
      'eye_epicanthus',
      'eye_fold_height',
      'eye_fold_shape',
      'eye_depth',
      'eye_bags',
      'eye_vertical_pos',
    ] as const;
    for (const k of eyeShapeKeys) {
      if (eyeShapeObj[k] !== undefined) {
        mergedMorphInput[k] = asNum(eyeShapeObj[k], 0);
      }
    }
  }

  // Procedural hair fallback info
  if (hairObj.source === 'procedural_studio_preview_only') {
    if (typeof hairObj.code === 'string') mergedMorphInput.hair_style = hairObj.code;
    if (typeof hairObj.base_color_hex === 'string') mergedMorphInput.hair_hex = hairObj.base_color_hex;
    if (typeof hairObj.accent_color_hex === 'string') {
      mergedMorphInput.hair_accent_hex = hairObj.accent_color_hex;
    }
    if (hairObj.volume !== undefined) mergedMorphInput.hair_volume = asNum(hairObj.volume, 1.0);
  }

  const morphologyParams = clampMorphologyParams(mergedMorphInput);

  const facialExpressions: FacialExpressionWeights = {
    blink: Math.max(0, Math.min(1, asNum(exprRaw.blink, DEFAULT_FACIAL_EXPRESSIONS.blink))),
    jaw_open: Math.max(0, Math.min(1, asNum(exprRaw.jaw_open, DEFAULT_FACIAL_EXPRESSIONS.jaw_open))),
    smile: Math.max(0, Math.min(1, asNum(exprRaw.smile, DEFAULT_FACIAL_EXPRESSIONS.smile))),
    frown_anger: Math.max(
      0,
      Math.min(1, asNum(exprRaw.frown_anger, DEFAULT_FACIAL_EXPRESSIONS.frown_anger))
    ),
    brow_tension: Math.max(
      0,
      Math.min(1, asNum(exprRaw.brow_tension, DEFAULT_FACIAL_EXPRESSIONS.brow_tension ?? 0.35))
    ),
    surprise: Math.max(0, Math.min(1, asNum(exprRaw.surprise, DEFAULT_FACIAL_EXPRESSIONS.surprise))),
    sneer: Math.max(0, Math.min(1, asNum(exprRaw.sneer, DEFAULT_FACIAL_EXPRESSIONS.sneer))),
  };

  // MakeHuman equipped clothes, hair, beard, footwear, accessories
  const mhAssets: SavedMakeHumanAssetRef[] = [];
  const seenNids = new Set<number>();
  const rawMhList = Array.isArray(json.makehuman_assets) ? json.makehuman_assets : [];
  for (const item of rawMhList) {
    const o = asObj(item);
    if (!o) continue;
    const nid = Number(o.nid);
    if (!Number.isInteger(nid) || nid <= 0 || seenNids.has(nid)) continue;
    seenNids.add(nid);
    const chosenHex = asHex(o.chosen_color_hex || o.tint_hex || o.color_hex, '#FFFFFF');
    mhAssets.push({
      nid,
      title: String(o.name || o.title || `Asset #${nid}`).trim(),
      slot: parseSlotFromText(o.slot || o.raw_category),
      license: String(o.license || 'CC0'),
      tintHex: chosenHex,
      useOriginalTexture:
        typeof o.use_original_texture === 'boolean' ? o.use_original_texture : true,
    });
  }

  // Also include MakeHuman hair if it appeared under appearance.hair but wasn't listed in makehuman_assets
  if (hairObj.source === 'makehuman_community' && hairObj.nid !== undefined) {
    const hairNid = Number(hairObj.nid);
    if (Number.isInteger(hairNid) && hairNid > 0 && !seenNids.has(hairNid)) {
      seenNids.add(hairNid);
      mhAssets.push({
        nid: hairNid,
        title: String(hairObj.name || `Hair #${hairNid}`).trim(),
        slot: 'hair',
        license: String(hairObj.license || 'CC0'),
        tintHex: asHex(hairObj.chosen_color_hex, '#FFFFFF'),
        useOriginalTexture: true,
      });
    }
  }

  // Project accessories
  const projectAccessories: ImportedBlueprintAccessory[] = [];
  const rawAccList = Array.isArray(json.project_accessories) ? json.project_accessories : [];
  for (const item of rawAccList) {
    const o = asObj(item);
    if (!o) continue;
    const name = String(o.name || '').trim();
    if (!name) continue;
    projectAccessories.push({
      name,
      category: String(o.category || 'weapon'),
      attach_bone: String(o.attach_bone || 'RightHand'),
      enabled: o.enabled !== false,
      primary_hex: asHex(o.primary_hex, '#D4A359'),
      secondary_hex: asHex(o.secondary_hex, '#475569'),
      mesh_url: typeof o.mesh_url === 'string' && o.mesh_url.trim() ? o.mesh_url.trim() : null,
    });
  }

  // Shader uniforms (exact studio_uniforms if present, or mapped back from godot_noir_shader.uniforms)
  let shaderUniforms: ShaderUniformsConfig | undefined;
  const studioUni = asObj(shaderObj.studio_uniforms);
  const godotUni = asObj(shaderObj.uniforms);
  if (studioUni) {
    shaderUniforms = {
      bands: asNum(studioUni.bands, 3),
      outlineThickness: asNum(studioUni.outlineThickness, 2.2),
      outlineColor: asHex(studioUni.outlineColor, '#0A0C10'),
      shadowTint: asHex(studioUni.shadowTint, '#1A2438'),
      rimIntensity: asNum(studioUni.rimIntensity, 0.72),
      rimColor: asHex(studioUni.rimColor, '#E2A04E'),
      hatchDensity: asNum(studioUni.hatchDensity, 14),
      hatchStrength: asNum(studioUni.hatchStrength, 0.24),
      halftoneScale: asNum(studioUni.halftoneScale, 0),
      quantizeSteps: asNum(studioUni.quantizeSteps, 0),
      specularStrength: asNum(studioUni.specularStrength, 0.25),
    };
  } else if (godotUni) {
    shaderUniforms = {
      bands: asNum(godotUni.shadow_bands, 3),
      outlineThickness: asNum(godotUni.outline_thickness_px, 2.2),
      outlineColor: asHex(godotUni.outline_color_hex, '#0A0C10'),
      shadowTint: asHex(godotUni.shadow_tint_hex, '#1A2438'),
      rimIntensity: asNum(godotUni.rim_strength, 0.72),
      rimColor: asHex(godotUni.rim_color_hex, '#E2A04E'),
      hatchDensity: asNum(godotUni.hatch_scale, 14),
      hatchStrength: asNum(godotUni.hatch_strength, 0.24),
      halftoneScale: 0,
      quantizeSteps: 0,
      specularStrength: 0.25,
    };
  }

  // Scene Light
  const sceneLight: SceneLightSettings | undefined =
    lightRaw && Object.keys(lightRaw).length > 0
      ? {
          azimuthDeg: asNum(lightRaw.azimuthDeg, 35),
          elevationDeg: asNum(lightRaw.elevationDeg, 42),
          intensity: asNum(lightRaw.intensity, 1.35),
          color: asHex(lightRaw.color, '#FFF6EA'),
          ambientIntensity: asNum(lightRaw.ambientIntensity, 0.42),
          showLampGizmo: Boolean(lightRaw.showLampGizmo),
        }
      : undefined;

  // Animations
  const activeClip =
    typeof animObj.active_clip === 'string'
      ? (animObj.active_clip as AnimationClipName)
      : 'Idle_Breathing';
  const activeBvh = asObj(animObj.active_makehuman_bvh);
  const activeBvhNid =
    activeBvh && Number.isInteger(Number(activeBvh.nid)) && Number(activeBvh.nid) > 0
      ? Number(activeBvh.nid)
      : null;
  const activeBvhName = activeBvh && typeof activeBvh.name === 'string' ? activeBvh.name : null;
  const exportAnimationIds = Array.isArray(animObj.export_clips)
    ? (animObj.export_clips.filter((c): c is AnimationClipName => typeof c === 'string') as AnimationClipName[])
    : undefined;

  const validArtStyles = new Set<ArtStyle>([
    'realistic',
    'eastern_anime',
    'western_cartoon',
    'noir_comic',
    'chibi_stylized',
  ]);
  const artStyle: ArtStyle = validArtStyles.has(character.art_style as ArtStyle)
    ? (character.art_style as ArtStyle)
    : 'noir_comic';

  const validStyleFamilies = new Set<StyleFamily>([
    'noir_graphic',
    'realistic',
    'cartoon_stylized',
    'anime',
  ]);
  const styleFamily: StyleFamily = validStyleFamilies.has(character.style_family as StyleFamily)
    ? (character.style_family as StyleFamily)
    : 'noir_graphic';

  const kitGarmentColors = (asObj(extrasObj.kit_garment_colors) || {}) as Record<
    string,
    { primary?: string; secondary?: string }
  >;
  const sculptDeltas = (asObj(extrasObj.sculpt_deltas) || {}) as SculptDeltasMap;
  const rawMood = String(extrasObj.lighting_mood || 'studio');
  const lightingMood =
    rawMood === 'clay' || rawMood === 'noir_night' ? rawMood : ('studio' as const);

  const name = String(character.name || 'Personagem Importado (MD)').trim().slice(0, 80);

  return {
    name,
    art_style: artStyle,
    target_shader_id: String(shaderObj.preset_id || 'noir_wolf_among_us'),
    target_engine: String(character.target_engine || 'godot_4_8'),
    style_family: styleFamily,
    morphology_params: morphologyParams,
    facial_expressions: facialExpressions,
    sculpt_deltas: sculptDeltas,
    project_accessories: projectAccessories,
    studio_state: {
      activeStage: 4,
      equippedMhAssets: mhAssets,
      selectedKitIndex: Math.max(0, Math.floor(asNum(extrasObj.selected_kit_index, 0))),
      kitGarmentColors,
      enabledAccessoryIds: [],
      accessoryColors: {},
      shaderUniforms,
      sceneLight,
      lightingMood,
      viewportBrightness: asNum(extrasObj.viewport_brightness, 1.12),
      activeClip,
      activeBvhNid,
      activeBvhName,
      exportAnimationIds,
      lastExportedAt: typeof json.exported_at === 'string' ? json.exported_at : null,
      concludedAt: typeof json.exported_at === 'string' ? json.exported_at : null,
    },
    summary: {
      schemaVersion: String(json.schema_version || '2.0'),
      gender,
      heightM: morphologyParams.height_m,
      mhAssetCount: mhAssets.length,
      accessoryCount: projectAccessories.length,
      parsedFromJson: true,
    },
  };
}
