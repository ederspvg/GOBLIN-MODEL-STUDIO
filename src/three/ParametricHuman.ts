import * as THREE from 'three';
import type {
  ArtStyle,
  FacialLandmarks,
  ScanProportionsRecord,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  UnderwearSpec,
} from '../types/character';
import { createOutlineMaterial, createStylizedMaterial } from './ShadersGLSL';

export type BonesMap = Record<string, THREE.Bone>;

export interface BuiltCharacterRig {
  rootGroup: THREE.Group;
  skeletonRoot: THREE.Bone;
  bonesMap: BonesMap;
  styledMeshes: Array<{ mesh: THREE.Mesh; baseHex: string; slotTag: string }>;
  outlineMeshes: THREE.Mesh[];
  totalHeight: number;
}

function addStyledPart(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  baseHex: string,
  slotTag: string,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  albedoTex: THREE.Texture | null,
  outlineMat: THREE.ShaderMaterial,
  styledMeshes: BuiltCharacterRig['styledMeshes'],
  outlineMeshes: THREE.Mesh[],
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.Mesh {
  const mat = createStylizedMaterial(preset, uniforms, baseHex, albedoTex);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = slotTag;
  parent.add(mesh);
  styledMeshes.push({ mesh, baseHex, slotTag });

  const outline = new THREE.Mesh(geometry, outlineMat);
  outline.visible = uniforms.outlineThickness > 0.0005;
  mesh.add(outline);
  outlineMeshes.push(outline);

  return mesh;
}

function getStyleModifiers(style: ArtStyle) {
  switch (style) {
    case 'chibi_stylized':
      return { headMul: 1.65, torsoMul: 0.78, limbThick: 1.2 };
    case 'western_cartoon':
      return { headMul: 1.28, torsoMul: 1.08, limbThick: 1.1 };
    case 'eastern_anime':
      return { headMul: 1.05, torsoMul: 0.94, limbThick: 0.88 };
    case 'noir_comic':
      return { headMul: 1.08, torsoMul: 1.02, limbThick: 0.96 };
    default:
      return { headMul: 1.0, torsoMul: 1.0, limbThick: 1.0 };
  }
}

export function buildParametricHuman(
  artStyle: ArtStyle,
  proportions: ScanProportionsRecord | null,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  albedoTex: THREE.Texture | null
): BuiltCharacterRig {
  const p = proportions || {
    head_to_body_ratio: 6.5,
    total_height_m: 1.68,
    shoulder_width_ratio: 1.0,
    chest_depth_ratio: 1.0,
    waist_width_ratio: 0.82,
    hip_width_ratio: 0.92,
    arm_length_ratio: 1.0,
    leg_length_ratio: 1.0,
    hand_scale: 1.0,
    foot_scale: 1.0,
    muscle_volume: 0.5,
    body_fat_volume: 0.25,
    facial_landmarks_json: '{}',
    underwear_spec_json: '{}',
  };

  const facial: FacialLandmarks = {
    eye_size: 1.05,
    eye_spacing: 1.0,
    jaw_sharpness: 0.6,
    nose_length: 1.0,
    ear_pointiness: 0.2,
    brow_ridge: 0.4,
    skin_hex: '#D6A586',
    hair_hex: '#222630',
    eye_hex: '#38BDF8',
    ...(p.facial_landmarks_json ? JSON.parse(p.facial_landmarks_json) : {}),
  };

  const underwear: UnderwearSpec = {
    style: 'boxers',
    primary_hex: '#2D3748',
    secondary_hex: '#475569',
    trim_hex: '#E2E8F0',
    ...(p.underwear_spec_json ? JSON.parse(p.underwear_spec_json) : {}),
  };

  const sm = getStyleModifiers(artStyle);
  const totalH = p.total_height_m || 1.65;
  const legLen = totalH * 0.47 * (p.leg_length_ratio || 1.0);
  const torsoLen = totalH * 0.30 * sm.torsoMul;
  const headRadius = (totalH / Math.max(2.8, p.head_to_body_ratio || 6.5)) * 0.52 * sm.headMul;

  const shW = 0.185 * (p.shoulder_width_ratio || 1.0);
  const waistW = 0.115 * (p.waist_width_ratio || 0.82) * (1 + (p.body_fat_volume || 0) * 0.35);
  const hipW = 0.138 * (p.hip_width_ratio || 0.92);
  const chestD = 0.11 * (p.chest_depth_ratio || 1.0) * (1 + (p.muscle_volume || 0.5) * 0.2);
  const limbScale = sm.limbThick * (1 + (p.muscle_volume || 0.5) * 0.22);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'CharacterRoot';

  const outlineMat = createOutlineMaterial(uniforms);
  const styledMeshes: BuiltCharacterRig['styledMeshes'] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const bonesMap: BonesMap = {};

  const makeBone = (name: string, parent: THREE.Object3D, pos: [number, number, number]) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...pos);
    parent.add(b);
    bonesMap[name] = b;
    return b;
  };

  // Godot 4.8 Humanoid Bone Hierarchy
  const rootBone = makeBone('Root', rootGroup, [0, 0, 0]);
  const hips = makeBone('Hips', rootBone, [0, legLen, 0]);
  const spine = makeBone('Spine', hips, [0, torsoLen * 0.35, 0]);
  const chest = makeBone('Chest', spine, [0, torsoLen * 0.35, 0]);
  const upperChest = makeBone('UpperChest', chest, [0, torsoLen * 0.30, 0]);
  const neck = makeBone('Neck', upperChest, [0, 0.06, 0]);
  const head = makeBone('Head', neck, [0, headRadius * 1.15, 0]);

  // Pelvis + Underwear
  const pelvisGeo = new THREE.CylinderGeometry(waistW * 1.02, hipW * 1.05, torsoLen * 0.38, 16);
  addStyledPart(
    hips,
    pelvisGeo,
    underwear.primary_hex,
    'underwear_pelvis',
    preset,
    uniforms,
    albedoTex,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, torsoLen * 0.14, 0],
    [0, 0, 0],
    [1.04, 1, chestD / 0.12]
  );

  // Underwear trim waistband
  const bandGeo = new THREE.CylinderGeometry(waistW * 1.06, waistW * 1.05, 0.04, 16);
  addStyledPart(
    hips,
    bandGeo,
    underwear.trim_hex,
    'underwear_waistband',
    preset,
    uniforms,
    null,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, torsoLen * 0.31, 0],
    [0, 0, 0],
    [1.04, 1, chestD / 0.12]
  );

  // Waist / Abdomen (skin)
  const abdomenGeo = new THREE.CylinderGeometry(waistW * 1.08, waistW * 0.98, torsoLen * 0.36, 16);
  addStyledPart(
    spine,
    abdomenGeo,
    facial.skin_hex,
    'body_abdomen',
    preset,
    uniforms,
    albedoTex,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, torsoLen * 0.14, 0],
    [0, 0, 0],
    [1, 1, chestD / 0.12]
  );

  // Upper Torso / Ribcage
  const chestGeo = new THREE.CylinderGeometry(shW * 0.92, waistW * 1.08, torsoLen * 0.38, 16);
  addStyledPart(
    chest,
    chestGeo,
    underwear.style === 'sport_bra_briefs' ? underwear.primary_hex : facial.skin_hex,
    'body_chest',
    preset,
    uniforms,
    albedoTex,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, torsoLen * 0.16, 0],
    [0, 0, 0],
    [1, 1, (chestD * 1.15) / 0.12]
  );

  // Neck
  const neckGeo = new THREE.CylinderGeometry(headRadius * 0.36, headRadius * 0.44, 0.11, 12);
  addStyledPart(
    neck,
    neckGeo,
    facial.skin_hex,
    'body_neck',
    preset,
    uniforms,
    albedoTex,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, 0.03, 0]
  );

  // Head Cranium + Jaw
  const headGeo = new THREE.SphereGeometry(headRadius, 20, 16);
  addStyledPart(
    head,
    headGeo,
    facial.skin_hex,
    'body_head',
    preset,
    uniforms,
    albedoTex,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, 0, 0],
    [0, 0, 0],
    [0.92, 1.08, 0.98]
  );

  // Nose
  const noseLen = 0.035 * (facial.nose_length || 1.0) * (headRadius / 0.12);
  const noseGeo = new THREE.ConeGeometry(headRadius * 0.15, noseLen, 8);
  addStyledPart(
    head,
    noseGeo,
    facial.skin_hex,
    'body_nose',
    preset,
    uniforms,
    null,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, -headRadius * 0.05, headRadius * 0.98],
    [Math.PI * 0.45, 0, 0]
  );

  // Eyes
  const eyeR = headRadius * 0.13 * (facial.eye_size || 1.0);
  const eyeGeo = new THREE.SphereGeometry(eyeR, 12, 10);
  for (const s of [-1, 1]) {
    addStyledPart(
      head,
      eyeGeo,
      facial.eye_hex,
      s < 0 ? 'eye_left' : 'eye_right',
      preset,
      uniforms,
      null,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [s * headRadius * 0.34 * (facial.eye_spacing || 1.0), headRadius * 0.12, headRadius * 0.86],
      [0, 0, 0],
      [1, 1.15, 0.55]
    );
  }

  // Stylized / Goblin Ears
  if ((facial.ear_pointiness || 0) > 0.25) {
    const earLen = headRadius * (0.65 + facial.ear_pointiness * 0.95);
    const earGeo = new THREE.ConeGeometry(headRadius * 0.22, earLen, 8);
    for (const s of [-1, 1]) {
      addStyledPart(
        head,
        earGeo,
        facial.skin_hex,
        s < 0 ? 'ear_left' : 'ear_right',
        preset,
        uniforms,
        null,
        outlineMat,
        styledMeshes,
        outlineMeshes,
        [s * (headRadius * 0.88 + earLen * 0.38), headRadius * 0.08, -headRadius * 0.05],
        [0, 0, s * -Math.PI * 0.42]
      );
    }
  }

  // Hair Crown
  const hairGeo = new THREE.SphereGeometry(headRadius * 1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  addStyledPart(
    head,
    hairGeo,
    facial.hair_hex,
    'body_hair',
    preset,
    uniforms,
    null,
    outlineMat,
    styledMeshes,
    outlineMeshes,
    [0, headRadius * 0.12, -headRadius * 0.04],
    [-0.18, 0, 0]
  );

  // Arms (Left / Right)
  const upperArmLen = 0.26 * (p.arm_length_ratio || 1.0);
  const lowerArmLen = 0.24 * (p.arm_length_ratio || 1.0);

  for (const [prefix, s] of [
    ['Left', -1],
    ['Right', 1],
  ] as const) {
    const shoulder = makeBone(`${prefix}Shoulder`, upperChest, [s * (shW * 0.5), 0, 0]);
    const upperArm = makeBone(`${prefix}UpperArm`, shoulder, [s * (shW * 0.52), -0.02, 0]);
    const lowerArm = makeBone(`${prefix}LowerArm`, upperArm, [0, -upperArmLen, 0]);
    const hand = makeBone(`${prefix}Hand`, lowerArm, [0, -lowerArmLen, 0]);

    const uaGeo = new THREE.CapsuleGeometry(0.044 * limbScale, upperArmLen * 0.72, 6, 12);
    addStyledPart(
      upperArm,
      uaGeo,
      facial.skin_hex,
      `${prefix}_upper_arm`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -upperArmLen * 0.5, 0]
    );

    const laGeo = new THREE.CapsuleGeometry(0.036 * limbScale, lowerArmLen * 0.72, 6, 12);
    addStyledPart(
      lowerArm,
      laGeo,
      facial.skin_hex,
      `${prefix}_lower_arm`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -lowerArmLen * 0.5, 0]
    );

    const handGeo = new THREE.BoxGeometry(
      0.045 * (p.hand_scale || 1.0),
      0.09 * (p.hand_scale || 1.0),
      0.065 * (p.hand_scale || 1.0)
    );
    addStyledPart(
      hand,
      handGeo,
      facial.skin_hex,
      `${prefix}_hand`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -0.045 * (p.hand_scale || 1.0), 0]
    );
  }

  // Legs (Left / Right)
  const upperLegLen = legLen * 0.48;
  const lowerLegLen = legLen * 0.46;

  for (const [prefix, s] of [
    ['Left', -1],
    ['Right', 1],
  ] as const) {
    const upperLeg = makeBone(`${prefix}UpperLeg`, hips, [s * hipW * 0.62, -0.03, 0]);
    const lowerLeg = makeBone(`${prefix}LowerLeg`, upperLeg, [0, -upperLegLen, 0]);
    const foot = makeBone(`${prefix}Foot`, lowerLeg, [0, -lowerLegLen, 0]);
    makeBone(`${prefix}Toes`, foot, [0, -0.02, 0.09 * (p.foot_scale || 1.0)]);

    const thighGeo = new THREE.CapsuleGeometry(0.064 * limbScale, upperLegLen * 0.72, 6, 12);
    addStyledPart(
      upperLeg,
      thighGeo,
      underwear.style === 'boxers' ? underwear.primary_hex : facial.skin_hex,
      `${prefix}_upper_leg`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -upperLegLen * 0.48, 0]
    );

    const shinGeo = new THREE.CapsuleGeometry(0.046 * limbScale, lowerLegLen * 0.74, 6, 12);
    addStyledPart(
      lowerLeg,
      shinGeo,
      facial.skin_hex,
      `${prefix}_lower_leg`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -lowerLegLen * 0.48, 0]
    );

    const footGeo = new THREE.BoxGeometry(
      0.082 * (p.foot_scale || 1.0),
      0.055 * (p.foot_scale || 1.0),
      0.19 * (p.foot_scale || 1.0)
    );
    addStyledPart(
      foot,
      footGeo,
      facial.skin_hex,
      `${prefix}_foot`,
      preset,
      uniforms,
      albedoTex,
      outlineMat,
      styledMeshes,
      outlineMeshes,
      [0, -0.03, 0.045 * (p.foot_scale || 1.0)]
    );
  }

  return {
    rootGroup,
    skeletonRoot: rootBone,
    bonesMap,
    styledMeshes,
    outlineMeshes,
    totalHeight: totalH,
  };
}
