import { GoogleGenAI } from '@google/genai';
import type {
  FacialExpressionWeights,
  MorphologyParams,
  MorphologyPresetRecord,
  StyleFamily,
} from '../../src/types/character.ts';
import {
  clampMorphologyParams,
  DEFAULT_FACIAL_EXPRESSIONS,
  DEFAULT_MORPHOLOGY_PARAMS,
} from '../../src/utils/morphologyDefaults.ts';

export interface GeneratedMorphologyResult {
  preset_name: string;
  style_family: StyleFamily;
  notes: string;
  params: MorphologyParams;
  expressions: FacialExpressionWeights;
}

const VALID_STYLE_FAMILIES = new Set<StyleFamily>([
  'noir_graphic',
  'realistic',
  'cartoon_stylized',
  'anime',
]);

export async function generateMorphologyFromPromptAndImage(opts: {
  prompt: string;
  styleFamilyHint?: string;
  imageBuffer?: Buffer;
  imageMimeType?: string;
  libraryPresets: MorphologyPresetRecord[];
}): Promise<GeneratedMorphologyResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor para gerar morfologia por IA.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  // Compact few-shot reference summary from saved SQLite morphology_presets
  const libraryContext = opts.libraryPresets
    .slice(0, 8)
    .map((p) => {
      let parsed: Partial<MorphologyParams> = {};
      try {
        parsed = JSON.parse(p.params_json);
      } catch {
        parsed = {};
      }
      return `- "${p.name}" [${p.style_family}]: height=${parsed.height_m}, head=${parsed.head_scale}, shoulders=${parsed.shoulder_width}, bust=${parsed.bust_volume}, waist=${parsed.waist_width}, muscle=${parsed.muscle_definition}, fat=${parsed.body_fat}, jawW=${parsed.jaw_width}, jawSharp=${parsed.jaw_sharpness}, eyeSize=${parsed.eye_size}, noseLen=${parsed.nose_length}, hairStyle=${parsed.hair_style}, skin=${parsed.skin_hex}, hair=${parsed.hair_hex}. (${p.description})`;
    })
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      preset_name: { type: 'string' },
      style_family: {
        type: 'string',
        enum: ['noir_graphic', 'realistic', 'cartoon_stylized', 'anime'],
      },
      notes: { type: 'string' },
      params: {
        type: 'object',
        properties: {
          gender: { type: 'string', enum: ['male', 'female'] },
          height_m: { type: 'number' },
          head_scale: { type: 'number' },
          neck_length: { type: 'number' },
          neck_thickness: { type: 'number' },
          shoulder_width: { type: 'number' },
          chest_volume: { type: 'number' },
          bust_volume: { type: 'number' },
          waist_width: { type: 'number' },
          hip_width: { type: 'number' },
          glute_volume: { type: 'number' },
          arm_length: { type: 'number' },
          arm_thickness: { type: 'number' },
          leg_length: { type: 'number' },
          leg_thickness: { type: 'number' },
          hand_scale: { type: 'number' },
          foot_scale: { type: 'number' },
          muscle_definition: { type: 'number' },
          body_fat: { type: 'number' },
          posture_slouch: { type: 'number' },
          face_width: { type: 'number' },
          jaw_width: { type: 'number' },
          jaw_sharpness: { type: 'number' },
          chin_length: { type: 'number' },
          cheekbone_prominence: { type: 'number' },
          cheek_hollow: { type: 'number' },
          brow_ridge: { type: 'number' },
          eye_size: { type: 'number' },
          eye_spacing: { type: 'number' },
          eye_tilt: { type: 'number' },
          nose_length: { type: 'number' },
          nose_width: { type: 'number' },
          nose_bridge: { type: 'number' },
          mouth_width: { type: 'number' },
          lip_fullness: { type: 'number' },
          ear_size: { type: 'number' },
          ear_pointiness: { type: 'number' },
          skin_hex: { type: 'string' },
          hair_hex: { type: 'string' },
          hair_accent_hex: { type: 'string' },
          hair_style: {
            type: 'string',
            enum: [
              'swept_messy',
              'pixie_asymmetric',
              'dreads_bun',
              'spiky_brawler',
              'wavy_shoulder',
              'seiya_spiky',
              'shiryu_long',
              'shun_layered',
              'ikki_sharp',
              'hyoga_bangs',
              'saori_imperial',
              'yusuke_slick',
              'kuwabara_pompadour',
              'kurama_flowing',
              'hiei_flames',
              'botan_ponytail',
              'keiko_bob',
              'cyber_undercut',
              'cyber_bob',
              'runway_sleek',
              'runway_editorial',
              'short_noir',
              'long_strands',
              'punk_locs',
              'bob_gothic',
              'bald',
            ],
          },
          hair_volume: { type: 'number' },
          eye_left_hex: { type: 'string' },
          eye_right_hex: { type: 'string' },
          underwear_hex: { type: 'string' },
          underwear_style: {
            type: 'string',
            enum: ['minimal', 'athletic', 'none'],
          },
          facial_scar: { type: 'number' },
          facial_hair: { type: 'number' },
          eyeliner_intensity: { type: 'number' },
          noir_ink_crevice: { type: 'number' },
        },
        required: [
          'gender',
          'height_m',
          'head_scale',
          'shoulder_width',
          'chest_volume',
          'bust_volume',
          'waist_width',
          'hip_width',
          'muscle_definition',
          'body_fat',
          'jaw_width',
          'jaw_sharpness',
          'brow_ridge',
          'eye_size',
          'nose_length',
          'nose_width',
          'mouth_width',
          'ear_pointiness',
          'skin_hex',
          'hair_hex',
          'hair_style',
          'eye_left_hex',
          'eye_right_hex',
          'noir_ink_crevice',
        ],
      },
      expressions: {
        type: 'object',
        properties: {
          blink: { type: 'number' },
          jaw_open: { type: 'number' },
          smile: { type: 'number' },
          frown_anger: { type: 'number' },
          surprise: { type: 'number' },
          sneer: { type: 'number' },
        },
        required: ['blink', 'jaw_open', 'smile', 'frown_anger', 'surprise', 'sneer'],
      },
    },
    required: ['preset_name', 'style_family', 'notes', 'params', 'expressions'],
  };

  const textPrompt = `Você é o motor de calibração anatômica 3D do Goblin Model Studio (estilo MakeHuman / Conan Exiles adaptado para The Wolf Among Us, Alan Wake, Arcane, Sea of Thieves e Genshin Impact).
Com base na descrição do usuário${opts.imageBuffer ? ' e na imagem de referência anexa' : ''}, gere um esquema completo de deformação anatômica e facial para o molde humanoide orgânico 3D.

Biblioteca de esquemas já calibrados no banco de dados (use como referência de escala):
${libraryContext}

Pedido do usuário: "${opts.prompt || 'Analise fielmente a imagem enviada'}"
${opts.styleFamilyHint ? `Preferência de família de estilo: ${opts.styleFamilyHint}` : ''}

Regras de calibração:
- height_m: 1.35..2.15 (média humana ~1.65..1.85).
- head_scale: ~0.95..1.04 para noir_graphic/realistic, ~1.12..1.25 para cartoon/anime.
- bust_volume: 0.0..0.12 para torso masculino/plano, 0.45..0.85 para silhueta feminina.
- Para noir_graphic (Wolf Among Us / Alan Wake / Arcane): use cheek_hollow 0.45..0.8, jaw_sharpness 0.65..0.95, noir_ink_crevice 0.65..0.9.
- Para heterocromia (ex: olho amarelo), defina eye_left_hex e eye_right_hex diferentes; caso contrário use a mesma cor.
- facial_scar: 0 a 1 (use >0.6 se pedir cicatriz facial/garras).
- Retorne cores hex válidas (#RRGGBB) e notas curtas em português.`;

  const inputParts: Array<
    { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
  > = [];
  if (opts.imageBuffer && opts.imageMimeType) {
    const normalizedMime =
      opts.imageMimeType === 'image/jpg' ? 'image/jpeg' : opts.imageMimeType;
    inputParts.push({
      type: 'image',
      mime_type: normalizedMime,
      data: opts.imageBuffer.toString('base64'),
    });
  }
  inputParts.push({ type: 'text', text: textPrompt });

  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      interaction = await ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: inputParts,
          generation_config: {
            thinking_level: 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
          store: false,
        },
        { timeout: 45_000 }
      );
      break;
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        /timeout|aborted|429|500|502|503|504|ECONNRESET|fetch failed/i.test(msg);
      if (!isTransient || attempt === 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1200));
    }
  }

  const rawText = interaction?.output_text?.trim();
  if (!rawText) {
    throw lastErr instanceof Error
      ? lastErr
      : new Error('A IA não retornou um esquema de morfologia válido.');
  }

  const parsed = JSON.parse(rawText);
  const styleFamily: StyleFamily = VALID_STYLE_FAMILIES.has(parsed.style_family)
    ? parsed.style_family
    : 'noir_graphic';

  const clampedParams = clampMorphologyParams(parsed.params, DEFAULT_MORPHOLOGY_PARAMS);
  const clamp01 = (v: unknown, fb = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fb;
  };
  const expressions: FacialExpressionWeights = {
    blink: clamp01(parsed.expressions?.blink, DEFAULT_FACIAL_EXPRESSIONS.blink),
    jaw_open: clamp01(parsed.expressions?.jaw_open, DEFAULT_FACIAL_EXPRESSIONS.jaw_open),
    smile: clamp01(parsed.expressions?.smile, DEFAULT_FACIAL_EXPRESSIONS.smile),
    frown_anger: clamp01(parsed.expressions?.frown_anger, DEFAULT_FACIAL_EXPRESSIONS.frown_anger),
    surprise: clamp01(parsed.expressions?.surprise, DEFAULT_FACIAL_EXPRESSIONS.surprise),
    sneer: clamp01(parsed.expressions?.sneer, DEFAULT_FACIAL_EXPRESSIONS.sneer),
  };

  return {
    preset_name: String(parsed.preset_name || 'Esquema Gerado por IA').slice(0, 72),
    style_family: styleFamily,
    notes: String(parsed.notes || ''),
    params: clampedParams,
    expressions,
  };
}
