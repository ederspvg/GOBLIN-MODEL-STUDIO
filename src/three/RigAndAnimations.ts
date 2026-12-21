import * as THREE from 'three';
import type { AnimationClipName, FacialExpressionWeights } from '../types/character';
import type { BonesMap } from './ParametricHuman';
import {
  applyExtendedGameAnimation,
  GAME_ANIMATION_CATALOG,
} from './GameActionAnimations';
import { applyTwoHandedClipIK } from './TwoHandedArmIK';

export const ANIMATION_CLIPS: Array<{ id: AnimationClipName; label: string }> =
  GAME_ANIMATION_CATALOG.map((item) => ({ id: item.id, label: item.label }));

// Reusable scratch objects (zero per-frame GC allocation)
const _vecDown = new THREE.Vector3(0, -1, 0);
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQAnim = new THREE.Quaternion();
const _tmpQOut = new THREE.Quaternion();
const _tmpQIdentity = new THREE.Quaternion();

export interface CanonicalRigCalib {
  /** Cumulative world rotation C_B mapping each bone's bind-pose segment to canonical pose */
  canonQuat: Map<string, THREE.Quaternion>;
  /** Inverse of C_B */
  invCanonQuat: Map<string, THREE.Quaternion>;
  /** Parent canonical key for each retargeted bone */
  parentKey: Map<string, string | null>;
  /** True when the rig has non-vertical rest arms/legs (e.g. MakeHuman A-pose + 46 deg elbow bend) */
  needsRetarget: boolean;
  /** Exact palm center offsets in raw Hand local space and canonical space for held props / IK */
  rightPalmLocalOffset: THREE.Vector3;
  leftPalmLocalOffset: THREE.Vector3;
  rightPalmCanonOffset: THREE.Vector3;
  leftPalmCanonOffset: THREE.Vector3;
  /** Exact rest vertical heights of foot/toe joints above y = 0 floor */
  restLeftFootY: number;
  restRightFootY: number;
  restLeftToeY: number;
  restRightToeY: number;
  restHipZ: number;
}

const calibCache = new WeakMap<THREE.Bone, CanonicalRigCalib>();

const LEFT_FINGERS = [
  'LeftThumb1', 'LeftThumb2', 'LeftThumb3',
  'LeftIndex1', 'LeftIndex2', 'LeftIndex3',
  'LeftMiddle1', 'LeftMiddle2', 'LeftMiddle3',
  'LeftRing1', 'LeftRing2', 'LeftRing3',
  'LeftPinky1', 'LeftPinky2', 'LeftPinky3',
  'LeftFingers1', 'LeftFingers2',
];

const RIGHT_FINGERS = [
  'RightThumb1', 'RightThumb2', 'RightThumb3',
  'RightIndex1', 'RightIndex2', 'RightIndex3',
  'RightMiddle1', 'RightMiddle2', 'RightMiddle3',
  'RightRing1', 'RightRing2', 'RightRing3',
  'RightPinky1', 'RightPinky2', 'RightPinky3',
  'RightFingers1', 'RightFingers2',
];

const RETARGET_ORDER: string[] = [
  'LeftUpperArm', 'LeftLowerArm', 'LeftLowerArmTwist', 'LeftHand', ...LEFT_FINGERS,
  'RightUpperArm', 'RightLowerArm', 'RightLowerArmTwist', 'RightHand', ...RIGHT_FINGERS,
  'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'RightToeBase',
];

function computeRestWorldY(bone: THREE.Bone | undefined): number {
  if (!bone) return 0;
  let y = 0;
  let cur: THREE.Object3D | null = bone;
  while (cur && cur instanceof THREE.Bone) {
    y += cur.position.y;
    cur = cur.parent;
  }
  return y;
}

/**
 * Measures the rig's exact bind-pose limb vectors directly from bone offsets and computes
 * exact cumulative rest-to-canonical quaternions C_B so every bone satisfies:
 *   q_local(B) = inv(C_parent) * A_B * C_B
 * This completely eliminates MakeHuman's 41 deg A-pose abduction, 46 deg pre-bent elbows,
 * and 6 deg leg splay — in BOTH the live 3D viewport and Godot 4.8 .glb exports!
 */
export function getCanonicalRigCalib(bones: BonesMap): CanonicalRigCalib {
  const cacheKey = bones.Hips || bones.Root || Object.values(bones)[0];
  if (cacheKey) {
    const existing = calibCache.get(cacheKey);
    if (existing) return existing;
  }

  const canonQuat = new Map<string, THREE.Quaternion>();
  const invCanonQuat = new Map<string, THREE.Quaternion>();
  const parentKey = new Map<string, string | null>();

  const register = (name: string, c: THREE.Quaternion, pKey: string | null) => {
    const qc = c.clone().normalize();
    canonQuat.set(name, qc);
    invCanonQuat.set(name, qc.clone().invert());
    parentKey.set(name, pKey);
  };

  let maxDeviationAngle = 0;

  const alignChainSegment = (
    boneName: string,
    childBone: THREE.Bone | undefined,
    parentCanonKey: string | null,
    targetDir: THREE.Vector3
  ): THREE.Quaternion => {
    const cParent = parentCanonKey ? (canonQuat.get(parentCanonKey) || _tmpQIdentity) : _tmpQIdentity;
    if (!childBone || childBone.position.lengthSq() < 1e-6) {
      register(boneName, cParent, parentCanonKey);
      return cParent.clone();
    }
    const restDir = childBone.position.clone().normalize();
    const afterParent = restDir.clone().applyQuaternion(cParent).normalize();
    const angle = afterParent.angleTo(targetDir);
    if (angle > maxDeviationAngle) maxDeviationAngle = angle;

    const deltaC = new THREE.Quaternion().setFromUnitVectors(afterParent, targetDir);
    const cBone = deltaC.multiply(cParent);
    register(boneName, cBone, parentCanonKey);
    return cBone;
  };

  for (const side of ['Left', 'Right'] as const) {
    const upperArm = `${side}UpperArm`;
    const lowerArm = `${side}LowerArm`;
    const twistArm = `${side}LowerArmTwist`;
    const hand = `${side}Hand`;
    const fingerMid = bones[`${side}Middle1`] || bones[`${side}Fingers1`];

    alignChainSegment(upperArm, bones[lowerArm], null, _vecDown);
    const cLower = alignChainSegment(lowerArm, bones[hand], upperArm, _vecDown);

    if (bones[twistArm]) {
      register(twistArm, cLower, lowerArm);
    }

    const handParentKey = bones[twistArm] ? twistArm : lowerArm;
    const cHand = alignChainSegment(hand, fingerMid, handParentKey, _vecDown);

    const fingerNames = side === 'Left' ? LEFT_FINGERS : RIGHT_FINGERS;
    for (const fName of fingerNames) {
      if (!bones[fName]) continue;
      // Fingers inherit Hand's canonical alignment so local curl stays cleanly in hand plane
      const actualParentName = bones[fName].parent instanceof THREE.Bone ? bones[fName].parent.name : hand;
      const pKey = canonQuat.has(actualParentName) ? actualParentName : hand;
      register(fName, cHand, pKey);
    }

    const upperLeg = `${side}UpperLeg`;
    const lowerLeg = `${side}LowerLeg`;
    const foot = `${side}Foot`;
    const toe = `${side}ToeBase`;

    alignChainSegment(upperLeg, bones[lowerLeg], null, _vecDown);
    alignChainSegment(lowerLeg, bones[foot], upperLeg, _vecDown);

    // Keep Foot & ToeBase canonical = Identity so the foot sole stays flat on y = 0 when A_Foot = 0!
    register(foot, _tmpQIdentity, lowerLeg);
    if (bones[toe]) {
      register(toe, _tmpQIdentity, foot);
    }
  }

  // Exact palm centers in RightHand & LeftHand raw bind space (between wrist and middle knuckle)
  const rightPalmLocalOffset = new THREE.Vector3(-0.02, -0.055, 0.025);
  const rMid = bones.RightMiddle1 || bones.RightFingers1;
  if (rMid && rMid.position.lengthSq() > 1e-5) {
    rightPalmLocalOffset.copy(rMid.position).multiplyScalar(0.52);
  }
  const leftPalmLocalOffset = new THREE.Vector3(0.02, -0.055, 0.025);
  const lMid = bones.LeftMiddle1 || bones.LeftFingers1;
  if (lMid && lMid.position.lengthSq() > 1e-5) {
    leftPalmLocalOffset.copy(lMid.position).multiplyScalar(0.52);
  }

  const cRHand = canonQuat.get('RightHand') || _tmpQIdentity;
  const cLHand = canonQuat.get('LeftHand') || _tmpQIdentity;
  const rightPalmCanonOffset = rightPalmLocalOffset.clone().applyQuaternion(cRHand);
  const leftPalmCanonOffset = leftPalmLocalOffset.clone().applyQuaternion(cLHand);

  const restLeftFootY = computeRestWorldY(bones.LeftFoot);
  const restRightFootY = computeRestWorldY(bones.RightFoot);
  const restLeftToeY = computeRestWorldY(bones.LeftToeBase);
  const restRightToeY = computeRestWorldY(bones.RightToeBase);

  const calib: CanonicalRigCalib = {
    canonQuat,
    invCanonQuat,
    parentKey,
    needsRetarget: maxDeviationAngle > 0.035,
    rightPalmLocalOffset,
    leftPalmLocalOffset,
    rightPalmCanonOffset,
    leftPalmCanonOffset,
    restLeftFootY: restLeftFootY > 0.01 ? restLeftFootY : 0.074,
    restRightFootY: restRightFootY > 0.01 ? restRightFootY : 0.074,
    restLeftToeY: restLeftToeY > 0.005 ? restLeftToeY : 0.028,
    restRightToeY: restRightToeY > 0.005 ? restRightToeY : 0.028,
    restHipZ: bones.Hips ? bones.Hips.position.z : 0,
  };

  if (cacheKey) {
    calibCache.set(cacheKey, calib);
  }
  return calib;
}

type GroundMode = 'grounded' | 'run' | 'prevent_sink' | 'free';

function getClipGroundMode(clip: AnimationClipName): GroundMode {
  switch (clip) {
    case 'Run_Cycle':
    case 'Sprint_Panic_Flee':
      return 'run';
    case 'Jump_Action':
    case 'Running_Vault':
    case 'Combat_Roll':
    case 'Hard_Landing':
    case 'Prone_Crawl':
    case 'Drive_Car_Steer':
    case 'Ride_Motorcycle':
      return 'prevent_sink';
    case 'Climb_Ladder':
    case 'Climb_Wall_Ledge':
    case 'Ledge_Hang_Shimmy':
    case 'Ledge_Pull_Up':
    case 'Swim_Surface_Freestyle':
    case 'Swim_Tread_Water':
    case 'Dive_Underwater_Swim':
    case 'Dive_Plunge_Entry':
      return 'free';
    default:
      return 'grounded';
  }
}

function getWorldPositionLocalChain(bone: THREE.Bone, out: THREE.Vector3): THREE.Vector3 {
  bone.updateWorldMatrix(true, false);
  return out.setFromMatrixPosition(bone.matrixWorld);
}

/**
 * Converts all canonical animation rotations authored in clean straight-down / YXZ arm space
 * into exact skeleton-local quaternions (q_local = inv(C_P) * A_B * C_B) and enforces
 * clean ground-plane contact so feet neither sink into the floor nor float awkwardly.
 */
function finalizeCanonicalPose(
  bones: BonesMap,
  clip: AnimationClipName,
  timeSec: number,
  isMakeHumanRig: boolean
): void {
  const calib = getCanonicalRigCalib(bones);
  const doRetarget = isMakeHumanRig || calib.needsRetarget;

  // 1. Light biomechanical hinge guards (prevent broken hyperextended elbows or inverted knees)
  if (bones.LeftLowerArm && bones.LeftLowerArm.rotation.x > 0.04) {
    bones.LeftLowerArm.rotation.x = 0.04;
  }
  if (bones.RightLowerArm && bones.RightLowerArm.rotation.x > 0.04) {
    bones.RightLowerArm.rotation.x = 0.04;
  }
  if (bones.LeftLowerLeg && bones.LeftLowerLeg.rotation.x < -0.04) {
    bones.LeftLowerLeg.rotation.x = -0.04;
  }
  if (bones.RightLowerLeg && bones.RightLowerLeg.rotation.x < -0.04) {
    bones.RightLowerLeg.rotation.x = -0.04;
  }

  // 2. Convert UpperArms using YXZ Euler order (Rz abduct -> Rx pitch forward -> Ry swing inward!)
  //    and apply exact rest-to-canonical conjugation q_local(B) = inv(C_P) * A_B * C_B
  const visited = new Set<THREE.Bone>();
  for (const name of RETARGET_ORDER) {
    const bone = bones[name];
    if (!bone || visited.has(bone)) continue;
    visited.add(bone);

    const isUpperArm = name === 'LeftUpperArm' || name === 'RightUpperArm';
    const order = isUpperArm ? 'YXZ' : 'XYZ';
    _tmpEuler.set(bone.rotation.x, bone.rotation.y, bone.rotation.z, order);
    _tmpQAnim.setFromEuler(_tmpEuler);

    if (doRetarget && calib.canonQuat.has(name)) {
      const cB = calib.canonQuat.get(name)!;
      const pKey = calib.parentKey.get(name);
      const invCP = pKey ? (calib.invCanonQuat.get(pKey) || _tmpQIdentity) : _tmpQIdentity;
      // q_local = inv(C_P) * A_B * C_B
      _tmpQOut.copy(invCP).multiply(_tmpQAnim).multiply(cB).normalize();
      bone.quaternion.copy(_tmpQOut);
    } else {
      bone.quaternion.copy(_tmpQAnim);
    }
  }

  // 3. Automatic exact Foot-to-Ground Contact
  const mode = getClipGroundMode(clip);
  if (mode === 'free' || !bones.Hips) return;

  const rootObj = bones.Root || bones.Hips;
  rootObj.updateMatrixWorld(true);

  let minClear = Infinity;
  if (bones.LeftFoot) {
    getWorldPositionLocalChain(bones.LeftFoot, _tmpV1);
    minClear = Math.min(minClear, _tmpV1.y - calib.restLeftFootY);
  }
  if (bones.RightFoot) {
    getWorldPositionLocalChain(bones.RightFoot, _tmpV1);
    minClear = Math.min(minClear, _tmpV1.y - calib.restRightFootY);
  }
  if (bones.LeftToeBase) {
    getWorldPositionLocalChain(bones.LeftToeBase, _tmpV2);
    minClear = Math.min(minClear, _tmpV2.y - calib.restLeftToeY);
  }
  if (bones.RightToeBase) {
    getWorldPositionLocalChain(bones.RightToeBase, _tmpV2);
    minClear = Math.min(minClear, _tmpV2.y - calib.restRightToeY);
  }

  if (!Number.isFinite(minClear)) return;

  if (mode === 'grounded') {
    // Plant lowest stance foot solidly on y = 0
    bones.Hips.position.y -= minClear;
  } else if (mode === 'run') {
    // Plant stance foot cleanly + preserve light athletic flight bounce without ever sinking underground
    const runFreq = clip === 'Sprint_Panic_Flee' ? 1.82 : 1.48;
    const stridePhase = ((timeSec * runFreq) % 1) * Math.PI * 4;
    const flightLift = Math.max(0, Math.sin(stridePhase - 0.6)) * 0.036;
    bones.Hips.position.y += -minClear + flightLift;
  } else if (mode === 'prevent_sink') {
    // Also check knees & hips so rolls / crawls / hard landings never clip below floor
    if (bones.LeftLowerLeg) {
      getWorldPositionLocalChain(bones.LeftLowerLeg, _tmpV1);
      minClear = Math.min(minClear, _tmpV1.y - 0.065);
    }
    if (bones.RightLowerLeg) {
      getWorldPositionLocalChain(bones.RightLowerLeg, _tmpV1);
      minClear = Math.min(minClear, _tmpV1.y - 0.065);
    }
    getWorldPositionLocalChain(bones.Hips, _tmpV1);
    minClear = Math.min(minClear, _tmpV1.y - 0.14);
    if (minClear < 0) {
      bones.Hips.position.y -= minClear;
    }
  }

  // 4. Exact Two-Handed Weapon / Equipment / Steering-Wheel Analytical 2-Bone Arm IK
  applyTwoHandedClipIK(bones, calib, clip, timeSec, doRetarget);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smooth periodic Catmull-Rom / cubic-cosine keyframe sampler over normalized cycle u in [0, 1).
 * Lets us author authentic asymmetric biomechanical curves (stance vs flight, knee drive, heel kick!).
 */
function sampleCyclic(u: number, keys: number[]): number {
  const n = keys.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const iPrev = (i0 - 1 + n) % n;
  const iNext = (i0 + 2) % n;
  const t = scaled - Math.floor(scaled);
  const t2 = t * t;
  const t3 = t2 * t;
  const p0 = keys[iPrev];
  const p1 = keys[i0];
  const p2 = keys[i1];
  const p3 = keys[iNext];
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Curls fingers naturally inward toward the palm in Canonical Hand Space
 * (Left palm faces -X -> curl around +Z; Right palm faces +X -> curl around -Z).
 */
export function setHandCurl(
  bones: BonesMap,
  side: 'Left' | 'Right',
  curl: number,
  thumbCurl = curl * 0.72
): void {
  const s = side === 'Left' ? 1 : -1;
  // In canonical hand space, fingers point along -Y and palm faces -s*X:
  // rotating (0, -1, 0) around +Z by angle alpha gives (+sin(alpha), -cos(alpha), 0).
  // So for Left (palm at -X): alpha < 0 curls inward (-s * curl);
  // for Right (palm at +X): alpha > 0 curls inward (-s * curl)!
  for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
    if (bones[`${side}${finger}1`]) bones[`${side}${finger}1`].rotation.z = -s * curl * 0.85;
    if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * curl * 1.05;
    if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * curl * 0.82;
  }
  if (bones[`${side}Thumb1`]) {
    bones[`${side}Thumb1`].rotation.x = thumbCurl * 0.32;
    bones[`${side}Thumb1`].rotation.z = -s * thumbCurl * 0.42;
  }
  if (bones[`${side}Thumb2`]) {
    bones[`${side}Thumb2`].rotation.z = -s * thumbCurl * 0.48;
  }
  if (bones[`${side}Thumb3`]) {
    bones[`${side}Thumb3`].rotation.z = -s * thumbCurl * 0.38;
  }
}

export function computeAnimatedExpressions(
  base: FacialExpressionWeights,
  clip: AnimationClipName,
  timeSec: number,
  isPlaying: boolean
): FacialExpressionWeights {
  if (!isPlaying || clip === 'T_Pose') return base;

  const blinkCycle = timeSec % 4.1;
  const autoBlink =
    blinkCycle > 3.86 ? Math.sin(((blinkCycle - 3.86) / 0.24) * Math.PI) : 0;

  let jaw = base.jaw_open;
  let frown = base.frown_anger;
  let sneer = base.sneer;
  let browTension = base.brow_tension ?? 0.35;
  const smile = base.smile;

  if (clip === 'Talk_Gesture') {
    const talkWave = Math.max(
      0,
      Math.sin(timeSec * 8.2) * 0.45 + Math.sin(timeSec * 12.6) * 0.35 + 0.12
    );
    jaw = Math.min(1, Math.max(jaw, talkWave * 0.62));
  } else if (
    clip === 'Combat_Ready' ||
    clip === 'Melee_Punch_Combo' ||
    clip === 'Melee_Roundhouse_Kick' ||
    clip === 'Melee_Uppercut_Finisher' ||
    clip === 'Melee_Spinning_Back_Kick' ||
    clip === 'Combat_Block_Guard' ||
    clip === 'Combat_Dodge_Step' ||
    clip === 'Blade_Slash_Combo' ||
    clip === 'Heavy_Axe_Swing' ||
    clip === 'Stealth_Takedown'
  ) {
    frown = Math.min(1, Math.max(frown, 0.82));
    browTension = Math.min(1, Math.max(browTension, 0.86));
    const impactGrit =
      clip === 'Melee_Punch_Combo' ||
      clip === 'Melee_Roundhouse_Kick' ||
      clip === 'Melee_Uppercut_Finisher' ||
      clip === 'Melee_Spinning_Back_Kick'
        ? 0.22 + Math.max(0, Math.sin(timeSec * 6.0)) * 0.14
        : 0.14;
    jaw = Math.min(1, Math.max(jaw, impactGrit));
  } else if (
    clip === 'Pose_JoJo_Menacing' ||
    clip === 'Pose_JoJo_Hand_Face' ||
    clip === 'Pose_JoJo_Back_Arch' ||
    clip === 'Combat_Taunt_Challenge' ||
    clip === 'Pose_Fighting_Victory'
  ) {
    // Iconic confident JoJo / fighting-game smirk + piercing brow focus
    sneer = Math.min(1, Math.max(sneer, 0.68));
    browTension = Math.min(1, Math.max(browTension, 0.64));
    frown = Math.min(1, Math.max(frown, clip === 'Pose_JoJo_Menacing' ? 0.42 : 0.24));
  } else if (
    clip === 'Walk_Feminine_Catwalk' ||
    clip === 'Pose_Fashion_Runway_Hip' ||
    clip === 'Pose_Fashion_Vogue_Frame'
  ) {
    // High-fashion poised editorial gaze (subtle confident smirk, relaxed brow)
    sneer = Math.min(1, Math.max(sneer, 0.34));
    browTension = Math.min(1, Math.max(browTension, 0.26));
  } else if (clip === 'Pistol_Aim_Shoot' || clip === 'Rifle_Aim_Shoot' || clip === 'Cover_Peek_Shoot') {
    frown = Math.min(1, Math.max(frown, 0.62));
  } else if (clip === 'Sprint_Panic_Flee' || clip === 'Exhausted_Injured_Walk') {
    frown = Math.min(1, Math.max(frown, 0.55));
    jaw = Math.min(1, Math.max(jaw, 0.28 + Math.max(0, Math.sin(timeSec * 7.2)) * 0.18));
  } else if (clip === 'Run_Cycle') {
    frown = Math.min(1, Math.max(frown, 0.45));
    jaw = Math.min(1, Math.max(jaw, 0.14 + Math.max(0, Math.sin(timeSec * 6.5)) * 0.1));
  } else if (clip === 'Jump_Action' || clip === 'Combat_Roll' || clip === 'Running_Vault' || clip === 'Hard_Landing') {
    jaw = Math.min(1, Math.max(jaw, 0.22));
    frown = Math.min(1, Math.max(frown, 0.40));
  } else if (clip === 'Photo_Camera_Shoot' || clip === 'Smartphone_Inspect' || clip === 'Flashlight_Search') {
    frown = Math.min(1, Math.max(frown, 0.28));
  }

  return {
    blink: Math.min(1, Math.max(base.blink, autoBlink)),
    jaw_open: jaw,
    smile,
    frown_anger: frown,
    brow_tension: Math.min(1, Math.max(browTension, frown * 0.85)),
    surprise: clip === 'Sprint_Panic_Flee' ? Math.max(base.surprise, 0.35) : base.surprise,
    sneer,
  };
}

export function applyProceduralAnimationPose(
  bones: BonesMap,
  clip: AnimationClipName,
  timeSec: number,
  baseHipY: number,
  isMakeHumanRig = true
): void {
  // Ensure calibration is captured ONCE while bones are at bind positions
  const calib = getCanonicalRigCalib(bones);

  // Clean reset of all bones to identity before authoring canonical pose
  for (const bone of Object.values(bones)) {
    bone.rotation.set(0, 0, 0);
    bone.quaternion.identity();
  }
  if (bones.Hips) {
    bones.Hips.position.set(0, baseHipY, calib.restHipZ);
  }

  if (clip === 'T_Pose') {
    // Pure bind A-Pose (zero bone deformation) ideal for inspecting rigging & clothing fit
    if (!isMakeHumanRig && !calib.needsRetarget) {
      if (bones.LeftShoulder) bones.LeftShoulder.rotation.z = 0.04;
      if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.04;
      if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = 0.30;
      if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = -0.30;
      if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.06;
      if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.06;
    }
    return;
  }

  // Delegate extended 35 full-body gameplay animations cleanly
  if (applyExtendedGameAnimation(bones, clip, timeSec, baseHipY)) {
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 1. IDLE BREATHING (Alive athletic stance, arms naturally down at sides)
  // =========================================================================
  if (clip === 'Idle_Breathing') {
    const breath = Math.sin(timeSec * 1.9);
    const shift = Math.sin(timeSec * 0.65);

    if (bones.Hips) {
      bones.Hips.position.x = shift * 0.016;
      bones.Hips.position.y = baseHipY - 0.008 + breath * 0.004;
      bones.Hips.rotation.z = -shift * 0.025;
      bones.Hips.rotation.y = -0.05 + shift * 0.03;
    }
    if (bones.Spine) {
      bones.Spine.rotation.x = 0.015 + breath * 0.012;
      bones.Spine.rotation.z = shift * 0.016;
    }
    if (bones.Spine1) bones.Spine1.rotation.x = breath * 0.014;
    if (bones.Chest) {
      bones.Chest.rotation.x = -0.015 + breath * 0.02;
      bones.Chest.rotation.y = 0.04 - shift * 0.02;
    }
    if (bones.UpperChest) bones.UpperChest.rotation.x = breath * 0.012;

    if (bones.Neck) bones.Neck.rotation.y = Math.sin(timeSec * 0.52) * 0.05;
    if (bones.Head) {
      bones.Head.rotation.y = Math.sin(timeSec * 0.52) * 0.10;
      bones.Head.rotation.x = -0.015 + Math.sin(timeSec * 0.38) * 0.03;
    }
    const eyeYaw = Math.sin(timeSec * 0.85) * 0.08;
    if (bones.LeftEye) bones.LeftEye.rotation.y = eyeYaw;
    if (bones.RightEye) bones.RightEye.rotation.y = eyeYaw;

    // Natural relaxed arms hanging at sides (clean canonical space!)
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.z = 0.02 + breath * 0.018;
    if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.02 - breath * 0.018;
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(0.03, 0, 0.09 + breath * 0.015);
    }
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(0.02, 0, -0.09 - breath * 0.015);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.14 - breath * 0.02;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.16 - breath * 0.02;
    setHandCurl(bones, 'Left', 0.28);
    setHandCurl(bones, 'Right', 0.30);

    // Subtle relaxed standing legs (flat grounded feet)
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.04, 0.04, 0.04);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.03, -0.04, -0.04);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.07;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.04;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.03;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.07;

    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 2. BIOMECHANICAL WALK CYCLE (Heel-strike -> midstance -> toe-off)
  // =========================================================================
  if (clip === 'Walk_Cycle') {
    const u = (timeSec * 0.96) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    const thighKeys = [-0.40, -0.12, 0.16, 0.34, 0.22, -0.08, -0.44, -0.48];
    const kneeKeys  = [ 0.08,  0.22, 0.10, 0.24, 0.78,  0.92,  0.50,  0.14];
    const ankleKeys = [-0.14,  0.02, 0.04, 0.26, 0.18, -0.06, -0.10, -0.16];
    const toeKeys   = [ 0.00,  0.00, -0.10, -0.38, -0.10, 0.00, 0.00, 0.00];

    const lThigh = sampleCyclic(u, thighKeys);
    const lKnee = sampleCyclic(u, kneeKeys);
    const lAnkle = sampleCyclic(u, ankleKeys);
    const lToe = sampleCyclic(u, toeKeys);

    const rThigh = sampleCyclic(uR, thighKeys);
    const rKnee = sampleCyclic(uR, kneeKeys);
    const rAnkle = sampleCyclic(uR, ankleKeys);
    const rToe = sampleCyclic(uR, toeKeys);

    const sway = Math.sin(tau) * 0.022;
    const hipYaw = -Math.cos(tau) * 0.10;
    const hipRoll = Math.sin(tau) * 0.045;

    if (bones.Hips) {
      bones.Hips.position.set(sway, baseHipY, calib.restHipZ);
      bones.Hips.rotation.set(0.03, hipYaw, hipRoll);
    }

    if (bones.Spine) bones.Spine.rotation.set(0.025, -hipYaw * 0.45, -hipRoll * 0.45);
    if (bones.Spine1) bones.Spine1.rotation.set(0.02, -hipYaw * 0.55, -hipRoll * 0.35);
    if (bones.Chest) bones.Chest.rotation.set(0.015, -hipYaw * 0.72, -hipRoll * 0.30);
    if (bones.UpperChest) bones.UpperChest.rotation.set(0.01, -hipYaw * 0.45, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.025, hipYaw * 0.42, 0);
    if (bones.Head) bones.Head.rotation.set(-0.035, hipYaw * 0.48, -hipRoll * 0.16);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, 0, 0.025);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = lAnkle;
    if (bones.LeftToeBase) bones.LeftToeBase.rotation.x = lToe;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, 0, -0.025);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.RightFoot) bones.RightFoot.rotation.x = rAnkle;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = rToe;

    const armKeys = [0.34, 0.22, -0.06, -0.32, -0.38, -0.20, 0.10, 0.30];
    const elbowKeys = [-0.14, -0.18, -0.28, -0.44, -0.48, -0.32, -0.18, -0.12];
    const lArm = sampleCyclic(u, armKeys);
    const rArm = sampleCyclic(uR, armKeys);

    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -lArm * 0.15, 0.025);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, rArm * 0.15, -0.025);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(lArm, 0, 0.085);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = sampleCyclic(u, elbowKeys);

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(rArm, 0, -0.085);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = sampleCyclic(uR, elbowKeys);

    setHandCurl(bones, 'Left', 0.34);
    setHandCurl(bones, 'Right', 0.34);
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 3. ATHLETIC SPRINT (Forward drive, high knee, heel-kick, pumping elbows)
  // =========================================================================
  if (clip === 'Run_Cycle') {
    const u = (timeSec * 1.48) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    const thighKeys = [-0.62, -0.06, 0.54, 0.72, 0.22, -0.56, -0.94, -0.82];
    const kneeKeys  = [ 0.26,  0.52, 0.22, 0.94, 1.62,  1.44,  0.88,  0.36];
    const ankleKeys = [-0.18, -0.08, 0.44, 0.40, 0.24, -0.06, -0.22, -0.24];
    const toeKeys   = [ 0.00, -0.12, -0.56, -0.14, 0.00, 0.00, 0.00, 0.00];

    const lThigh = sampleCyclic(u, thighKeys);
    const lKnee = sampleCyclic(u, kneeKeys);
    const lAnkle = sampleCyclic(u, ankleKeys);
    const lToe = sampleCyclic(u, toeKeys);

    const rThigh = sampleCyclic(uR, thighKeys);
    const rKnee = sampleCyclic(uR, kneeKeys);
    const rAnkle = sampleCyclic(uR, ankleKeys);
    const rToe = sampleCyclic(uR, toeKeys);

    const sway = Math.sin(tau) * 0.028;
    const hipYaw = -Math.cos(tau) * 0.22;
    const hipRoll = Math.sin(tau) * 0.085;
    const impactPulse = Math.sin(tau * 2);

    if (bones.Hips) {
      bones.Hips.position.set(sway, baseHipY, calib.restHipZ);
      bones.Hips.rotation.set(0.14 + impactPulse * 0.02, hipYaw, hipRoll);
    }

    if (bones.Spine) bones.Spine.rotation.set(0.10 + impactPulse * 0.015, -hipYaw * 0.35, -hipRoll * 0.45);
    if (bones.Spine1) bones.Spine1.rotation.set(0.09, -hipYaw * 0.55, -hipRoll * 0.35);
    if (bones.Chest) bones.Chest.rotation.set(0.07, -hipYaw * 0.80, -hipRoll * 0.30);
    if (bones.UpperChest) bones.UpperChest.rotation.set(0.04, -hipYaw * 0.48, 0);

    if (bones.Neck) bones.Neck.rotation.set(-0.16, hipYaw * 0.45, 0);
    if (bones.Head) bones.Head.rotation.set(-0.14 - impactPulse * 0.02, hipYaw * 0.52, -hipRoll * 0.22);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, -0.03, 0.025);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = lAnkle;
    if (bones.LeftToeBase) bones.LeftToeBase.rotation.x = lToe;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, 0.03, -0.025);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.RightFoot) bones.RightFoot.rotation.x = rAnkle;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = rToe;

    const armXKeys   = [ 0.68,  0.50, -0.18, -0.82, -0.96, -0.58,  0.12,  0.60];
    const elbowXKeys = [-0.95, -1.08, -1.32, -1.55, -1.62, -1.38, -1.04, -0.90];
    const armInKeys  = [ 0.04,  0.06,  0.14,  0.22,  0.24,  0.18,  0.08,  0.04];

    const lArmX = sampleCyclic(u, armXKeys);
    const lElbowX = sampleCyclic(u, elbowXKeys);
    const lArmIn = sampleCyclic(u, armInKeys);

    const rArmX = sampleCyclic(uR, armXKeys);
    const rElbowX = sampleCyclic(uR, elbowXKeys);
    const rArmIn = sampleCyclic(uR, armInKeys);

    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -lArmX * 0.18, 0.04);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, rArmX * 0.18, -0.04);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(lArmX, -lArmIn, 0.14);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = lElbowX;

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(rArmX, rArmIn, -0.14);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = rElbowX;

    setHandCurl(bones, 'Left', 0.92, 0.85);
    setHandCurl(bones, 'Right', 0.92, 0.85);
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 4. ATHLETIC JUMP (Anticipation crouch -> launch -> tuck -> landing)
  // =========================================================================
  if (clip === 'Jump_Action') {
    const u = (timeSec * 0.72) % 1;
    let hipY = 0;
    let spineLean = 0.05;
    let lThigh = 0;
    let rThigh = 0;
    let lKnee = 0.1;
    let rKnee = 0.1;
    let ankle = 0;
    let armX = 0;
    let armZ = 0.14;
    let elbow = -0.3;

    if (u < 0.22) {
      const k = Math.sin((u / 0.22) * Math.PI * 0.5);
      hipY = -0.22 * k;
      spineLean = 0.26 * k;
      lThigh = -0.68 * k;
      rThigh = -0.62 * k;
      lKnee = 1.22 * k;
      rKnee = 1.16 * k;
      ankle = -0.46 * k;
      armX = 0.72 * k;
      armZ = 0.18;
      elbow = -0.52 * k;
    } else if (u < 0.76) {
      const airT = (u - 0.22) / 0.54;
      const arc = Math.sin(airT * Math.PI);
      hipY = lerp(-0.10, 0.38, arc);
      spineLean = lerp(0.18, 0.06, arc);
      lThigh = lerp(0.22, -0.88, arc);
      rThigh = lerp(0.16, -0.46, arc);
      lKnee = lerp(0.18, 1.32, arc);
      rKnee = lerp(0.16, 0.88, arc);
      ankle = lerp(0.42, 0.26, arc);
      armX = lerp(-1.15, -0.65, arc);
      armZ = 0.22 + arc * 0.34;
      elbow = -0.85;
    } else {
      const landT = (u - 0.76) / 0.24;
      const absorb = Math.sin(landT * Math.PI);
      hipY = -0.20 * absorb;
      spineLean = 0.28 * absorb;
      lThigh = -0.66 * absorb;
      rThigh = -0.58 * absorb;
      lKnee = 1.18 * absorb;
      rKnee = 1.10 * absorb;
      ankle = -0.42 * absorb;
      armX = 0.38 * absorb;
      armZ = 0.20;
      elbow = -0.62 * absorb;
    }

    if (bones.Hips) bones.Hips.position.y = baseHipY + hipY;
    if (bones.Spine) bones.Spine.rotation.x = spineLean * 0.5;
    if (bones.Chest) bones.Chest.rotation.x = spineLean * 0.5;
    if (bones.Neck) bones.Neck.rotation.x = -spineLean * 0.4;
    if (bones.Head) bones.Head.rotation.x = -spineLean * 0.4;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, 0, 0.04);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, 0, -0.04);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = ankle;
    if (bones.RightFoot) bones.RightFoot.rotation.x = ankle;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(armX, 0, armZ);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(armX * 0.92, 0, -armZ);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = elbow;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = elbow;
    setHandCurl(bones, 'Left', 0.72);
    setHandCurl(bones, 'Right', 0.72);
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 5. EXPRESSIVE DIALOGUE & HAND GESTURES (Noir detective conversation)
  // =========================================================================
  if (clip === 'Talk_Gesture') {
    const t = timeSec * 2.3;
    const sway = Math.sin(t * 0.55);

    if (bones.Hips) {
      bones.Hips.position.set(sway * 0.018, baseHipY, calib.restHipZ);
      bones.Hips.rotation.y = -0.06 + sway * 0.04;
    }
    if (bones.Spine) bones.Spine.rotation.set(0.02, sway * 0.04, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.015, 0.05 + Math.sin(t * 0.8) * 0.05, 0);
    if (bones.Neck) bones.Neck.rotation.y = Math.sin(t * 0.65) * 0.07;
    if (bones.Head) {
      bones.Head.rotation.y = Math.sin(t * 0.7) * 0.14;
      bones.Head.rotation.x = Math.sin(t * 1.3) * 0.055;
      bones.Head.rotation.z = Math.cos(t * 0.5) * 0.04;
    }
    if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.04 - Math.sin(t) * 0.025;
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-0.42 + Math.sin(t) * 0.14, 0.16, -0.14);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.96 + Math.cos(t * 1.4) * 0.20;
    if (bones.RightHand) bones.RightHand.rotation.x = Math.sin(t * 1.8) * 0.14;

    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.28 + Math.cos(t * 0.8) * 0.10, -0.14, 0.12);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.74 + Math.sin(t * 1.1) * 0.14;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.04, 0.04, 0.04);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.04, -0.04, -0.04);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.06;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.05;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.02;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.08;

    setHandCurl(bones, 'Right', 0.18 + Math.max(0, Math.sin(t * 1.4)) * 0.22);
    setHandCurl(bones, 'Left', 0.26);
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 6. COMBAT READY (Authentic orthodox boxing / MMA active guard stance)
  // =========================================================================
  if (clip === 'Combat_Ready') {
    const u = (timeSec * 0.50) % 1;
    const tau = u * Math.PI * 2;
    const bounce = Math.sin(tau * 2); // 2 athletic bounces per loop
    const rock = Math.sin(tau);       // subtle front-to-back weight transfer
    const slip = Math.cos(tau);       // micro defensive head-slip

    if (bones.Hips) {
      bones.Hips.position.set(
        slip * 0.018,
        baseHipY - 0.075 + bounce * 0.014,
        calib.restHipZ + rock * 0.022
      );
      bones.Hips.rotation.set(0.08, -0.44 + rock * 0.06, -slip * 0.025);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.09, 0.10, slip * 0.02);
    if (bones.Spine1) bones.Spine1.rotation.set(0.07, 0.08, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.07 + bounce * 0.014, 0.14 - rock * 0.04, 0);
    if (bones.UpperChest) bones.UpperChest.rotation.set(0.04, 0.05, 0);
    // Chin tucked low & eyes locked directly forward onto opponent!
    if (bones.Neck) bones.Neck.rotation.set(-0.08, 0.08, 0);
    if (bones.Head) bones.Head.rotation.set(0.06, 0.14 - rock * 0.04, -0.04 + slip * 0.03);

    // Athletic staggered orthodox stance (weight pulsing between lead & rear balls of feet)
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.set(-0.38 - rock * 0.05, 0.12, 0.11);
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.48 + rock * 0.06 - bounce * 0.04;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.10;

    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(0.22 - rock * 0.04, -0.14, -0.11);
    }
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.34 - rock * 0.05 - bounce * 0.04;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.52;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = -0.14;

    // Lead shoulder slightly hunched protecting left jaw; elbows tight against ribs!
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.14, 0.11 + bounce * 0.015);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.12, -0.08 - bounce * 0.015);

    // Lead left hand slightly extended forward probing; right hand glued beside cheekbone!
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.94 + bounce * 0.05 - rock * 0.05, -0.18, 0.12);
    }
    if (bones.LeftLowerArm) {
      bones.LeftLowerArm.rotation.set(-1.26 - bounce * 0.05, -0.22, 0);
    }

    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-0.78 - bounce * 0.04 + rock * 0.03, 0.24, -0.10);
    }
    if (bones.RightLowerArm) {
      bones.RightLowerArm.rotation.set(-1.58 + bounce * 0.04, 0.25, 0);
    }

    setHandCurl(bones, 'Left', 0.98, 0.92);
    setHandCurl(bones, 'Right', 0.98, 0.92);
    finalizeCanonicalPose(bones, clip, timeSec, isMakeHumanRig);
  }
}
