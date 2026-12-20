import type { MorphologyParams, StyleFamily } from '../types/character';

export interface BufferSliceDesc {
  byteOffset: number;
  byteLength: number;
  length: number;
}

export interface MakeHumanBoneMeta {
  index: number;
  name: string;
  mhName: string;
  parentIndex: number;
  jointVerts: number[];
}

export interface MakeHumanTargetData {
  count: number;
  indices: Uint16Array;
  deltas: Int16Array;
}

export interface MakeHumanAssetData {
  vertexCount: number;
  quantScale: number;
  basePositions: Float32Array;
  uvs: Float32Array;
  skinIndices: Uint8Array;
  skinWeights: Uint8Array;
  parts: {
    body: Uint16Array;
    eye_l: Uint16Array;
    eye_r: Uint16Array;
    lashes: Uint16Array;
    teeth: Uint16Array;
  };
  targets: Record<string, MakeHumanTargetData>;
  bones: MakeHumanBoneMeta[];
  landmarks: Record<string, number[]>;
  license: string;
}

interface RawMetaJson {
  vertexCount: number;
  quantScale: number;
  basePositions: BufferSliceDesc;
  uvs: BufferSliceDesc;
  skinIndices: BufferSliceDesc;
  skinWeights: BufferSliceDesc;
  parts: Record<string, BufferSliceDesc>;
  targets: Record<string, { count: number; indices: BufferSliceDesc; deltas: BufferSliceDesc }>;
  bones: MakeHumanBoneMeta[];
  landmarks: Record<string, number[]>;
  license: string;
}

let cachedAssets: MakeHumanAssetData | null = null;
let loadPromise: Promise<MakeHumanAssetData> | null = null;

export function getCachedMakeHumanAssets(): MakeHumanAssetData | null {
  return cachedAssets;
}

export function loadMakeHumanAssets(): Promise<MakeHumanAssetData> {
  if (cachedAssets) return Promise.resolve(cachedAssets);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const [metaRes, binRes, eyeTargetsRes] = await Promise.all([
      fetch('/assets/makehuman/makehuman_cc0_meta.json'),
      fetch('/assets/makehuman/makehuman_cc0_data.bin'),
      fetch('/assets/makehuman/makehuman_cc0_eye_targets.json').catch(() => null),
    ]);
    if (!metaRes.ok || !binRes.ok) {
      throw new Error(`Falha ao carregar malha base CC0 (${metaRes.status}/${binRes.status})`);
    }
    const meta = (await metaRes.json()) as RawMetaJson;
    const buf = await binRes.arrayBuffer();

    const makeF32 = (s: BufferSliceDesc) => new Float32Array(buf, s.byteOffset, s.length);
    const makeU16 = (s: BufferSliceDesc) => new Uint16Array(buf, s.byteOffset, s.length);
    const makeI16 = (s: BufferSliceDesc) => new Int16Array(buf, s.byteOffset, s.length);
    const makeU8 = (s: BufferSliceDesc) => new Uint8Array(buf, s.byteOffset, s.length);

    const targets: Record<string, MakeHumanTargetData> = {};
    for (const [k, t] of Object.entries(meta.targets)) {
      targets[k] = {
        count: t.count,
        indices: makeU16(t.indices),
        deltas: makeI16(t.deltas),
      };
    }

    // Merge official MakeHuman CC0 bilateral eye shape targets (makehuman/data/targets/eyes/*)
    if (eyeTargetsRes && eyeTargetsRes.ok) {
      try {
        const eyePack = (await eyeTargetsRes.json()) as {
          targets?: Record<string, { count: number; indices: number[]; deltas: number[] }>;
        };
        if (eyePack && eyePack.targets) {
          for (const [k, t] of Object.entries(eyePack.targets)) {
            targets[k] = {
              count: t.count,
              indices: new Uint16Array(t.indices),
              deltas: new Int16Array(t.deltas),
            };
          }
        }
      } catch {
        // Non-fatal: base targets still work even if extra eye pack is absent
      }
    }

    const parsed: MakeHumanAssetData = {
      vertexCount: meta.vertexCount,
      quantScale: meta.quantScale,
      basePositions: makeF32(meta.basePositions),
      uvs: makeF32(meta.uvs),
      skinIndices: makeU8(meta.skinIndices),
      skinWeights: makeU8(meta.skinWeights),
      parts: {
        body: makeU16(meta.parts.body),
        eye_l: makeU16(meta.parts.eye_l),
        eye_r: makeU16(meta.parts.eye_r),
        lashes: makeU16(meta.parts.lashes),
        teeth: makeU16(meta.parts.teeth),
      },
      targets,
      bones: meta.bones,
      landmarks: meta.landmarks,
      license: meta.license,
    };

    cachedAssets = parsed;
    return parsed;
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });

  return loadPromise;
}

/**
 * Helper to inject Node-loaded assets during CLI verification tests.
 */
export function setCachedMakeHumanAssetsForTest(assets: MakeHumanAssetData): void {
  cachedAssets = assets;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export interface EvaluatedMakeHumanState {
  positions: Float32Array;
  boneWorldPositions: Array<[number, number, number]>;
  totalHeight: number;
  headBoneWorld: [number, number, number];
  headTopWorld: [number, number, number];
  craniumCenterWorld: [number, number, number];
  craniumRadiusX: number;
  craniumRadiusY: number;
  craniumRadiusZ: number;
  eyeLeftWorld: [number, number, number];
  eyeRightWorld: [number, number, number];
  hipY: number;
  chestY: number;
  waistY: number;
  shoulderHalfW: number;
  isFemaleBody: boolean;
}

/**
 * Applies all curated sculpted MakeHuman CC0 morph targets based on MorphologyParams,
 * normalizes exact character height (height_m) with soles standing at y = 0.000m,
 * and computes auto-fitted world positions for all 53 humanoid bones & cranial landmarks.
 */
export function evaluateMakeHumanMorphology(
  assets: MakeHumanAssetData,
  mp: MorphologyParams,
  styleFamily: StyleFamily
): EvaluatedMakeHumanState {
  const pos = new Float32Array(assets.basePositions);
  const invQuant = 1.0 / assets.quantScale;

  const addTarget = (name: string, weight: number) => {
    if (Math.abs(weight) < 0.002) return;
    const t = assets.targets[name];
    if (!t) return;
    const idx = t.indices;
    const del = t.deltas;
    const s = weight * invQuant;
    for (let i = 0; i < t.count; i++) {
      const vi = idx[i] * 3;
      const di = i * 3;
      pos[vi] += del[di] * s;
      pos[vi + 1] += del[di + 1] * s;
      pos[vi + 2] += del[di + 2] * s;
    }
  };

  const applyBiTarget = (posName: string, negName: string, delta: number, scale = 1.0) => {
    const v = clamp(delta * scale, -1.35, 1.35);
    if (v > 0.002) addTarget(posName, v);
    else if (v < -0.002) addTarget(negName, -v);
  };

  // 1. Gender blend: honor explicit gender toggle (Homem / Mulher), fallback to bust + hip/shoulder heuristic
  const femFromBust = clamp((mp.bust_volume - 0.10) / 0.45, 0, 1);
  const femFromRatio = clamp((mp.hip_width - mp.shoulder_width + 0.14) / 0.36, 0, 1);
  const heuristicFemale = clamp(femFromBust * 0.78 + femFromRatio * 0.22, 0, 1);
  const femaleWeight =
    mp.gender === 'female'
      ? clamp(0.76 + femFromBust * 0.24, 0.74, 1.0)
      : mp.gender === 'male'
        ? clamp(femFromBust * 0.22, 0.0, 0.22)
        : heuristicFemale;
  const maleWeight = 1.0 - femaleWeight;
  const isFemaleBody = mp.gender ? mp.gender === 'female' : femaleWeight >= 0.46;

  addTarget('female', femaleWeight);
  addTarget('male', maleWeight);

  // 2. Macro physique: Muscle definition (0..1, neutral ~0.35) & Body fat (0..1, neutral ~0.22)
  const muscleDelta = (mp.muscle_definition - 0.35) * 1.45;
  applyBiTarget('muscle_max', 'muscle_min', muscleDelta, 1.0);

  const fatDelta = (mp.body_fat - 0.22) * 1.65;
  applyBiTarget('weight_max', 'weight_min', fatDelta, 1.0);

  // 3. Torso, Shoulders, Chest, Bust, Waist, Hips, Glutes
  applyBiTarget('shoulder_wide', 'shoulder_narrow', (mp.shoulder_width - 1.0) * 2.1);
  applyBiTarget('chest_large', 'chest_small', (mp.chest_volume - 1.0) * 1.9);
  if (mp.bust_volume > 0.36) {
    addTarget('bust_large', clamp((mp.bust_volume - 0.36) * 1.6, 0, 1.35));
  } else if (isFemaleBody && mp.bust_volume < 0.32) {
    addTarget('bust_small', clamp((0.32 - mp.bust_volume) * 2.4, 0, 1.0));
  }
  applyBiTarget('waist_wide', 'waist_narrow', (mp.waist_width - 1.0) * 2.2);
  applyBiTarget('hip_wide', 'hip_narrow', (mp.hip_width - 1.0) * 2.0);
  applyBiTarget('glute_large', 'glute_small', (mp.glute_volume - 1.0) * 1.9);

  // 4. Neck & Limbs
  applyBiTarget('neck_long', 'neck_short', (mp.neck_length - 1.0) * 2.2);
  applyBiTarget('neck_thick', 'neck_thin', (mp.neck_thickness - 1.0) * 2.1);
  applyBiTarget('arm_long', 'arm_short', (mp.arm_length - 1.0) * 2.0);
  applyBiTarget('leg_long', 'leg_short', (mp.leg_length - 1.0) * 2.0);
  applyBiTarget('hand_large', 'hand_small', (mp.hand_scale - 1.0) * 2.2);
  applyBiTarget('foot_large', 'foot_small', (mp.foot_scale - 1.0) * 2.2);

  // 4b. Radial Arm & Leg Thickness (works identically on male & female MakeHuman meshes,
  //     and propagates automatically to all barycentric-fitted .mhclo garments!)
  const armThickDelta = clamp((mp.arm_thickness - 1.0) * 1.18, -0.42, 0.62);
  const legThickDelta = clamp((mp.leg_thickness - 1.0) * 1.18, -0.42, 0.62);
  if (Math.abs(armThickDelta) > 0.004 || Math.abs(legThickDelta) > 0.004) {
    const rawBonePos = (name: string): [number, number, number] => {
      const b = assets.bones.find((x) => x.name === name);
      if (!b || !b.jointVerts || b.jointVerts.length === 0) return [0, 0, 0];
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = 0; k < b.jointVerts.length; k++) {
        const vi = b.jointVerts[k] * 3;
        x += pos[vi];
        y += pos[vi + 1];
        z += pos[vi + 2];
      }
      const inv = 1 / b.jointVerts.length;
      return [x * inv, y * inv, z * inv];
    };

    const boneIndexByName = new Map<string, number>();
    for (const b of assets.bones) {
      boneIndexByName.set(b.name, b.index);
    }

    const idxLShoulder = boneIndexByName.get('LeftShoulder') ?? 7;
    const idxLUpperArm = boneIndexByName.get('LeftUpperArm') ?? 8;
    const idxLLowerArm = boneIndexByName.get('LeftLowerArm') ?? 9;
    const idxLHand = boneIndexByName.get('LeftHand') ?? 10;

    const idxRShoulder = boneIndexByName.get('RightShoulder') ?? 26;
    const idxRUpperArm = boneIndexByName.get('RightUpperArm') ?? 27;
    const idxRLowerArm = boneIndexByName.get('RightLowerArm') ?? 28;
    const idxRHand = boneIndexByName.get('RightHand') ?? 29;

    const idxHips = boneIndexByName.get('Hips') ?? 1;
    const idxLUpperLeg = boneIndexByName.get('LeftUpperLeg') ?? 45;
    const idxLLowerLeg = boneIndexByName.get('LeftLowerLeg') ?? 46;
    const idxLFoot = boneIndexByName.get('LeftFoot') ?? 47;
    const idxRUpperLeg = boneIndexByName.get('RightUpperLeg') ?? 49;
    const idxRLowerLeg = boneIndexByName.get('RightLowerLeg') ?? 50;
    const idxRFoot = boneIndexByName.get('RightFoot') ?? 51;

    const pLUpperArm = rawBonePos('LeftUpperArm');
    const pLLowerArm = rawBonePos('LeftLowerArm');
    const pLHand = rawBonePos('LeftHand');
    const pRUpperArm = rawBonePos('RightUpperArm');
    const pRLowerArm = rawBonePos('RightLowerArm');
    const pRHand = rawBonePos('RightHand');

    const pLUpperLeg = rawBonePos('LeftUpperLeg');
    const pLLowerLeg = rawBonePos('LeftLowerLeg');
    const pLFoot = rawBonePos('LeftFoot');
    const pRUpperLeg = rawBonePos('RightUpperLeg');
    const pRLowerLeg = rawBonePos('RightLowerLeg');
    const pRFoot = rawBonePos('RightFoot');

    const projectOnSegment = (
      vx: number,
      vy: number,
      vz: number,
      a: [number, number, number],
      b: [number, number, number]
    ): { px: number; py: number; pz: number; t: number } => {
      const abx = b[0] - a[0];
      const aby = b[1] - a[1];
      const abz = b[2] - a[2];
      const lenSq = abx * abx + aby * aby + abz * abz;
      const t =
        lenSq > 1e-8
          ? clamp(((vx - a[0]) * abx + (vy - a[1]) * aby + (vz - a[2]) * abz) / lenSq, 0, 1)
          : 0;
      return {
        px: a[0] + abx * t,
        py: a[1] + aby * t,
        pz: a[2] + abz * t,
        t,
      };
    };

    const skinIdx = assets.skinIndices;
    const skinW = assets.skinWeights;
    const bodyVerts = assets.parts.body;
    // Deduplicate body vertex indices once so no vertex gets scaled twice
    const visited = new Uint8Array(assets.vertexCount);

    for (let bi = 0; bi < bodyVerts.length; bi++) {
      const vIdx = bodyVerts[bi];
      if (visited[vIdx]) continue;
      visited[vIdx] = 1;

      const s4 = vIdx * 4;
      let wLArmU = 0;
      let wLArmL = 0;
      let wLShoulder = 0;
      let wLHand = 0;
      let wRArmU = 0;
      let wRArmL = 0;
      let wRShoulder = 0;
      let wRHand = 0;
      let wLLegU = 0;
      let wLLegL = 0;
      let wLFoot = 0;
      let wRLegU = 0;
      let wRLegL = 0;
      let wRFoot = 0;
      let wHips = 0;

      for (let k = 0; k < 4; k++) {
        const w = skinW[s4 + k] / 255;
        if (w <= 0.001) continue;
        const bIdx = skinIdx[s4 + k];
        if (bIdx === idxLUpperArm) wLArmU += w;
        else if (bIdx === idxLLowerArm) wLArmL += w;
        else if (bIdx === idxLShoulder) wLShoulder += w;
        else if (bIdx === idxLHand || (bIdx >= 11 && bIdx <= 25)) wLHand += w;
        else if (bIdx === idxRUpperArm) wRArmU += w;
        else if (bIdx === idxRLowerArm) wRArmL += w;
        else if (bIdx === idxRShoulder) wRShoulder += w;
        else if (bIdx === idxRHand || (bIdx >= 30 && bIdx <= 44)) wRHand += w;
        else if (bIdx === idxLUpperLeg) wLLegU += w;
        else if (bIdx === idxLLowerLeg) wLLegL += w;
        else if (bIdx === idxLFoot || bIdx === 48) wLFoot += w;
        else if (bIdx === idxRUpperLeg) wRLegU += w;
        else if (bIdx === idxRLowerLeg) wRLegL += w;
        else if (bIdx === idxRFoot || bIdx === 52) wRFoot += w;
        else if (bIdx === idxHips) wHips += w;
      }

      const vi = vIdx * 3;
      const vx = pos[vi];
      const vy = pos[vi + 1];
      const vz = pos[vi + 2];

      // Arms (Left or Right)
      if (Math.abs(armThickDelta) > 0.004) {
        const leftArmW = wLArmU + wLArmL;
        const rightArmW = wRArmU + wRArmL;
        if (leftArmW > 0.02 || rightArmW > 0.02) {
          const isLeft = leftArmW >= rightArmW;
          const wUpper = isLeft ? wLArmU : wRArmU;
          const wLower = isLeft ? wLArmL : wRArmL;
          const wSh = isLeft ? wLShoulder : wRShoulder;
          const wHd = isLeft ? wLHand : wRHand;
          const armW = wUpper + wLower;
          const pU = isLeft ? pLUpperArm : pRUpperArm;
          const pL = isLeft ? pLLowerArm : pRLowerArm;
          const pH = isLeft ? pLHand : pRHand;

          const projU = projectOnSegment(vx, vy, vz, pU, pL);
          const projL = projectOnSegment(vx, vy, vz, pL, pH);
          const fU = wUpper / Math.max(1e-5, armW);
          const fL = wLower / Math.max(1e-5, armW);
          const px = projU.px * fU + projL.px * fL;
          const py = projU.py * fU + projL.py * fL;
          const pz = projU.pz * fU + projL.pz * fL;

          // Smooth taper at shoulder socket & wrist so hands stay true to hand_scale
          const shoulderFade = clamp(1.0 - wSh * 0.72, 0.28, 1.0);
          const wristFade = clamp(1.0 - wHd * 1.15, 0.0, 1.0);
          const influence = clamp(armW * shoulderFade * wristFade, 0, 1);

          if (influence > 0.01) {
            const kScale = armThickDelta * influence;
            pos[vi] = vx + (vx - px) * kScale;
            pos[vi + 1] = vy + (vy - py) * kScale;
            pos[vi + 2] = vz + (vz - pz) * kScale;
          }
        }
      }

      // Legs (Left or Right)
      if (Math.abs(legThickDelta) > 0.004) {
        const leftLegW = wLLegU + wLLegL;
        const rightLegW = wRLegU + wRLegL;
        if (leftLegW > 0.02 || rightLegW > 0.02) {
          const isLeft = leftLegW >= rightLegW;
          const wUpper = isLeft ? wLLegU : wRLegU;
          const wLower = isLeft ? wLLegL : wRLegL;
          const wFt = isLeft ? wLFoot : wRFoot;
          const legW = wUpper + wLower;
          const pU = isLeft ? pLUpperLeg : pRUpperLeg;
          const pL = isLeft ? pLLowerLeg : pRLowerLeg;
          const pF = isLeft ? pLFoot : pRFoot;

          const projU = projectOnSegment(vx, vy, vz, pU, pL);
          const projL = projectOnSegment(vx, vy, vz, pL, pF);
          const fU = wUpper / Math.max(1e-5, legW);
          const fL = wLower / Math.max(1e-5, legW);
          const px = projU.px * fU + projL.px * fL;
          const py = projU.py * fU + projL.py * fL;
          const pz = projU.pz * fU + projL.pz * fL;

          // Smooth taper into pelvis and ankle so groin & feet stay clean
          const hipFade = clamp(1.0 - wHips * 0.85, 0.15, 1.0);
          const ankleFade = clamp(1.0 - wFt * 1.15, 0.0, 1.0);
          const influence = clamp(legW * hipFade * ankleFade, 0, 1);

          if (influence > 0.01) {
            const kScale = legThickDelta * influence;
            let dx = (vx - px) * kScale;
            const dy = (vy - py) * kScale;
            const dz = (vz - pz) * kScale;

            // Prevent inner thighs from crossing the X=0 sagittal midline when thickening
            if (legThickDelta > 0) {
              const nextX = vx + dx;
              const minClearance = 0.004;
              if (vx > minClearance && nextX < minClearance) {
                dx = minClearance - vx;
              } else if (vx < -minClearance && nextX > -minClearance) {
                dx = -minClearance - vx;
              }
            }

            pos[vi] = vx + dx;
            pos[vi + 1] = vy + dy;
            pos[vi + 2] = vz + dz;
          }
        }
      }
    }
  }

  // 5. Head & Facial Sculpting (plus gentle style-family accent for anime/cartoon)
  const isAnime = styleFamily === 'anime';
  const isCartoon = styleFamily === 'cartoon_stylized';
  const headScaleDelta = (mp.head_scale - 1.0) * 2.1 + (isAnime ? 0.16 : isCartoon ? 0.14 : 0);
  applyBiTarget('head_large', 'head_small', headScaleDelta);
  applyBiTarget('jaw_wide', 'jaw_narrow', (mp.jaw_width - 1.0) * 2.3 + (isAnime ? -0.35 : 0));
  applyBiTarget('chin_prominent', 'chin_receded', (mp.chin_length - 1.0) * 2.1);
  applyBiTarget('cheek_high', 'cheek_low', (mp.cheekbone_prominence - 0.5) * 2.1);
  applyBiTarget('brow_strong', 'brow_soft', (mp.brow_ridge - 0.5) * 1.8);
  applyBiTarget('nose_long', 'nose_short', (mp.nose_length - 1.0) * 2.1 + (isAnime ? -0.32 : 0));
  applyBiTarget('nose_wide', 'nose_narrow', (mp.nose_width - 1.0) * 2.1 + (isAnime ? -0.25 : 0));
  applyBiTarget('eye_large', 'eye_small', (mp.eye_size - 1.0) * 2.2 + (isAnime ? 0.55 : isCartoon ? 0.30 : 0));
  applyBiTarget('eye_tilt_up', 'eye_tilt_down', mp.eye_tilt * 1.5);
  // Official MakeHuman CC0 eye shape targets (eyelids, corners, epicanthus, eyefold, depth, bags, spacing, height)
  applyBiTarget('eye_trans_out', 'eye_trans_in', (mp.eye_spacing - 1.0) * 3.0);
  applyBiTarget('eye_trans_up', 'eye_trans_down', mp.eye_vertical_pos ?? 0, 1.05);
  applyBiTarget('eye_height1_incr', 'eye_height1_decr', mp.eye_opening ?? 0, 1.15);
  applyBiTarget('eye_height2_incr', 'eye_height2_decr', mp.eye_upper_lid ?? 0, 1.15);
  applyBiTarget('eye_height3_incr', 'eye_height3_decr', mp.eye_lower_lid ?? 0, 1.15);
  applyBiTarget('eye_corner1_up', 'eye_corner1_down', mp.eye_outer_corner ?? 0, 1.15);
  applyBiTarget('eye_corner2_up', 'eye_corner2_down', mp.eye_inner_corner ?? 0, 1.15);
  applyBiTarget('eye_epicanthus_in', 'eye_epicanthus_out', mp.eye_epicanthus ?? 0, 1.2);
  applyBiTarget('eye_eyefold_up', 'eye_eyefold_down', mp.eye_fold_height ?? 0, 1.2);
  applyBiTarget('eye_eyefold_convex', 'eye_eyefold_concave', mp.eye_fold_shape ?? 0, 1.15);
  applyBiTarget('eye_push1_out', 'eye_push1_in', mp.eye_depth ?? 0, 1.15);
  if ((mp.eye_bags ?? 0) > 0.01) {
    const bagW = clamp(mp.eye_bags ?? 0, 0, 1.2);
    addTarget('eye_bag_incr', bagW * 1.1);
    addTarget('eye_bag_out', bagW * 0.7);
  }
  applyBiTarget('mouth_wide', 'mouth_narrow', (mp.mouth_width - 1.0) * 2.0);
  applyBiTarget('lip_full', 'lip_thin', (mp.lip_fullness - 1.0) * 2.0);
  applyBiTarget('ear_large', 'ear_small', (mp.ear_size - 1.0) * 2.2);
  if (mp.ear_pointiness > 0.02) {
    // Amplify sculpted pointed ear target so elf/fantasy ears are unmistakably dramatic
    addTarget('ear_pointed', clamp(mp.ear_pointiness * 1.65, 0, 1.85));
  }

  // 6. Scale whole character cleanly to exact mp.height_m & seat soles at y = 0.000m
  const bodyIdx = assets.parts.body;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < bodyIdx.length; i++) {
    const y = pos[bodyIdx[i] * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const curH = Math.max(0.5, maxY - minY);
  const scaleH = clamp(mp.height_m, 1.25, 2.35) / curH;

  for (let i = 0; i < assets.vertexCount; i++) {
    pos[i * 3] *= scaleH;
    pos[i * 3 + 1] = (pos[i * 3 + 1] - minY) * scaleH;
    pos[i * 3 + 2] *= scaleH;
  }

  // 7. Compute exact morphed centroids for all 53 bones & cranial landmarks
  const centroid = (verts: number[]): [number, number, number] => {
    if (!verts || verts.length === 0) return [0, 0, 0];
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < verts.length; i++) {
      const vi = verts[i] * 3;
      x += pos[vi];
      y += pos[vi + 1];
      z += pos[vi + 2];
    }
    const inv = 1 / verts.length;
    return [x * inv, y * inv, z * inv];
  };

  const boneWorldPositions: Array<[number, number, number]> = assets.bones.map((b) => {
    if (b.name === 'Root') return [0, 0, 0];
    return centroid(b.jointVerts);
  });

  const getBonePos = (name: string): [number, number, number] => {
    const b = assets.bones.find((x) => x.name === name);
    return b ? boneWorldPositions[b.index] : [0, 0, 0];
  };

  const headBoneWorld = getBonePos('Head');
  const headTopWorld = centroid(assets.landmarks['joint-head-2']);
  const eyeLeftWorld = centroid(assets.landmarks['joint-l-eye']);
  const eyeRightWorld = centroid(assets.landmarks['joint-r-eye']);
  const hipsPos = getBonePos('Hips');
  const spine1Pos = getBonePos('Spine1');
  const chestPos = getBonePos('Chest');
  const leftUpperArmPos = getBonePos('LeftUpperArm');

  // Measure actual morphed cranium bounding box above eye level for flush hair fitting!
  let cMinX = Infinity, cMaxX = -Infinity;
  let cMinY = Infinity, cMaxY = -Infinity;
  let cMinZ = Infinity, cMaxZ = -Infinity;
  const eyeMidY = (eyeLeftWorld[1] + eyeRightWorld[1]) * 0.5;
  const headCutY = headBoneWorld[1] - 0.02 * scaleH;
  for (let i = 0; i < bodyIdx.length; i++) {
    const vi = bodyIdx[i] * 3;
    const x = pos[vi];
    const y = pos[vi + 1];
    const z = pos[vi + 2];
    if (y >= headCutY && Math.abs(x) < 0.14 * scaleH) {
      if (y > eyeMidY - 0.03 * scaleH) {
        if (x < cMinX) cMinX = x;
        if (x > cMaxX) cMaxX = x;
        if (z < cMinZ) cMinZ = z;
        if (z > cMaxZ) cMaxZ = z;
      }
      if (y < cMinY) cMinY = y;
      if (y > cMaxY) cMaxY = y;
    }
  }

  const craniumRadiusX = Number.isFinite(cMaxX) ? Math.max(0.062, (cMaxX - cMinX) * 0.46) : 0.078 * scaleH;
  const craniumRadiusY = Number.isFinite(cMaxY) ? Math.max(0.085, (cMaxY - eyeMidY) * 0.96) : 0.105 * scaleH;
  const craniumRadiusZ = Number.isFinite(cMaxZ) ? Math.max(0.076, (cMaxZ - cMinZ) * 0.46) : 0.095 * scaleH;
  const craniumCenterWorld: [number, number, number] = [
    0,
    eyeMidY + craniumRadiusY * 0.16,
    Number.isFinite(cMinZ) ? (cMinZ + cMaxZ) * 0.5 - 0.008 * scaleH : headBoneWorld[2] + 0.02,
  ];

  return {
    positions: pos,
    boneWorldPositions,
    totalHeight: mp.height_m,
    headBoneWorld,
    headTopWorld,
    craniumCenterWorld,
    craniumRadiusX,
    craniumRadiusY,
    craniumRadiusZ,
    eyeLeftWorld,
    eyeRightWorld,
    hipY: hipsPos[1],
    waistY: spine1Pos[1],
    chestY: chestPos[1],
    shoulderHalfW: Math.abs(leftUpperArmPos[0]),
    isFemaleBody,
  };
}
