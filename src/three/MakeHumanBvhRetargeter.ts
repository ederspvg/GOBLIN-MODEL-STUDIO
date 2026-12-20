import * as THREE from 'three';
import type { BonesMap } from './ParametricHuman';

export interface ParsedBvhBone {
  name: string;
  parentIndex: number;
  offset: [number, number, number];
  channels: string[];
  channelOffset: number;
}

export interface ParsedBvhClip {
  id: string;
  name: string;
  source: 'makehuman_catalog' | 'custom_upload';
  nid?: number;
  license?: string;
  author?: string;
  pageUrl?: string;
  bvhUrl?: string;
  bones: ParsedBvhBone[];
  frameCount: number;
  frameTime: number;
  frames: Float32Array[]; // each frame has totalChannels floats
  totalChannels: number;
  isMakeHumanRig: boolean;
  isStaticPose: boolean;
  rootRestY: number;
  unitScaleToMeters: number;
}

const DEG2RAD = Math.PI / 180;

// Pre-allocated scratch math helpers (zero GC inside animation tick!)
const _tmpQuat = new THREE.Quaternion();
const _qInterp1 = new THREE.Quaternion();
const _axisQuat = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

/**
 * Exact MakeHuman Default Rig (163-bone) -> 53-bone Godot/Game-Engine bone mapping!
 * Multi-segment MakeHuman bones (e.g. upperarm01 + upperarm02) are cleanly composed
 * via quaternion multiplication onto the single target game bone.
 * Also supports CMU Mocap & Mixamo BVH bone names seamlessly!
 */
const BVH_TO_GAME_BONE_MAP: Record<string, string> = {
  // Root & Hips
  root: 'Hips',
  hips: 'Hips',
  pelvis: 'Hips',
  'mixamorig:hips': 'Hips',

  // Spine chain (MakeHuman spine05=lumbar -> spine01=upper chest)
  spine05: 'Spine',
  spine04: 'Spine',
  spine03: 'Spine1',
  spine02: 'Spine1',
  spine01: 'Chest',
  lowerback: 'Spine',
  spine: 'Spine',
  spine1: 'Spine1',
  spine2: 'Chest',
  chest: 'Chest',
  upperchest: 'Chest',
  'mixamorig:spine': 'Spine',
  'mixamorig:spine1': 'Spine1',
  'mixamorig:spine2': 'Chest',

  // Neck & Head
  neck01: 'Neck',
  neck02: 'Neck',
  neck03: 'Neck',
  neck: 'Neck',
  neck1: 'Neck',
  head: 'Head',
  'mixamorig:neck': 'Neck',
  'mixamorig:head': 'Head',

  // Left Arm chain
  'clavicle.l': 'LeftShoulder',
  leftshoulder: 'LeftShoulder',
  lcollar: 'LeftShoulder',
  'mixamorig:leftshoulder': 'LeftShoulder',
  'shoulder01.l': 'LeftUpperArm',
  'upperarm01.l': 'LeftUpperArm',
  'upperarm02.l': 'LeftUpperArm',
  leftarm: 'LeftUpperArm',
  leftupperarm: 'LeftUpperArm',
  lshldr: 'LeftUpperArm',
  'mixamorig:leftarm': 'LeftUpperArm',
  'lowerarm01.l': 'LeftLowerArm',
  'lowerarm02.l': 'LeftLowerArm',
  leftforearm: 'LeftLowerArm',
  leftlowerarm: 'LeftLowerArm',
  lforearm: 'LeftLowerArm',
  'mixamorig:leftforearm': 'LeftLowerArm',
  'wrist.l': 'LeftHand',
  lefthand: 'LeftHand',
  lhand: 'LeftHand',
  'mixamorig:lefthand': 'LeftHand',

  // Right Arm chain
  'clavicle.r': 'RightShoulder',
  rightshoulder: 'RightShoulder',
  rcollar: 'RightShoulder',
  'mixamorig:rightshoulder': 'RightShoulder',
  'shoulder01.r': 'RightUpperArm',
  'upperarm01.r': 'RightUpperArm',
  'upperarm02.r': 'RightUpperArm',
  rightarm: 'RightUpperArm',
  rightupperarm: 'RightUpperArm',
  rshldr: 'RightUpperArm',
  'mixamorig:rightarm': 'RightUpperArm',
  'lowerarm01.r': 'RightLowerArm',
  'lowerarm02.r': 'RightLowerArm',
  rightforearm: 'RightLowerArm',
  rightlowerarm: 'RightLowerArm',
  rforearm: 'RightLowerArm',
  'mixamorig:rightforearm': 'RightLowerArm',
  'wrist.r': 'RightHand',
  righthand: 'RightHand',
  rhand: 'RightHand',
  'mixamorig:righthand': 'RightHand',

  // Left Leg chain
  'upperleg01.l': 'LeftUpperLeg',
  'upperleg02.l': 'LeftUpperLeg',
  leftupleg: 'LeftUpperLeg',
  leftupperleg: 'LeftUpperLeg',
  lthigh: 'LeftUpperLeg',
  'mixamorig:leftupleg': 'LeftUpperLeg',
  'lowerleg01.l': 'LeftLowerLeg',
  'lowerleg02.l': 'LeftLowerLeg',
  leftleg: 'LeftLowerLeg',
  leftlowerleg: 'LeftLowerLeg',
  lshin: 'LeftLowerLeg',
  'mixamorig:leftleg': 'LeftLowerLeg',
  'foot.l': 'LeftFoot',
  leftfoot: 'LeftFoot',
  lfoot: 'LeftFoot',
  'mixamorig:leftfoot': 'LeftFoot',
  'toe1-1.l': 'LeftToeBase',
  'toe2-1.l': 'LeftToeBase',
  lefttoebase: 'LeftToeBase',
  ltoe: 'LeftToeBase',
  'mixamorig:lefttoebase': 'LeftToeBase',

  // Right Leg chain
  'upperleg01.r': 'RightUpperLeg',
  'upperleg02.r': 'RightUpperLeg',
  rightupleg: 'RightUpperLeg',
  rightupperleg: 'RightUpperLeg',
  rthigh: 'RightUpperLeg',
  'mixamorig:rightupleg': 'RightUpperLeg',
  'lowerleg01.r': 'RightLowerLeg',
  'lowerleg02.r': 'RightLowerLeg',
  rightleg: 'RightLowerLeg',
  rightlowerleg: 'RightLowerLeg',
  rshin: 'RightLowerLeg',
  'mixamorig:rightleg': 'RightLowerLeg',
  'foot.r': 'RightFoot',
  rightfoot: 'RightFoot',
  rfoot: 'RightFoot',
  'mixamorig:rightfoot': 'RightFoot',
  'toe1-1.r': 'RightToeBase',
  'toe2-1.r': 'RightToeBase',
  righttoebase: 'RightToeBase',
  rtoe: 'RightToeBase',
  'mixamorig:righttoebase': 'RightToeBase',
};

// Map MakeHuman fingers (finger1=Thumb .. finger5=Pinky) dynamically
const MH_FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const;

function resolveTargetGameBoneName(rawName: string): string | null {
  const lower = rawName.trim().toLowerCase();
  if (BVH_TO_GAME_BONE_MAP[lower]) return BVH_TO_GAME_BONE_MAP[lower];

  // MakeHuman fingers: finger1-1.l .. finger5-3.r
  const m = /^finger([1-5])-([1-3])\.(l|r)$/.exec(lower);
  if (m) {
    const fIdx = Number(m[1]) - 1;
    const seg = m[2];
    const side = m[3] === 'l' ? 'Left' : 'Right';
    return `${side}${MH_FINGER_NAMES[fIdx]}${seg}`;
  }

  // Direct Game-Engine / Mixamo finger names
  const clean = lower.replace(/^mixamorig:/, '');
  const fMatch = /^(left|right)(hand)?(thumb|index|middle|ring|pinky)([1-3])$/.exec(clean);
  if (fMatch) {
    const side = fMatch[1] === 'left' ? 'Left' : 'Right';
    const finger = fMatch[3][0].toUpperCase() + fMatch[3].slice(1);
    return `${side}${finger}${fMatch[4]}`;
  }

  return null;
}

/**
 * Parses a standard or MakeHuman Community .bvh text file into a fast, zero-GC playback structure.
 */
export function parseBvhText(
  bvhText: string,
  meta: {
    id: string;
    name: string;
    source: 'makehuman_catalog' | 'custom_upload';
    nid?: number;
    license?: string;
    author?: string;
    pageUrl?: string;
    bvhUrl?: string;
  }
): ParsedBvhClip {
  const lines = bvhText.replace(/\r\n/g, '\n').split('\n');
  const bones: ParsedBvhBone[] = [];
  const stack: number[] = [];
  let inEndSite = false;
  let totalChannels = 0;
  let motionStartIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line === 'MOTION') {
      motionStartIdx = i + 1;
      break;
    }

    if (line.startsWith('ROOT ') || line.startsWith('JOINT ')) {
      const name = line.slice(line.indexOf(' ') + 1).trim();
      const parentIndex = stack.length > 0 ? stack[stack.length - 1] : -1;
      const idx = bones.length;
      bones.push({
        name,
        parentIndex,
        offset: [0, 0, 0],
        channels: [],
        channelOffset: totalChannels,
      });
      stack.push(idx);
      inEndSite = false;
    } else if (line.startsWith('End Site')) {
      inEndSite = true;
      stack.push(-2);
    } else if (line === '}') {
      const popped = stack.pop();
      if (popped === -2) inEndSite = false;
    } else if (line.startsWith('OFFSET ') && !inEndSite && stack.length > 0) {
      const idx = stack[stack.length - 1];
      if (idx >= 0) {
        const parts = line.split(/\s+/);
        bones[idx].offset = [
          parseFloat(parts[1]) || 0,
          parseFloat(parts[2]) || 0,
          parseFloat(parts[3]) || 0,
        ];
      }
    } else if (line.startsWith('CHANNELS ') && !inEndSite && stack.length > 0) {
      const idx = stack[stack.length - 1];
      if (idx >= 0) {
        const parts = line.split(/\s+/);
        const count = parseInt(parts[1], 10) || 0;
        const ch = parts.slice(2, 2 + count);
        bones[idx].channels = ch;
        bones[idx].channelOffset = totalChannels;
        totalChannels += ch.length;
      }
    }
  }

  if (bones.length === 0 || motionStartIdx < 0) {
    throw new Error('Arquivo BVH inválido: blocos HIERARCHY ou MOTION ausentes.');
  }

  let frameCount = 0;
  let frameTime = 1 / 30;
  const frames: Float32Array[] = [];

  for (let i = motionStartIdx; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('Frames:')) {
      frameCount = parseInt(line.slice(7).trim(), 10) || 0;
      continue;
    }
    if (line.startsWith('Frame Time:')) {
      const ft = parseFloat(line.slice(11).trim());
      if (Number.isFinite(ft) && ft > 0.001) frameTime = ft;
      continue;
    }
    const nums = line.split(/\s+/);
    if (nums.length >= Math.min(6, totalChannels)) {
      const arr = new Float32Array(totalChannels);
      const n = Math.min(nums.length, totalChannels);
      for (let k = 0; k < n; k++) {
        arr[k] = parseFloat(nums[k]) || 0;
      }
      frames.push(arr);
    }
  }

  if (frames.length === 0) {
    throw new Error('Arquivo BVH não contém quadros de animação.');
  }

  const isMakeHumanRig = bones.some(
    (b) => b.name.toLowerCase() === 'spine05' || b.name.toLowerCase() === 'upperarm01.l'
  );

  // Measure skeleton height heuristic to auto-convert cm / dm / meters -> meters
  let maxAbsOffsetY = 0;
  for (const b of bones) {
    maxAbsOffsetY = Math.max(maxAbsOffsetY, Math.abs(b.offset[1]));
  }
  const rootRestY = bones[0].offset[1] || 0;
  let unitScaleToMeters = 1.0;
  if (isMakeHumanRig) {
    unitScaleToMeters = 0.1; // MakeHuman BVH offsets/translations are in decimeters (10 dm = 1m)
  } else if (maxAbsOffsetY > 15 || Math.abs(rootRestY) > 30) {
    unitScaleToMeters = 0.01; // Centimeters (CMU / Mixamo)
  } else if (maxAbsOffsetY > 2.2 || Math.abs(rootRestY) > 3.0) {
    unitScaleToMeters = 0.1; // Decimeters
  }

  return {
    id: meta.id,
    name: meta.name,
    source: meta.source,
    nid: meta.nid,
    license: meta.license,
    author: meta.author,
    pageUrl: meta.pageUrl,
    bvhUrl: meta.bvhUrl,
    bones,
    frameCount: frames.length,
    frameTime,
    frames,
    totalChannels,
    isMakeHumanRig,
    isStaticPose: frames.length <= 2,
    rootRestY,
    unitScaleToMeters,
  };
}

function buildChannelRotationQuat(
  channels: string[],
  frame: Float32Array,
  offset: number,
  outQuat: THREE.Quaternion
): void {
  outQuat.identity();
  for (let i = 0; i < channels.length; i++) {
    const ch = channels[i];
    const val = (frame[offset + i] || 0) * DEG2RAD;
    if (ch === 'Xrotation') {
      _axisQuat.setFromAxisAngle(_axisX, val);
      outQuat.multiply(_axisQuat);
    } else if (ch === 'Yrotation') {
      _axisQuat.setFromAxisAngle(_axisY, val);
      outQuat.multiply(_axisQuat);
    } else if (ch === 'Zrotation') {
      _axisQuat.setFromAxisAngle(_axisZ, val);
      outQuat.multiply(_axisQuat);
    }
  }
}

const _accumMap = new Map<string, THREE.Quaternion>();

/**
 * Applies a parsed MakeHuman or standard BVH frame directly onto our 53-bone MakeHuman Game-Engine rig.
 * Composes multi-segment MakeHuman chains (spine05+04, upperarm01+02, etc.) with quaternion precision.
 */
export function applyBvhClipToRig(
  bonesMap: BonesMap,
  clip: ParsedBvhClip,
  timeSec: number,
  baseHipY: number,
  addBreathingOnStatic = true
): void {
  // Clean reset
  for (const b of Object.values(bonesMap)) {
    b.quaternion.identity();
  }
  if (bonesMap.Hips) {
    bonesMap.Hips.position.set(0, baseHipY, 0);
  }

  const totalDur = Math.max(clip.frameTime, clip.frameCount * clip.frameTime);
  const fFloat = clip.frameCount > 1 ? ((timeSec % totalDur) / clip.frameTime) : 0;
  const f0 = Math.max(0, Math.min(clip.frameCount - 1, Math.floor(fFloat)));
  const f1 = (f0 + 1) % clip.frameCount;
  const alpha = clip.frameCount > 1 ? fFloat - Math.floor(fFloat) : 0;

  const frame0 = clip.frames[f0];
  const frame1 = clip.frames[f1];

  // Clear accumulated target quaternions
  for (const q of _accumMap.values()) {
    q.identity();
  }

  // Root translation delta (scaled safely to meters, clamped so character stays inside viewport)
  let rootDyMeters = 0;
  const rootBone = clip.bones[0];
  if (rootBone) {
    const yIdx = rootBone.channels.indexOf('Yposition');
    if (yIdx >= 0) {
      const y0 = frame0[rootBone.channelOffset + yIdx] || 0;
      const y1 = frame1[rootBone.channelOffset + yIdx] || 0;
      const yInterp = y0 + (y1 - y0) * alpha;
      // MakeHuman BVH poses often store absolute root Y (~9.5 dm standing, ~4.5 dm sitting, ~1.5 dm prone)
      const refStanding = clip.isMakeHumanRig
        ? 9.4
        : clip.rootRestY > 0.01
          ? clip.rootRestY
          : 0.94 / clip.unitScaleToMeters;
      const rawDelta = (yInterp - refStanding) * clip.unitScaleToMeters;
      // Only shift hip Y meaningfully when it's a valid height offset (e.g. crouch/sit/jump/dive)
      if (Math.abs(yInterp) > 0.001 && Number.isFinite(rawDelta)) {
        rootDyMeters = Math.max(-baseHipY * 0.82, Math.min(0.65, rawDelta));
      }
    }
  }

  // Traverse BVH bones in hierarchy order so parent rotations compose cleanly before children
  for (let i = 0; i < clip.bones.length; i++) {
    const bvhBone = clip.bones[i];
    const targetName = resolveTargetGameBoneName(bvhBone.name);
    if (!targetName || !bonesMap[targetName]) continue;

    buildChannelRotationQuat(bvhBone.channels, frame0, bvhBone.channelOffset, _tmpQuat);
    if (alpha > 0.0001 && f0 !== f1) {
      buildChannelRotationQuat(bvhBone.channels, frame1, bvhBone.channelOffset, _qInterp1);
      _tmpQuat.slerp(_qInterp1, alpha);
    }

    let accum = _accumMap.get(targetName);
    if (!accum) {
      accum = new THREE.Quaternion();
      _accumMap.set(targetName, accum);
    }
    accum.multiply(_tmpQuat);
  }

  // Write accumulated quaternions onto our 53-bone skeleton
  for (const [targetName, q] of _accumMap.entries()) {
    const bone = bonesMap[targetName];
    if (bone) {
      bone.quaternion.copy(q);
    }
  }

  if (bonesMap.Hips) {
    bonesMap.Hips.position.y = Math.max(0.14, baseHipY + rootDyMeters);
  }

  // Subtle organic breathing motion on 1-frame MakeHuman poses so the character feels alive!
  if (clip.isStaticPose && addBreathingOnStatic) {
    const breath = Math.sin(timeSec * 2.0);
    if (bonesMap.Chest) {
      _axisQuat.setFromAxisAngle(_axisX, breath * 0.022);
      bonesMap.Chest.quaternion.multiply(_axisQuat);
    }
    if (bonesMap.Head) {
      _axisQuat.setFromAxisAngle(_axisY, Math.sin(timeSec * 0.7) * 0.035);
      bonesMap.Head.quaternion.multiply(_axisQuat);
    }
  }
}

const bvhClientCache = new Map<number, ParsedBvhClip>();

export async function fetchAndParseMakeHumanBvhPose(nid: number): Promise<ParsedBvhClip> {
  const existing = bvhClientCache.get(nid);
  if (existing) return existing;

  const res = await fetch(`/api/makehuman-poses/bvh/${nid}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Falha ao carregar BVH MakeHuman #${nid}`);
  }
  const parsed = parseBvhText(String(data.bvhText || ''), {
    id: `mh_bvh_${nid}`,
    name: String(data.title || `Pose MakeHuman #${nid}`),
    source: 'makehuman_catalog',
    nid,
    license: data.license,
    author: data.author,
    pageUrl: data.pageUrl,
    bvhUrl: data.bvhUrl,
  });
  bvhClientCache.set(nid, parsed);
  return parsed;
}
