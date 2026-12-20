import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import type {
  ArtStyle,
  DetectedViewBox,
  FacialLandmarks,
  GarmentPiece,
  SilhouettePoint,
  UnderwearSpec,
} from '../../src/types/character.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Configure a chave em Settings > Secrets para executar o scanner multimodal.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const VALID_VISION_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

function getVisionModel(): string {
  const envModel = process.env.GEMINI_VISION_MODEL?.trim();
  if (envModel && VALID_VISION_MODELS.has(envModel)) {
    return envModel;
  }
  return 'gemini-3.5-flash-lite';
}

async function runVisionJsonInteraction(
  ai: GoogleGenAI,
  mimeType: string,
  base64Data: string,
  prompt: string,
  schema: Record<string, unknown>
): Promise<string> {
  const primaryModel = getVisionModel();
  const candidates = Array.from(
    new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'])
  );
  let lastErr: unknown = null;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const thinkingLevel = model === 'gemini-3.5-flash-lite' ? 'minimal' : 'low';
    const timeoutMs = model === 'gemini-3.5-flash-lite' ? 25_000 : 20_000;
    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: [
            { type: 'image', mime_type: mimeType, data: base64Data },
            { type: 'text', text: prompt },
          ],
          generation_config: {
            thinking_level: thinkingLevel,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
          store: false,
        },
        { timeout: timeoutMs }
      );
      return interaction.output_text?.trim() || '';
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isFallbackable =
        msg.includes('404') ||
        msg.includes('not found') ||
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('timed out') ||
        msg.includes('timeout') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (isFallbackable && i < candidates.length - 1) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export interface BaseSheetScanResult {
  art_style: ArtStyle;
  neutral_bg_hex: string;
  detected_views: DetectedViewBox[];
  head_to_body_ratio: number;
  total_height_m: number;
  shoulder_width_ratio: number;
  chest_depth_ratio: number;
  waist_width_ratio: number;
  hip_width_ratio: number;
  arm_length_ratio: number;
  leg_length_ratio: number;
  hand_scale: number;
  foot_scale: number;
  muscle_volume: number;
  body_fat_volume: number;
  silhouette_profile: SilhouettePoint[];
  facial_landmarks: FacialLandmarks;
  underwear_spec: UnderwearSpec;
  ai_description: string;
}

export interface OutfitKitScanResult {
  kit_name: string;
  neutral_bg_hex: string;
  detected_views: DetectedViewBox[];
  garments: GarmentPiece[];
  style_notes: string;
}

export interface AccessoryScanItem {
  name: string;
  category: 'headgear' | 'eyewear' | 'weapon' | 'bag' | 'cape' | 'jewelry' | 'holster';
  attach_bone: string;
  offset_transform: {
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    scale: number;
  };
  views_3_bounds: {
    front: { width: number; height: number; offsetX: number; offsetY: number };
    side: { depth: number; height: number; offsetZ: number; offsetY: number };
    back: { width: number; height: number; detailNotes: string };
  };
  primary_hex: string;
  secondary_hex: string;
  material: 'metal' | 'leather' | 'cloth' | 'wood' | 'gem';
  shape_archetype: string;
}

export interface AccessoriesSheetScanResult {
  neutral_bg_hex: string;
  detected_views: DetectedViewBox[];
  accessories: AccessoryScanItem[];
}

export async function scanBaseCharacterSheet(
  filePath: string,
  mimeType: string
): Promise<BaseSheetScanResult> {
  const ai = getGeminiClient();
  const base64Data = fs.readFileSync(filePath).toString('base64');

  const schema = {
    type: 'object',
    properties: {
      art_style: {
        type: 'string',
        enum: ['realistic', 'eastern_anime', 'western_cartoon', 'noir_comic', 'chibi_stylized'],
      },
      neutral_bg_hex: { type: 'string' },
      detected_views: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            view: {
              type: 'string',
              enum: ['front', 'side_left', 'side_right', 'back', 'top', 'three_quarter'],
            },
            x: { type: 'number' },
            y: { type: 'number' },
            w: { type: 'number' },
            h: { type: 'number' },
            confidence: { type: 'number' },
          },
          required: ['view', 'x', 'y', 'w', 'h', 'confidence'],
        },
      },
      head_to_body_ratio: { type: 'number' },
      total_height_m: { type: 'number' },
      shoulder_width_ratio: { type: 'number' },
      chest_depth_ratio: { type: 'number' },
      waist_width_ratio: { type: 'number' },
      hip_width_ratio: { type: 'number' },
      arm_length_ratio: { type: 'number' },
      leg_length_ratio: { type: 'number' },
      hand_scale: { type: 'number' },
      foot_scale: { type: 'number' },
      muscle_volume: { type: 'number' },
      body_fat_volume: { type: 'number' },
      silhouette_profile: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            heightNorm: { type: 'number' },
            widthHalf: { type: 'number' },
            depthHalf: { type: 'number' },
            centerZOffset: { type: 'number' },
          },
          required: ['heightNorm', 'widthHalf', 'depthHalf', 'centerZOffset'],
        },
      },
      facial_landmarks: {
        type: 'object',
        properties: {
          eye_size: { type: 'number' },
          eye_spacing: { type: 'number' },
          jaw_sharpness: { type: 'number' },
          nose_length: { type: 'number' },
          ear_pointiness: { type: 'number' },
          brow_ridge: { type: 'number' },
          skin_hex: { type: 'string' },
          hair_hex: { type: 'string' },
          eye_hex: { type: 'string' },
        },
        required: [
          'eye_size',
          'eye_spacing',
          'jaw_sharpness',
          'nose_length',
          'ear_pointiness',
          'brow_ridge',
          'skin_hex',
          'hair_hex',
          'eye_hex',
        ],
      },
      underwear_spec: {
        type: 'object',
        properties: {
          style: {
            type: 'string',
            enum: ['briefs', 'boxers', 'sport_bra_briefs', 'tunic_loincloth'],
          },
          primary_hex: { type: 'string' },
          secondary_hex: { type: 'string' },
          trim_hex: { type: 'string' },
        },
        required: ['style', 'primary_hex', 'secondary_hex', 'trim_hex'],
      },
      ai_description: { type: 'string' },
    },
    required: [
      'art_style',
      'neutral_bg_hex',
      'detected_views',
      'head_to_body_ratio',
      'total_height_m',
      'shoulder_width_ratio',
      'chest_depth_ratio',
      'waist_width_ratio',
      'hip_width_ratio',
      'arm_length_ratio',
      'leg_length_ratio',
      'hand_scale',
      'foot_scale',
      'muscle_volume',
      'body_fat_volume',
      'silhouette_profile',
      'facial_landmarks',
      'underwear_spec',
      'ai_description',
    ],
  };

  const text = await runVisionJsonInteraction(
    ai,
    mimeType,
    base64Data,
    `Analise esta folha de referência anatômica (Character Sheet Base em fundo neutro, com o personagem apenas de roupas de baixo ou anatomia neutra).
1. Identifique a cor hex de fundo neutro e as bounding boxes normalizadas (0..1) de cada vista presente (front, side_left, side_right, back, top).
2. Classifique art_style com precisão: realistic (~7.5-8 cabeças), eastern_anime (~5.5-6.8), western_cartoon (~3.8-5.5 com mãos/pés exagerados), noir_comic (~6.5-7.5 anguloso) ou chibi_stylized (~2.5-3.5).
3. Extraia todas as razões anatômicas (head_to_body_ratio, total_height_m entre 0.9 e 2.2, shoulder_width_ratio, chest_depth_ratio, waist_width_ratio, hip_width_ratio, arm_length_ratio, leg_length_ratio, hand_scale, foot_scale, muscle_volume 0..1, body_fat_volume 0..1).
4. Gere 12 pontos de silhouette_profile (heightNorm de 0.0 até 1.0) descrevendo largura e profundidade relativa do corpo.
5. Extraia facial_landmarks (incluindo ear_pointiness 0..1 para orelhas pontudas/goblin/elfo, skin_hex, hair_hex, eye_hex) e underwear_spec (cores e estilo das roupas de baixo).
6. Escreva ai_description em português claro descrevendo silhueta, proporções e traços.`,
    schema
  );
  if (!text) {
    throw new Error('O scanner Gemini não retornou JSON válido para a folha base.');
  }
  return JSON.parse(text) as BaseSheetScanResult;
}

export async function scanOutfitKitSheet(
  filePath: string,
  mimeType: string,
  kitIndex: number
): Promise<OutfitKitScanResult> {
  const ai = getGeminiClient();
  const base64Data = fs.readFileSync(filePath).toString('base64');

  const schema = {
    type: 'object',
    properties: {
      kit_name: { type: 'string' },
      neutral_bg_hex: { type: 'string' },
      detected_views: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            view: {
              type: 'string',
              enum: ['front', 'side_left', 'side_right', 'back', 'top', 'three_quarter'],
            },
            x: { type: 'number' },
            y: { type: 'number' },
            w: { type: 'number' },
            h: { type: 'number' },
            confidence: { type: 'number' },
          },
          required: ['view', 'x', 'y', 'w', 'h', 'confidence'],
        },
      },
      garments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            slot: {
              type: 'string',
              enum: ['torso', 'outerwear', 'legs', 'footwear', 'gloves', 'belt', 'headwear'],
            },
            fit: {
              type: 'string',
              enum: ['tight', 'regular', 'oversized', 'flared'],
            },
            primary_hex: { type: 'string' },
            secondary_hex: { type: 'string' },
            material: {
              type: 'string',
              enum: ['cloth', 'leather', 'denim', 'metal', 'silk', 'wool'],
            },
            thickness_mm: { type: 'number' },
            fold_intensity: { type: 'number' },
            length_ratio: { type: 'number' },
            collar_style: {
              type: 'string',
              enum: ['none', 'lapel', 'hood', 'turtleneck', 'v_neck'],
            },
          },
          required: [
            'id',
            'name',
            'slot',
            'fit',
            'primary_hex',
            'secondary_hex',
            'material',
            'thickness_mm',
            'fold_intensity',
            'length_ratio',
          ],
        },
      },
      style_notes: { type: 'string' },
    },
    required: ['kit_name', 'neutral_bg_hex', 'detected_views', 'garments', 'style_notes'],
  };

  const text = await runVisionJsonInteraction(
    ai,
    mimeType,
    base64Data,
    `Analise esta folha de Kit de Roupas #${kitIndex} (múltiplas vistas: frente, lado, costas, topo).
Identifique o nome descritivo do conjunto (ex: "Sobretudo Detetive Noir", "Armadura Explorador Goblin"), as vistas detectadas e liste todas as peças de roupa (torso, outerwear, legs, footwear, gloves, belt, headwear) com cores hex, caimento, material, espessura em mm, dobras e comprimento.`,
    schema
  );
  if (!text) {
    throw new Error(`O scanner Gemini não retornou JSON válido para o Kit #${kitIndex}.`);
  }
  return JSON.parse(text) as OutfitKitScanResult;
}

export async function scanAccessoriesSheet(
  filePath: string,
  mimeType: string
): Promise<AccessoriesSheetScanResult> {
  const ai = getGeminiClient();
  const base64Data = fs.readFileSync(filePath).toString('base64');

  const schema = {
    type: 'object',
    properties: {
      neutral_bg_hex: { type: 'string' },
      detected_views: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            view: {
              type: 'string',
              enum: ['front', 'side_left', 'side_right', 'back', 'top', 'three_quarter'],
            },
            x: { type: 'number' },
            y: { type: 'number' },
            w: { type: 'number' },
            h: { type: 'number' },
            confidence: { type: 'number' },
          },
          required: ['view', 'x', 'y', 'w', 'h', 'confidence'],
        },
      },
      accessories: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: {
              type: 'string',
              enum: ['headgear', 'eyewear', 'weapon', 'bag', 'cape', 'jewelry', 'holster'],
            },
            attach_bone: {
              type: 'string',
              enum: ['Head', 'Neck', 'UpperChest', 'Hips', 'LeftHand', 'RightHand', 'LeftShoulder', 'RightShoulder'],
            },
            offset_transform: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
                z: { type: 'number' },
                rx: { type: 'number' },
                ry: { type: 'number' },
                rz: { type: 'number' },
                scale: { type: 'number' },
              },
              required: ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale'],
            },
            views_3_bounds: {
              type: 'object',
              properties: {
                front: {
                  type: 'object',
                  properties: {
                    width: { type: 'number' },
                    height: { type: 'number' },
                    offsetX: { type: 'number' },
                    offsetY: { type: 'number' },
                  },
                  required: ['width', 'height', 'offsetX', 'offsetY'],
                },
                side: {
                  type: 'object',
                  properties: {
                    depth: { type: 'number' },
                    height: { type: 'number' },
                    offsetZ: { type: 'number' },
                    offsetY: { type: 'number' },
                  },
                  required: ['depth', 'height', 'offsetZ', 'offsetY'],
                },
                back: {
                  type: 'object',
                  properties: {
                    width: { type: 'number' },
                    height: { type: 'number' },
                    detailNotes: { type: 'string' },
                  },
                  required: ['width', 'height', 'detailNotes'],
                },
              },
              required: ['front', 'side', 'back'],
            },
            primary_hex: { type: 'string' },
            secondary_hex: { type: 'string' },
            material: {
              type: 'string',
              enum: ['metal', 'leather', 'cloth', 'wood', 'gem'],
            },
            shape_archetype: { type: 'string' },
          },
          required: [
            'name',
            'category',
            'attach_bone',
            'offset_transform',
            'views_3_bounds',
            'primary_hex',
            'secondary_hex',
            'material',
            'shape_archetype',
          ],
        },
      },
    },
    required: ['neutral_bg_hex', 'detected_views', 'accessories'],
  };

  const text = await runVisionJsonInteraction(
    ai,
    mimeType,
    base64Data,
    `Analise esta folha de Acessórios. Ela contém o personagem em pose frontal usando os acessórios para mapeamento de escala/osso + cada acessório isolado em 3 vistas (frente, lado, costas).
Para cada acessório identificado, retorne: nome, categoria, osso de ancoragem (Head, Neck, UpperChest, Hips, LeftHand, RightHand, LeftShoulder, RightShoulder), transform de encaixe relativo ao osso (em metros/radianos), dimensões nas 3 vistas (front/side/back), cores hex, material e arquétipo de forma (ex: fedora_hat, goggles, satchel, dagger, backpack, cape, amulet).`,
    schema
  );
  if (!text) {
    throw new Error('O scanner Gemini não retornou JSON válido para a folha de acessórios.');
  }
  return JSON.parse(text) as AccessoriesSheetScanResult;
}
