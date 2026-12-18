import fs from 'fs';
import path from 'path';
import type {
  AccessoryRecord,
  OutfitKitRecord,
  ProjectRecord,
  RigAnimationRecord,
  ScanProportionsRecord,
  SourceSheetRecord,
} from '../../src/types/character.ts';
import { Repository } from '../db/repository.ts';
import { generateTextureMapsForProject } from './textureGenerator.ts';
import { encodeRgbaPng, hexToRgb } from './pngEncoder.ts';

function drawSheetPng(
  filePath: string,
  bgHex: string,
  silhouetteHex: string,
  accentHex: string,
  panels: number
): void {
  const w = 480;
  const h = 240;
  const rgba = new Uint8Array(w * h * 4);
  const [bR, bG, bB] = hexToRgb(bgHex);
  const [sR, sG, sB] = hexToRgb(silhouetteHex);
  const [aR, aG, aB] = hexToRgb(accentHex);

  const panelW = Math.floor(w / panels);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const localX = (x % panelW) / panelW;
      const localY = y / h;
      const panelIdx = Math.floor(x / panelW);

      let r = bR;
      let g = bG;
      let b = bB;

      // Subtle quadrant divider
      if (x % panelW < 2 && x > 2) {
        r = 180;
        g = 186;
        b = 194;
      } else {
        // Stylized character / item orthographic silhouette per panel
        const cx = 0.5;
        const headDist = Math.hypot((localX - cx) * 1.4, (localY - 0.22) * 1.8);
        const torsoBox =
          Math.abs(localX - cx) < (panelIdx === 1 ? 0.11 : 0.16) &&
          localY > 0.3 &&
          localY < 0.58;
        const legLeft =
          Math.abs(localX - (panelIdx === 1 ? 0.5 : 0.42)) < 0.065 &&
          localY >= 0.58 &&
          localY < 0.88;
        const legRight =
          Math.abs(localX - (panelIdx === 1 ? 0.5 : 0.58)) < 0.065 &&
          localY >= 0.58 &&
          localY < 0.88;
        const earLeft =
          panelIdx !== 1 &&
          localY > 0.18 &&
          localY < 0.25 &&
          localX > 0.24 &&
          localX < 0.38;
        const earRight =
          panelIdx !== 1 &&
          localY > 0.18 &&
          localY < 0.25 &&
          localX > 0.62 &&
          localX < 0.76;

        if (headDist < 0.14 || earLeft || earRight) {
          r = sR;
          g = sG;
          b = sB;
        } else if (torsoBox) {
          r = aR;
          g = aG;
          b = aB;
        } else if (legLeft || legRight) {
          r = Math.round(sR * 0.85);
          g = Math.round(sG * 0.85);
          b = Math.round(sB * 0.85);
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, encodeRgbaPng(w, h, rgba));
}

export function buildDefaultRigAnimations(projectId: string): RigAnimationRecord[] {
  const names: Array<{ clip: RigAnimationRecord['clip_name']; dur: number; loop: number }> = [
    { clip: 'T_Pose', dur: 1.0, loop: 1 },
    { clip: 'Idle_Breathing', dur: 2.4, loop: 1 },
    { clip: 'Walk_Cycle', dur: 1.2, loop: 1 },
    { clip: 'Run_Cycle', dur: 0.75, loop: 1 },
    { clip: 'Jump_Action', dur: 1.1, loop: 0 },
    { clip: 'Talk_Gesture', dur: 2.0, loop: 1 },
    { clip: 'Combat_Ready', dur: 1.6, loop: 1 },
  ];

  return names.map((item) => ({
    id: `anim_${projectId}_${item.clip}`,
    project_id: projectId,
    clip_name: item.clip,
    duration_sec: item.dur,
    fps: 30,
    looping: item.loop,
    keyframes_json: JSON.stringify({
      skeletonStandard: 'godot_4_8_humanoid',
      bonesAnimated: ['Hips', 'Spine', 'Chest', 'Head', 'LeftUpperArm', 'RightUpperArm', 'LeftUpperLeg', 'RightUpperLeg'],
      trackCount: 8,
    }),
  }));
}

export async function createDemoGoblinProject(): Promise<string> {
  const projectId = `proj_goblin_noir_${Date.now()}`;
  const now = new Date().toISOString();

  const project: ProjectRecord = {
    id: projectId,
    name: 'Detetive Grimalkin (Goblin Noir)',
    art_style: 'noir_comic',
    target_shader_id: 'noir_wolf_among_us',
    target_engine: 'godot_4_8',
    created_at: now,
  };
  Repository.createProject(project);

  const uploadDir = path.resolve(process.cwd(), 'data/uploads', projectId);
  const basePath = path.join(uploadDir, 'sheet_base.png');
  const kit1Path = path.join(uploadDir, 'sheet_kit_1.png');
  const kit2Path = path.join(uploadDir, 'sheet_kit_2.png');
  const accPath = path.join(uploadDir, 'sheet_accessories.png');

  drawSheetPng(basePath, '#E4E7EC', '#5E8A4D', '#2D3748', 4);
  drawSheetPng(kit1Path, '#E4E7EC', '#5E8A4D', '#3B4252', 4);
  drawSheetPng(kit2Path, '#E4E7EC', '#5E8A4D', '#7C3E2A', 4);
  drawSheetPng(accPath, '#E4E7EC', '#5E8A4D', '#D4A359', 4);

  const baseViews = JSON.stringify([
    { view: 'front', x: 0.0, y: 0.0, w: 0.25, h: 1.0, confidence: 0.98 },
    { view: 'side_left', x: 0.25, y: 0.0, w: 0.25, h: 1.0, confidence: 0.96 },
    { view: 'back', x: 0.5, y: 0.0, w: 0.25, h: 1.0, confidence: 0.97 },
    { view: 'top', x: 0.75, y: 0.0, w: 0.25, h: 1.0, confidence: 0.92 },
  ]);

  const sheets: SourceSheetRecord[] = [
    {
      id: `sheet_${projectId}_base`,
      project_id: projectId,
      sheet_type: 'base',
      kit_index: 0,
      label: 'Folha Base — Goblin (Roupas de Baixo)',
      file_path: `data/uploads/${projectId}/sheet_base.png`,
      detected_views_json: baseViews,
      neutral_bg_hex: '#E4E7EC',
    },
    {
      id: `sheet_${projectId}_kit1`,
      project_id: projectId,
      sheet_type: 'outfit_kit',
      kit_index: 1,
      label: 'Kit 1 — Sobretudo Detetive Noir',
      file_path: `data/uploads/${projectId}/sheet_kit_1.png`,
      detected_views_json: baseViews,
      neutral_bg_hex: '#E4E7EC',
    },
    {
      id: `sheet_${projectId}_kit2`,
      project_id: projectId,
      sheet_type: 'outfit_kit',
      kit_index: 2,
      label: 'Kit 2 — Colete Alquimista de Campo',
      file_path: `data/uploads/${projectId}/sheet_kit_2.png`,
      detected_views_json: baseViews,
      neutral_bg_hex: '#E4E7EC',
    },
    {
      id: `sheet_${projectId}_acc`,
      project_id: projectId,
      sheet_type: 'accessories',
      kit_index: 0,
      label: 'Folha de Acessórios (Frente + 3 Vistas)',
      file_path: `data/uploads/${projectId}/sheet_accessories.png`,
      detected_views_json: baseViews,
      neutral_bg_hex: '#E4E7EC',
    },
  ];
  sheets.forEach((s) => Repository.upsertSourceSheet(s));

  const proportions: ScanProportionsRecord = {
    id: `prop_${projectId}`,
    project_id: projectId,
    head_to_body_ratio: 5.2,
    total_height_m: 1.42,
    shoulder_width_ratio: 1.18,
    chest_depth_ratio: 0.92,
    waist_width_ratio: 0.78,
    hip_width_ratio: 0.88,
    arm_length_ratio: 1.06,
    leg_length_ratio: 0.86,
    hand_scale: 1.18,
    foot_scale: 1.15,
    muscle_volume: 0.56,
    body_fat_volume: 0.24,
    silhouette_profile_json: JSON.stringify([
      { heightNorm: 0.0, widthHalf: 0.14, depthHalf: 0.18, centerZOffset: 0.04 },
      { heightNorm: 0.18, widthHalf: 0.11, depthHalf: 0.11, centerZOffset: 0.0 },
      { heightNorm: 0.42, widthHalf: 0.17, depthHalf: 0.13, centerZOffset: 0.0 },
      { heightNorm: 0.56, widthHalf: 0.15, depthHalf: 0.12, centerZOffset: 0.0 },
      { heightNorm: 0.72, widthHalf: 0.23, depthHalf: 0.15, centerZOffset: 0.0 },
      { heightNorm: 0.86, widthHalf: 0.15, depthHalf: 0.15, centerZOffset: 0.02 },
      { heightNorm: 1.0, widthHalf: 0.14, depthHalf: 0.14, centerZOffset: 0.02 },
    ]),
    facial_landmarks_json: JSON.stringify({
      eye_size: 1.22,
      eye_spacing: 1.05,
      jaw_sharpness: 0.82,
      nose_length: 1.35,
      ear_pointiness: 0.95,
      brow_ridge: 0.72,
      skin_hex: '#5E8A4D',
      hair_hex: '#1F242D',
      eye_hex: '#F59E0B',
    }),
    underwear_spec_json: JSON.stringify({
      style: 'boxers',
      primary_hex: '#2D3748',
      secondary_hex: '#4A5568',
      trim_hex: '#CBD5E1',
    }),
    ai_description:
      'Goblin urbano esguio no estilo HQ Noir (The Wolf Among Us): orelhas longas e pontiagudas, mãos expressivas, ombros angulosos, pele verde-musgo dessaturada e roupas de baixo em algodão grafite.',
  };
  Repository.upsertScanProportions(proportions);

  const kits: OutfitKitRecord[] = [
    {
      id: `kit_${projectId}_1`,
      project_id: projectId,
      kit_number: 1,
      kit_name: 'Sobretudo Detetive Noir',
      sheet_id: sheets[1].id,
      garments_json: JSON.stringify([
        {
          id: 'g_shirt_1',
          name: 'Camisa Social & Gravata Frouxa',
          slot: 'torso',
          fit: 'regular',
          primary_hex: '#CBD5E1',
          secondary_hex: '#7F1D1D',
          material: 'cloth',
          thickness_mm: 3.5,
          fold_intensity: 0.55,
          length_ratio: 1.0,
          collar_style: 'v_neck',
        },
        {
          id: 'g_coat_1',
          name: 'Sobretudo Trench Noir',
          slot: 'outerwear',
          fit: 'flared',
          primary_hex: '#2B3340',
          secondary_hex: '#161C24',
          material: 'wool',
          thickness_mm: 6.5,
          fold_intensity: 0.78,
          length_ratio: 1.25,
          collar_style: 'lapel',
        },
        {
          id: 'g_pants_1',
          name: 'Calça Alfaiataria Risca de Giz',
          slot: 'legs',
          fit: 'regular',
          primary_hex: '#1F242D',
          secondary_hex: '#374151',
          material: 'cloth',
          thickness_mm: 3.8,
          fold_intensity: 0.48,
          length_ratio: 1.0,
        },
        {
          id: 'g_boots_1',
          name: 'Sapatos Oxford Gastos',
          slot: 'footwear',
          fit: 'tight',
          primary_hex: '#18181B',
          secondary_hex: '#3F3F46',
          material: 'leather',
          thickness_mm: 5.0,
          fold_intensity: 0.2,
          length_ratio: 1.0,
        },
      ]),
      mesh_config_json: JSON.stringify({ dataTransferWeights: true, maskCoveredBodyFaces: true }),
    },
    {
      id: `kit_${projectId}_2`,
      project_id: projectId,
      kit_number: 2,
      kit_name: 'Colete Alquimista de Campo',
      sheet_id: sheets[2].id,
      garments_json: JSON.stringify([
        {
          id: 'g_tunic_2',
          name: 'Túnica de Linho Escuro',
          slot: 'torso',
          fit: 'regular',
          primary_hex: '#475569',
          secondary_hex: '#334155',
          material: 'cloth',
          thickness_mm: 4.0,
          fold_intensity: 0.6,
          length_ratio: 1.0,
        },
        {
          id: 'g_vest_2',
          name: 'Colete de Couro Reforçado',
          slot: 'outerwear',
          fit: 'tight',
          primary_hex: '#7C3E2A',
          secondary_hex: '#D4A359',
          material: 'leather',
          thickness_mm: 7.0,
          fold_intensity: 0.42,
          length_ratio: 0.85,
          collar_style: 'v_neck',
        },
        {
          id: 'g_pants_2',
          name: 'Calça Cargo com Joelheiras',
          slot: 'legs',
          fit: 'oversized',
          primary_hex: '#292524',
          secondary_hex: '#57534E',
          material: 'denim',
          thickness_mm: 5.2,
          fold_intensity: 0.66,
          length_ratio: 1.0,
        },
        {
          id: 'g_boots_2',
          name: 'Botas de Fivela Alta',
          slot: 'footwear',
          fit: 'regular',
          primary_hex: '#451A03',
          secondary_hex: '#B45309',
          material: 'leather',
          thickness_mm: 6.5,
          fold_intensity: 0.35,
          length_ratio: 1.15,
        },
      ]),
      mesh_config_json: JSON.stringify({ dataTransferWeights: true, maskCoveredBodyFaces: true }),
    },
  ];
  kits.forEach((k) => Repository.upsertOutfitKit(k));

  const accessories: AccessoryRecord[] = [
    {
      id: `acc_${projectId}_fedora`,
      project_id: projectId,
      name: 'Chapéu Fedora Amassado',
      category: 'headgear',
      attach_bone: 'Head',
      offset_transform_json: JSON.stringify({ x: 0, y: 0.145, z: 0.01, rx: -0.1, ry: 0, rz: 0.04, scale: 1.05 }),
      views_3_bounds_json: JSON.stringify({
        front: { width: 0.34, height: 0.14, offsetX: 0, offsetY: 0.14 },
        side: { depth: 0.36, height: 0.14, offsetZ: 0.01, offsetY: 0.14 },
        back: { width: 0.34, height: 0.14, detailNotes: 'Fita de cetim bordô atrás da copa' },
      }),
      mesh_config_json: JSON.stringify({
        primary_hex: '#27272A',
        secondary_hex: '#991B1B',
        material: 'cloth',
        shape_archetype: 'fedora_hat',
      }),
    },
    {
      id: `acc_${projectId}_goggles`,
      project_id: projectId,
      name: 'Óculos de Latão na Testa',
      category: 'eyewear',
      attach_bone: 'Head',
      offset_transform_json: JSON.stringify({ x: 0, y: 0.075, z: 0.095, rx: -0.25, ry: 0, rz: 0, scale: 1.0 }),
      views_3_bounds_json: JSON.stringify({
        front: { width: 0.21, height: 0.07, offsetX: 0, offsetY: 0.075 },
        side: { depth: 0.16, height: 0.07, offsetZ: 0.02, offsetY: 0.075 },
        back: { width: 0.19, height: 0.04, detailNotes: 'Alça de couro com fivela traseira' },
      }),
      mesh_config_json: JSON.stringify({
        primary_hex: '#D4A359',
        secondary_hex: '#38BDF8',
        material: 'metal',
        shape_archetype: 'goggles',
      }),
    },
    {
      id: `acc_${projectId}_satchel`,
      project_id: projectId,
      name: 'Bolsa Carteiro de Evidências',
      category: 'bag',
      attach_bone: 'Hips',
      offset_transform_json: JSON.stringify({ x: -0.21, y: -0.04, z: 0.02, rx: 0.05, ry: 0, rz: -0.1, scale: 1.0 }),
      views_3_bounds_json: JSON.stringify({
        front: { width: 0.12, height: 0.24, offsetX: -0.21, offsetY: -0.04 },
        side: { depth: 0.26, height: 0.24, offsetZ: 0.02, offsetY: -0.04 },
        back: { width: 0.12, height: 0.24, detailNotes: 'Alça transversal cruzando o peito' },
      }),
      mesh_config_json: JSON.stringify({
        primary_hex: '#5C3A21',
        secondary_hex: '#D97706',
        material: 'leather',
        shape_archetype: 'satchel',
      }),
    },
    {
      id: `acc_${projectId}_dagger`,
      project_id: projectId,
      name: 'Adaga Rúnica Noir',
      category: 'weapon',
      attach_bone: 'RightHand',
      offset_transform_json: JSON.stringify({ x: 0.02, y: -0.04, z: 0.06, rx: 1.55, ry: 0, rz: 0, scale: 1.0 }),
      views_3_bounds_json: JSON.stringify({
        front: { width: 0.08, height: 0.36, offsetX: 0, offsetY: 0 },
        side: { depth: 0.05, height: 0.36, offsetZ: 0.04, offsetY: 0 },
        back: { width: 0.08, height: 0.36, detailNotes: 'Pomo gravado em latão e empunhadura enrolada' },
      }),
      mesh_config_json: JSON.stringify({
        primary_hex: '#94A3B8',
        secondary_hex: '#B45309',
        material: 'metal',
        shape_archetype: 'dagger',
      }),
    },
  ];
  Repository.replaceAccessories(projectId, accessories);

  const anims = buildDefaultRigAnimations(projectId);
  Repository.replaceRigAnimations(projectId, anims);

  const fullState = Repository.getProjectFullState(projectId);
  const preset = Repository.getTexturePreset('noir_wolf_among_us');
  if (fullState && preset) {
    const tex = await generateTextureMapsForProject(
      fullState,
      preset,
      'character_base',
      projectId,
      'Noir Goblin Detective UV Atlas',
      false
    );
    Repository.insertGeneratedTexture(tex);
  }

  return projectId;
}
