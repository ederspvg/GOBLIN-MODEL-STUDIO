import type { AnimationClipName, FacialExpressionWeights } from '../types/character';
import type { BonesMap } from './ParametricHuman';
import {
  applyExtendedGameAnimation,
  GAME_ANIMATION_CATALOG,
} from './GameActionAnimations';

export const ANIMATION_CLIPS: Array<{ id: AnimationClipName; label: string }> =
  GAME_ANIMATION_CATALOG.map((item) => ({ id: item.id, label: item.label }));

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

function setHandCurl(bones: BonesMap, side: 'Left' | 'Right', curl: number, thumbCurl = curl * 0.75): void {
  const s = side === 'Left' ? 1 : -1;
  // Curl all 5 finger chains cleanly (MakeHuman 53-bone rig + fallback aliases)
  for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
    if (bones[`${side}${finger}1`]) bones[`${side}${finger}1`].rotation.z = -s * curl * 0.75;
    if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * curl * 0.95;
    if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * curl * 0.80;
  }
  if (bones[`${side}Thumb1`]) {
    bones[`${side}Thumb1`].rotation.x = thumbCurl * 0.35;
    bones[`${side}Thumb1`].rotation.z = -s * thumbCurl * 0.36;
  }
  if (bones[`${side}Thumb2`]) {
    bones[`${side}Thumb2`].rotation.z = -s * thumbCurl * 0.48;
  }
  if (bones[`${side}Thumb3`]) {
    bones[`${side}Thumb3`].rotation.z = -s * thumbCurl * 0.42;
  }
}

export function computeAnimatedExpressions(
  base: FacialExpressionWeights,
  clip: AnimationClipName,
  timeSec: number,
  isPlaying: boolean
): FacialExpressionWeights {
  if (!isPlaying || clip === 'T_Pose') return base;

  // Natural periodic double/single blink
  const blinkCycle = timeSec % 4.1;
  const autoBlink =
    blinkCycle > 3.86 ? Math.sin(((blinkCycle - 3.86) / 0.24) * Math.PI) : 0;

  let jaw = base.jaw_open;
  let frown = base.frown_anger;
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
    clip === 'Blade_Slash_Combo' ||
    clip === 'Heavy_Axe_Swing' ||
    clip === 'Stealth_Takedown'
  ) {
    frown = Math.min(1, Math.max(frown, 0.78));
    jaw = Math.min(1, Math.max(jaw, 0.16));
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
    surprise: clip === 'Sprint_Panic_Flee' ? Math.max(base.surprise, 0.35) : base.surprise,
    sneer: base.sneer,
  };
}

function compensateMakeHumanRestPose(bones: BonesMap, isMakeHumanRig: boolean): void {
  if (!isMakeHumanRig) return;
  // MakeHuman base.obj rests in a natural 39.6 deg A-pose; adduct arms & legs cleanly into vertical pose space
  if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z -= 0.56;
  if (bones.RightUpperArm) bones.RightUpperArm.rotation.z += 0.56;
  if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.z -= 0.068;
  if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.z += 0.068;
}

export function applyProceduralAnimationPose(
  bones: BonesMap,
  clip: AnimationClipName,
  timeSec: number,
  baseHipY: number,
  isMakeHumanRig = true
): void {
  // Clean reset of all bones
  for (const bone of Object.values(bones)) {
    bone.rotation.set(0, 0, 0);
  }
  if (bones.Hips) {
    bones.Hips.position.set(0, baseHipY, bones.Hips.position.z);
  }

  if (clip === 'T_Pose') {
    // MakeHuman base.obj is ALREADY in an exact anatomical A-Pose ideal for inspection & sculpting!
    if (!isMakeHumanRig) {
      if (bones.LeftShoulder) bones.LeftShoulder.rotation.z = 0.04;
      if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.04;
      if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = 0.30;
      if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = -0.30;
      if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.06;
      if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.06;
    }
    setHandCurl(bones, 'Left', 0.12);
    setHandCurl(bones, 'Right', 0.12);
    return;
  }

  // Delegate extended 35 full-body gameplay animations cleanly
  if (applyExtendedGameAnimation(bones, clip, timeSec, baseHipY)) {
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 1. IDLE BREATHING (Alive athletic stance, subtle weight shift & eye gaze)
  // =========================================================================
  if (clip === 'Idle_Breathing') {
    const breath = Math.sin(timeSec * 1.9);
    const shift = Math.sin(timeSec * 0.65);

    if (bones.Hips) {
      bones.Hips.position.x = shift * 0.018;
      bones.Hips.position.y = baseHipY - 0.012 + breath * 0.005;
      bones.Hips.rotation.z = -shift * 0.032;
      bones.Hips.rotation.y = -0.06 + shift * 0.035;
    }
    if (bones.Spine) {
      bones.Spine.rotation.x = 0.02 + breath * 0.014;
      bones.Spine.rotation.z = shift * 0.02;
    }
    if (bones.Spine1) bones.Spine1.rotation.x = breath * 0.016;
    if (bones.Chest) {
      bones.Chest.rotation.x = -0.02 + breath * 0.022;
      bones.Chest.rotation.y = 0.05 - shift * 0.025;
    }
    if (bones.UpperChest) bones.UpperChest.rotation.x = breath * 0.015;

    if (bones.Neck) bones.Neck.rotation.y = Math.sin(timeSec * 0.52) * 0.06;
    if (bones.Head) {
      bones.Head.rotation.y = Math.sin(timeSec * 0.52) * 0.11;
      bones.Head.rotation.x = -0.02 + Math.sin(timeSec * 0.38) * 0.035;
    }
    // Natural subtle eye micro-saccades
    const eyeYaw = Math.sin(timeSec * 0.85) * 0.09;
    if (bones.LeftEye) bones.LeftEye.rotation.y = eyeYaw;
    if (bones.RightEye) bones.RightEye.rotation.y = eyeYaw;

    // Clavicles & relaxed arms with soft elbow bend & natural finger curve
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.z = 0.02 + breath * 0.022;
    if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.02 - breath * 0.022;
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.z = 0.11 + breath * 0.02;
      bones.LeftUpperArm.rotation.x = 0.04;
    }
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.z = -0.11 - breath * 0.02;
      bones.RightUpperArm.rotation.x = 0.02;
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.19 - breath * 0.025;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.22 - breath * 0.025;
    if (bones.LeftLowerArmTwist) bones.LeftLowerArmTwist.rotation.y = 0.18;
    if (bones.RightLowerArmTwist) bones.RightLowerArmTwist.rotation.y = -0.18;
    setHandCurl(bones, 'Left', 0.34);
    setHandCurl(bones, 'Right', 0.36);

    // Subtle relaxed stance legs
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.z = 0.045;
      bones.LeftUpperLeg.rotation.x = -0.04;
    }
    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.z = -0.045;
      bones.RightUpperLeg.rotation.x = 0.03;
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.08;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.05;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.04;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.06;
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 2. BIOMECHANICAL WALK CYCLE (Heel-strike -> midstance -> toe-off + figure-8)
  // =========================================================================
  if (clip === 'Walk_Cycle') {
    const u = (timeSec * 0.96) % 1; // ~1.92 steps/sec natural confident walk
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    // Keyframed asymmetric human walk (8 phases around full stride)
    // Negative UpperLeg.x = forward swing, Positive = backward drive
    const thighKeys = [-0.42, -0.14, 0.16, 0.36, 0.24, -0.08, -0.46, -0.52];
    const kneeKeys  = [ 0.08,  0.24, 0.12, 0.26, 0.82,  0.96,  0.54,  0.14];
    const ankleKeys = [-0.14,  0.04, 0.06, 0.28, 0.22, -0.06, -0.12, -0.18];
    const toeKeys   = [ 0.00,  0.00, -0.12, -0.44, -0.12, 0.00, 0.00, 0.00];

    const lThigh = sampleCyclic(u, thighKeys);
    const lKnee = sampleCyclic(u, kneeKeys);
    const lAnkle = sampleCyclic(u, ankleKeys);
    const lToe = sampleCyclic(u, toeKeys);

    const rThigh = sampleCyclic(uR, thighKeys);
    const rKnee = sampleCyclic(uR, kneeKeys);
    const rAnkle = sampleCyclic(uR, ankleKeys);
    const rToe = sampleCyclic(uR, toeKeys);

    // Double-frequency vertical walk arc + lateral weight transfer over stance foot
    const bob = -Math.cos(tau * 2) * 0.024 - 0.018;
    const sway = Math.sin(tau) * 0.026;
    const hipYaw = -Math.cos(tau) * 0.11;
    const hipRoll = Math.sin(tau) * 0.055;

    if (bones.Hips) {
      bones.Hips.position.set(sway, baseHipY + bob, 0);
      bones.Hips.rotation.set(0.03, hipYaw, hipRoll);
    }

    // Counter-rotating spine & chest chain
    if (bones.Spine) {
      bones.Spine.rotation.set(0.03, -hipYaw * 0.45, -hipRoll * 0.45);
    }
    if (bones.Spine1) {
      bones.Spine1.rotation.set(0.02, -hipYaw * 0.55, -hipRoll * 0.35);
    }
    if (bones.Chest) {
      bones.Chest.rotation.set(0.02, -hipYaw * 0.72, -hipRoll * 0.30);
    }
    if (bones.UpperChest) {
      bones.UpperChest.rotation.set(0.01, -hipYaw * 0.45, 0);
    }
    // Head horizon stabilization
    if (bones.Neck) bones.Neck.rotation.set(-0.03, hipYaw * 0.42, 0);
    if (bones.Head) bones.Head.rotation.set(-0.04, hipYaw * 0.48, -hipRoll * 0.18);

    // Legs & feet
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, 0, 0.025);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = lAnkle;
    if (bones.LeftToeBase) bones.LeftToeBase.rotation.x = lToe;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, 0, -0.025);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.RightFoot) bones.RightFoot.rotation.x = rAnkle;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = rToe;

    // Natural counter-phase arm swing with clavicle roll & elbow follow-through
    const armKeys = [0.36, 0.24, -0.06, -0.34, -0.40, -0.22, 0.10, 0.32];
    const elbowKeys = [-0.18, -0.22, -0.34, -0.52, -0.56, -0.38, -0.22, -0.16];
    const lArm = sampleCyclic(u, armKeys);
    const rArm = sampleCyclic(uR, armKeys);

    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -lArm * 0.18, 0.03);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, rArm * 0.18, -0.03);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(lArm, 0, 0.09);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = sampleCyclic(u, elbowKeys);
    if (bones.LeftLowerArmTwist) bones.LeftLowerArmTwist.rotation.y = 0.22;

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(rArm, 0, -0.09);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = sampleCyclic(uR, elbowKeys);
    if (bones.RightLowerArmTwist) bones.RightLowerArmTwist.rotation.y = -0.22;

    setHandCurl(bones, 'Left', 0.38);
    setHandCurl(bones, 'Right', 0.38);
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 3. FFXV-STYLE ATHLETIC SPRINT (Forward drive, high knee, heel-kick,
  //    explosive toe-off, torso counter-twist, clavicle pump & clenched fists)
  // =========================================================================
  if (clip === 'Run_Cycle') {
    const u = (timeSec * 1.48) % 1; // ~2.96 strides/sec energetic FFXV sprint
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    // 8-keyframe asymmetric athletic sprint biomechanics:
    // 0: Midfoot strike -> 1: Max stance absorption -> 2: Explosive toe-off extension ->
    // 3: Flight kick-back -> 4: Snappy heel-to-glute recovery -> 5: Forward whip ->
    // 6: High FFXV knee drive -> 7: Reach down for next strike
    const thighKeys = [-0.62, -0.06,  0.56,  0.74,  0.22, -0.58, -0.96, -0.84];
    const kneeKeys  = [ 0.28,  0.54,  0.22,  0.96,  1.66,  1.48,  0.92,  0.38];
    const ankleKeys = [-0.20, -0.08,  0.48,  0.44,  0.26, -0.06, -0.24, -0.26];
    const toeKeys   = [ 0.00, -0.14, -0.62, -0.16,  0.00,  0.00,  0.00,  0.00];

    const lThigh = sampleCyclic(u, thighKeys);
    const lKnee = sampleCyclic(u, kneeKeys);
    const lAnkle = sampleCyclic(u, ankleKeys);
    const lToe = sampleCyclic(u, toeKeys);

    const rThigh = sampleCyclic(uR, thighKeys);
    const rKnee = sampleCyclic(uR, kneeKeys);
    const rAnkle = sampleCyclic(uR, ankleKeys);
    const rToe = sampleCyclic(uR, toeKeys);

    // Crisp drop at stance absorption, springy airborne flight phase!
    const bobKeys = [-0.075, -0.115, -0.025, 0.055, -0.075, -0.115, -0.025, 0.055];
    const bob = sampleCyclic(u, bobKeys);
    const sway = Math.sin(tau) * 0.032;
    const hipYaw = -Math.cos(tau) * 0.24;
    const hipRoll = Math.sin(tau) * 0.095;
    const impactPulse = Math.sin(tau * 2);

    if (bones.Hips) {
      bones.Hips.position.set(sway, baseHipY + bob, 0);
      bones.Hips.rotation.set(0.14 + impactPulse * 0.025, hipYaw, hipRoll);
    }

    // Athletic FFXV forward torso lean (~24 deg total distributed across 4 spine segments!)
    // + strong counter-rotation across Chest & UpperChest
    if (bones.Spine) {
      bones.Spine.rotation.set(0.11 + impactPulse * 0.018, -hipYaw * 0.35, -hipRoll * 0.45);
    }
    if (bones.Spine1) {
      bones.Spine1.rotation.set(0.10, -hipYaw * 0.58, -hipRoll * 0.35);
    }
    if (bones.Chest) {
      bones.Chest.rotation.set(0.08, -hipYaw * 0.85, -hipRoll * 0.30);
    }
    if (bones.UpperChest) {
      bones.UpperChest.rotation.set(0.05, -hipYaw * 0.52, 0);
    }

    // Head horizon stabilization (keeps character looking intently forward while body leans 24 deg!)
    if (bones.Neck) bones.Neck.rotation.set(-0.18, hipYaw * 0.45, 0);
    if (bones.NeckUpper) bones.NeckUpper.rotation.set(-0.14, hipYaw * 0.35, 0);
    if (bones.Head) {
      bones.Head.rotation.set(-0.12 - impactPulse * 0.02, hipYaw * 0.55, -hipRoll * 0.25);
    }

    // Legs + Ankles + Toe-off flexion
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, -0.04, 0.02);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = lAnkle;
    if (bones.LeftToeBase) bones.LeftToeBase.rotation.x = lToe;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, 0.04, -0.02);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.RightFoot) bones.RightFoot.rotation.x = rAnkle;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = rToe;

    // Aggressive diagonal FFXV arm pump (forward-inward drive, snappy back elbow punch!)
    const armXKeys   = [ 0.72,  0.54, -0.18, -0.84, -1.02, -0.62,  0.12,  0.64];
    const elbowXKeys = [-0.92, -1.06, -1.32, -1.58, -1.66, -1.42, -1.04, -0.88];
    const armInKeys  = [ 0.06,  0.08,  0.16,  0.26,  0.28,  0.20,  0.10,  0.06];

    const lArmX = sampleCyclic(u, armXKeys);
    const lElbowX = sampleCyclic(u, elbowXKeys);
    const lArmIn = sampleCyclic(u, armInKeys);

    const rArmX = sampleCyclic(uR, armXKeys);
    const rElbowX = sampleCyclic(uR, elbowXKeys);
    const rArmIn = sampleCyclic(uR, armInKeys);

    // Clavicle protraction/retraction & elevation during sprint pump
    if (bones.LeftShoulder) {
      bones.LeftShoulder.rotation.set(0, -lArmX * 0.22, 0.05 + Math.max(0, -lArmX) * 0.08);
    }
    if (bones.RightShoulder) {
      bones.RightShoulder.rotation.set(0, rArmX * 0.22, -0.05 - Math.max(0, -rArmX) * 0.08);
    }

    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(lArmX, -lArmIn, 0.16 + Math.max(0, lArmX) * 0.12);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = lElbowX;
    if (bones.LeftLowerArmTwist) bones.LeftLowerArmTwist.rotation.y = 0.32;
    if (bones.LeftHand) bones.LeftHand.rotation.x = -0.08;

    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(rArmX, rArmIn, -0.16 - Math.max(0, rArmX) * 0.12);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = rElbowX;
    if (bones.RightLowerArmTwist) bones.RightLowerArmTwist.rotation.y = -0.32;
    if (bones.RightHand) bones.RightHand.rotation.x = -0.08;

    // Clenched athletic sprint fists!
    setHandCurl(bones, 'Left', 0.92, 0.85);
    setHandCurl(bones, 'Right', 0.92, 0.85);
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 4. ATHLETIC JUMP (Anticipation crouch -> launch -> tuck -> landing)
  // =========================================================================
  if (clip === 'Jump_Action') {
    const u = (timeSec * 0.72) % 1;
    // 0.0-0.22: crouch anticipation | 0.22-0.75: airborne arc | 0.75-1.0: landing absorption
    let hipY = 0;
    let spineLean = 0.05;
    let lThigh = 0;
    let rThigh = 0;
    let lKnee = 0.1;
    let rKnee = 0.1;
    let ankle = 0;
    let armX = 0;
    let armZ = 0.15;
    let elbow = -0.3;

    if (u < 0.22) {
      const k = Math.sin((u / 0.22) * Math.PI * 0.5);
      hipY = -0.22 * k;
      spineLean = 0.26 * k;
      lThigh = -0.68 * k;
      rThigh = -0.62 * k;
      lKnee = 1.25 * k;
      rKnee = 1.18 * k;
      ankle = -0.45 * k;
      armX = 0.78 * k;
      armZ = 0.22;
      elbow = -0.55 * k;
    } else if (u < 0.76) {
      const airT = (u - 0.22) / 0.54;
      const arc = Math.sin(airT * Math.PI);
      hipY = lerp(-0.12, 0.36, arc);
      spineLean = lerp(0.18, 0.06, arc);
      lThigh = lerp(0.24, -0.92, arc);
      rThigh = lerp(0.18, -0.48, arc);
      lKnee = lerp(0.20, 1.38, arc);
      rKnee = lerp(0.18, 0.92, arc);
      ankle = lerp(0.45, 0.28, arc);
      armX = lerp(-0.95, -0.55, arc);
      armZ = 0.28 + arc * 0.52;
      elbow = -0.92;
    } else {
      const landT = (u - 0.76) / 0.24;
      const absorb = Math.sin(landT * Math.PI);
      hipY = -0.20 * absorb;
      spineLean = 0.28 * absorb;
      lThigh = -0.66 * absorb;
      rThigh = -0.58 * absorb;
      lKnee = 1.20 * absorb;
      rKnee = 1.12 * absorb;
      ankle = -0.38 * absorb;
      armX = 0.42 * absorb;
      armZ = 0.26;
      elbow = -0.65 * absorb;
    }

    if (bones.Hips) bones.Hips.position.y = baseHipY + hipY;
    if (bones.Spine) bones.Spine.rotation.x = spineLean * 0.5;
    if (bones.Chest) bones.Chest.rotation.x = spineLean * 0.5;
    if (bones.Neck) bones.Neck.rotation.x = -spineLean * 0.4;
    if (bones.Head) bones.Head.rotation.x = -spineLean * 0.4;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = lThigh;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = rThigh;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = ankle;
    if (bones.RightFoot) bones.RightFoot.rotation.x = ankle;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(armX, 0, armZ);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(armX * 0.9, 0, -armZ);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = elbow;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = elbow;
    setHandCurl(bones, 'Left', 0.75);
    setHandCurl(bones, 'Right', 0.75);
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 5. EXPRESSIVE DIALOGUE & HAND GESTURES (Noir detective conversation)
  // =========================================================================
  if (clip === 'Talk_Gesture') {
    const t = timeSec * 2.3;
    const sway = Math.sin(t * 0.55);

    if (bones.Hips) {
      bones.Hips.position.set(sway * 0.02, baseHipY - 0.01, 0);
      bones.Hips.rotation.y = -0.08 + sway * 0.05;
    }
    if (bones.Spine) bones.Spine.rotation.set(0.03, sway * 0.04, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.02, 0.06 + Math.sin(t * 0.8) * 0.06, 0);
    if (bones.Neck) bones.Neck.rotation.y = Math.sin(t * 0.65) * 0.08;
    if (bones.Head) {
      bones.Head.rotation.y = Math.sin(t * 0.7) * 0.16;
      bones.Head.rotation.x = Math.sin(t * 1.3) * 0.065;
      bones.Head.rotation.z = Math.cos(t * 0.5) * 0.05;
    }
    if (bones.RightShoulder) bones.RightShoulder.rotation.z = -0.05 - Math.sin(t) * 0.03;
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-0.46 + Math.sin(t) * 0.18, 0.12, -0.20);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.95 + Math.cos(t * 1.4) * 0.24;
    if (bones.RightLowerArmTwist) bones.RightLowerArmTwist.rotation.y = -0.55 + Math.sin(t * 1.1) * 0.3;
    if (bones.RightHand) bones.RightHand.rotation.x = Math.sin(t * 1.8) * 0.18;

    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.26 + Math.cos(t * 0.8) * 0.10, -0.08, 0.14);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.68 + Math.sin(t * 1.1) * 0.14;
    if (bones.LeftLowerArmTwist) bones.LeftLowerArmTwist.rotation.y = 0.42;

    // Open expressive fingers while speaking
    setHandCurl(bones, 'Right', 0.18 + Math.max(0, Math.sin(t * 1.4)) * 0.22);
    setHandCurl(bones, 'Left', 0.26);
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
    return;
  }

  // =========================================================================
  // 6. COMBAT READY (Tense RE4 / FFXV low-center guard stance)
  // =========================================================================
  if (clip === 'Combat_Ready') {
    const t = timeSec * 3.1;
    const bounce = Math.sin(t);

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.10 + bounce * 0.015, 0);
      bones.Hips.rotation.set(0.08, -0.44, 0.03);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.09, 0.12, 0);
    if (bones.Spine1) bones.Spine1.rotation.set(0.06, 0.10, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.07 + bounce * 0.018, 0.14, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.10, 0.12, 0);
    if (bones.Head) bones.Head.rotation.set(-0.10, 0.24, -0.04);

    // Wide grounded combat legs
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.46, 0.16, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.62;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.18;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.28, -0.14, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.56;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.24;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = -0.22;

    // Guarded fists up with breathing bounce
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, 0.14, 0.08);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, -0.12, -0.06);

    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.88 + bounce * 0.04, -0.32, 0.26);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.25 - bounce * 0.04;
    if (bones.LeftLowerArmTwist) bones.LeftLowerArmTwist.rotation.y = 0.45;

    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-0.98 - bounce * 0.04, 0.36, -0.24);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.32 + bounce * 0.04;
    if (bones.RightLowerArmTwist) bones.RightLowerArmTwist.rotation.y = -0.45;

    setHandCurl(bones, 'Left', 0.96, 0.90);
    setHandCurl(bones, 'Right', 0.96, 0.90);
    compensateMakeHumanRestPose(bones, isMakeHumanRig);
  }
}
