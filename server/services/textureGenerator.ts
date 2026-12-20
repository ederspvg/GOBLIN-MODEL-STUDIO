import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import type {
  GeneratedTextureRecord,
  ProjectFullState,
  TexturePresetRecord,
} from '../../src/types/character.ts';
import { encodeRgbaPng, hexToRgb } from './pngEncoder.ts';

interface TextureRecipe {
  primaryColor: string;
  secondaryColor: string;
  shadowColor: string;
  accentColor: string;
  inkLineColor: string;
  hatchDensity: number;
  brushRoughness: number;
  weaveScale: number;
  promptSummary: string;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

async function deriveAiTextureRecipe(
  state: ProjectFullState,
  preset: TexturePresetRecord,
  customPrompt?: string
): Promise<TextureRecipe> {
  const prop = state.proportions;
  const facial = prop ? JSON.parse(prop.facial_landmarks_json) : {};
  const kit = state.outfitKits[0];
  const garments = kit ? JSON.parse(kit.garments_json) : [];

  const fallback: TextureRecipe = {
    primaryColor: facial.skin_hex || '#6A8E58',
    secondaryColor: garments[0]?.primary_hex || '#2E3A48',
    shadowColor: preset.id === 'noir_wolf_among_us' ? '#162438' : '#2C2A3B',
    accentColor: garments[0]?.secondary_hex || '#D4A359',
    inkLineColor: '#0A0B0E',
    hatchDensity: preset.id === 'noir_wolf_among_us' ? 18 : preset.id === 'western_handpainted' ? 8 : 0,
    brushRoughness: preset.id === 'realistic_pbr' ? 0.48 : 0.72,
    weaveScale: preset.id === 'realistic_pbr' ? 24 : 12,
    promptSummary: `${preset.prompt_modifier}. ${customPrompt || prop?.ai_description || state.project.name}`,
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return fallback;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const envModel = process.env.GEMINI_VISION_MODEL?.trim();
    const validModels = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
    const model = envModel && validModels.has(envModel) ? envModel : 'gemini-3.5-flash-lite';
    const interaction = await ai.interactions.create(
      {
        model,
        input: `Crie uma receita de síntese de atlas UV para o personagem "${state.project.name}" no estilo "${preset.name}" (${preset.style_tag}).
Descrição anatômica: ${prop?.ai_description || 'Humanoide estilizado'}
Roupas: ${garments.map((g: { name: string; primary_hex: string }) => `${g.name}(${g.primary_hex})`).join(', ') || 'Roupas base'}
Notas extras do usuário: ${customPrompt || 'Nenhuma'}
Retorne um JSON com cores hex harmônicas e parâmetros numéricos de textura.`,
        generation_config: {
          thinking_level: model === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              primaryColor: { type: 'string' },
              secondaryColor: { type: 'string' },
              shadowColor: { type: 'string' },
              accentColor: { type: 'string' },
              inkLineColor: { type: 'string' },
              hatchDensity: { type: 'number' },
              brushRoughness: { type: 'number' },
              weaveScale: { type: 'number' },
              promptSummary: { type: 'string' },
            },
            required: [
              'primaryColor',
              'secondaryColor',
              'shadowColor',
              'accentColor',
              'inkLineColor',
              'hatchDensity',
              'brushRoughness',
              'weaveScale',
              'promptSummary',
            ],
          },
        },
        store: false,
      },
      { timeout: 15_000 }
    );
    const txt = interaction.output_text?.trim();
    if (txt) {
      return JSON.parse(txt) as TextureRecipe;
    }
  } catch {
    // Fallback cleanly to deterministic synthesis when Gemini call is offline
  }

  return fallback;
}

export async function generateTextureMapsForProject(
  state: ProjectFullState,
  preset: TexturePresetRecord,
  targetType: 'character_base' | 'outfit_kit' | 'accessory',
  targetRefId: string,
  customPrompt?: string,
  useAiGuidance = true
): Promise<GeneratedTextureRecord> {
  const recipe = useAiGuidance
    ? await deriveAiTextureRecipe(state, preset, customPrompt)
    : {
        primaryColor: '#6A8E58',
        secondaryColor: '#2E3A48',
        shadowColor: '#162438',
        accentColor: '#D4A359',
        inkLineColor: '#0A0B0E',
        hatchDensity: preset.id === 'noir_wolf_among_us' ? 18 : 6,
        brushRoughness: 0.65,
        weaveScale: 16,
        promptSummary: `${preset.prompt_modifier}. ${customPrompt || ''}`.trim(),
      };

  const size = 256; // Fast, crisp procedural atlas (upscaled cleanly in GPU/Blender)
  const albedo = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(size * size * 4);
  const ink = new Uint8Array(size * size * 4);

  const [pR, pG, pB] = hexToRgb(recipe.primaryColor);
  const [sR, sG, sB] = hexToRgb(recipe.secondaryColor);
  const [shR, shG, shB] = hexToRgb(recipe.shadowColor);
  const [aR, aG, aB] = hexToRgb(recipe.accentColor);
  const [iR, iG, iB] = hexToRgb(recipe.inkLineColor);

  const quantize = preset.id === 'retro_2d_crisp';
  const isNoir = preset.id === 'noir_wolf_among_us';
  const isAnime = preset.id === 'anime_cel';

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;

      // UV quadrants: Top-Left = Skin/Head, Top-Right = Primary Garment, Bottom-Left = Secondary/Pants, Bottom-Right = Trim/Accessories
      let baseR = pR;
      let baseG = pG;
      let baseB = pB;
      if (u >= 0.5 && v < 0.5) {
        baseR = sR;
        baseG = sG;
        baseB = sB;
      } else if (u < 0.5 && v >= 0.5) {
        baseR = Math.round(sR * 0.72 + shR * 0.28);
        baseG = Math.round(sG * 0.72 + shG * 0.28);
        baseB = Math.round(sB * 0.72 + shB * 0.28);
      } else if (u >= 0.5 && v >= 0.5) {
        baseR = aR;
        baseG = aG;
        baseB = aB;
      }

      // Micro-pattern & fold modulation
      const wave = Math.sin(u * Math.PI * recipe.weaveScale) * Math.cos(v * Math.PI * recipe.weaveScale);
      const grain = (hash2d(x, y) - 0.5) * (isAnime ? 4 : 18);
      const foldCrease = Math.abs(Math.sin((u * 3.0 + v * 5.0) * Math.PI));

      // Ink hatching for Noir / Graphic Novel
      const hatchDiag = Math.sin((u + v) * Math.max(8, recipe.hatchDensity) * Math.PI * 2);
      const isInkLine =
        (isNoir && hatchDiag > 0.78 && foldCrease < 0.38) ||
        Math.abs(u - 0.5) < 0.008 ||
        Math.abs(v - 0.5) < 0.008;

      let r = baseR + wave * 8 + grain;
      let g = baseG + wave * 8 + grain;
      let b = baseB + wave * 8 + grain;

      if (isNoir && foldCrease < 0.26) {
        r = r * 0.55 + shR * 0.45;
        g = g * 0.55 + shG * 0.45;
        b = b * 0.55 + shB * 0.45;
      }

      if (isInkLine) {
        r = iR;
        g = iG;
        b = iB;
      }

      if (quantize) {
        r = Math.round(r / 32) * 32;
        g = Math.round(g / 32) * 32;
        b = Math.round(b / 32) * 32;
      }

      albedo[idx] = clampByte(r);
      albedo[idx + 1] = clampByte(g);
      albedo[idx + 2] = clampByte(b);
      albedo[idx + 3] = 255;

      // Tangent-space normal map (neutral 128,128,255 + weave/crease perturbations)
      const nx = clampByte(128 + Math.cos(u * Math.PI * recipe.weaveScale) * 26);
      const ny = clampByte(128 + Math.sin(v * Math.PI * recipe.weaveScale) * 26);
      normal[idx] = nx;
      normal[idx + 1] = ny;
      normal[idx + 2] = 248;
      normal[idx + 3] = 255;

      // Roughness map
      const roughVal = clampByte((recipe.brushRoughness + wave * 0.08 + (isInkLine ? 0.2 : 0)) * 255);
      roughness[idx] = roughVal;
      roughness[idx + 1] = roughVal;
      roughness[idx + 2] = roughVal;
      roughness[idx + 3] = 255;

      // Ink mask map (white background, black ink lines)
      const inkVal = isInkLine ? 12 : 250;
      ink[idx] = inkVal;
      ink[idx + 1] = inkVal;
      ink[idx + 2] = inkVal;
      ink[idx + 3] = 255;
    }
  }

  const texId = `tex_${state.project.id}_${targetType}_${Date.now()}`;
  const texDir = path.resolve(process.cwd(), 'data/textures');
  fs.mkdirSync(texDir, { recursive: true });

  const albedoFile = `${texId}_albedo.png`;
  const normalFile = `${texId}_normal.png`;
  const roughFile = `${texId}_roughness.png`;
  const inkFile = `${texId}_ink.png`;

  fs.writeFileSync(path.join(texDir, albedoFile), encodeRgbaPng(size, size, albedo));
  fs.writeFileSync(path.join(texDir, normalFile), encodeRgbaPng(size, size, normal));
  fs.writeFileSync(path.join(texDir, roughFile), encodeRgbaPng(size, size, roughness));
  fs.writeFileSync(path.join(texDir, inkFile), encodeRgbaPng(size, size, ink));

  return {
    id: texId,
    project_id: state.project.id,
    target_type: targetType,
    target_ref_id: targetRefId,
    preset_id: preset.id,
    albedo_path: `data/textures/${albedoFile}`,
    normal_path: `data/textures/${normalFile}`,
    roughness_path: `data/textures/${roughFile}`,
    ink_line_path: `data/textures/${inkFile}`,
    prompt_used: recipe.promptSummary,
  };
}
