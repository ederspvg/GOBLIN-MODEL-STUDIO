import * as THREE from 'three';
import type { AnimationClipName } from '../types/character';
import type { BonesMap } from './ParametricHuman';
import type { CanonicalRigCalib } from './RigAndAnimations';
import { PROP_GROUP_OFFSETS } from './HeldPropPreview';

// Reusable scratch math objects (zero per-frame GC allocation)
const _vS = new THREE.Vector3();
const _vT = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vBend = new THREE.Vector3();
const _vU = new THREE.Vector3();
const _vF = new THREE.Vector3();
const _vX = new THREE.Vector3();
const _vY = new THREE.Vector3();
const _vZ = new THREE.Vector3();
const _vTmp1 = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _vTmp3 = new THREE.Vector3();
const _vPalmOff = new THREE.Vector3();
const _vRightPalmW = new THREE.Vector3();
const _vLeftPalmW = new THREE.Vector3();
const _vRSh = new THREE.Vector3();
const _vLSh = new THREE.Vector3();
const _vChest = new THREE.Vector3();
const _vHead = new THREE.Vector3();
const _vHips = new THREE.Vector3();
const _vPoleW = new THREE.Vector3();
const _vPropOrigin = new THREE.Vector3();
const _vLocalPt = new THREE.Vector3();
const _vAimFwd = new THREE.Vector3();
const _vAimUp = new THREE.Vector3();
const _vFingerDir = new THREE.Vector3();
const _vPalmNorm = new THREE.Vector3();

const _mBasis = new THREE.Matrix4();
const _qParentW = new THREE.Quaternion();
const _qInvParentW = new THREE.Quaternion();
const _qUpperCanonW = new THREE.Quaternion();
const _qLowerHinge = new THREE.Quaternion();
const _qLowerNoTwistW = new THREE.Quaternion();
const _qRel = new THREE.Quaternion();
const _qTwistY = new THREE.Quaternion();
const _qLowerCanonW = new THREE.Quaternion();
const _qHandCanonW = new THREE.Quaternion();
const _qLeftHandCanonW = new THREE.Quaternion();
const _qAimW = new THREE.Quaternion();
const _qPropW = new THREE.Quaternion();
const _qPropRot = new THREE.Quaternion();
const _qWheelW = new THREE.Quaternion();
const _qSteerSpin = new THREE.Quaternion();
const _qTmp = new THREE.Quaternion();
const _qIdentity = new THREE.Quaternion();
const _eTmp = new THREE.Euler();

const _qRxPlus90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const _qRxMinus90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Builds a right-handed world quaternion where local +Z = fwd and local +Y ≈ up.
 */
function buildForwardUpQuat(fwd: THREE.Vector3, up: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _vZ.copy(fwd).normalize();
  _vX.crossVectors(up, _vZ);
  if (_vX.lengthSq() < 1e-6) {
    _vX.set(1, 0, 0);
  } else {
    _vX.normalize();
  }
  _vY.crossVectors(_vZ, _vX).normalize();
  _mBasis.makeBasis(_vX, _vY, _vZ);
  return out.setFromRotationMatrix(_mBasis).normalize();
}

/**
 * Builds a canonical LeftHand world quaternion where:
 *   -X (left palm normal) = palmNormal (points out of palm toward gripped object)
 *   -Y (fingers direction) = fingersDir (points from wrist toward knuckles/tips)
 *   +Z (thumb radial side) = palmNormal × fingersDir
 */
function buildLeftHandCanonQuat(
  palmNormal: THREE.Vector3,
  fingersDir: THREE.Vector3,
  out: THREE.Quaternion
): THREE.Quaternion {
  _vY.copy(fingersDir).normalize().negate(); // +Y = opposite of fingers
  // Orthonormalize palmNormal against fingersDir
  _vX.copy(palmNormal).addScaledVector(_vY, -palmNormal.dot(_vY));
  if (_vX.lengthSq() < 1e-6) {
    _vX.set(-1, 0, 0);
  } else {
    _vX.normalize();
  }
  _vX.negate(); // +X = opposite of palm normal (back of left hand)
  _vZ.crossVectors(_vX, _vY).normalize();
  _vX.crossVectors(_vY, _vZ).normalize();
  _mBasis.makeBasis(_vX, _vY, _vZ);
  return out.setFromRotationMatrix(_mBasis).normalize();
}

/**
 * Builds a canonical RightHand world quaternion where:
 *   +X (right palm normal) = palmNormal (points out of palm toward gripped object)
 *   -Y (fingers direction) = fingersDir
 *   +Z (thumb radial side) = palmNormal × (-fingersDir) = (-palmNormal) × fingersDir
 */
function buildRightHandCanonQuat(
  palmNormal: THREE.Vector3,
  fingersDir: THREE.Vector3,
  out: THREE.Quaternion
): THREE.Quaternion {
  _vY.copy(fingersDir).normalize().negate();
  _vX.copy(palmNormal).addScaledVector(_vY, -palmNormal.dot(_vY));
  if (_vX.lengthSq() < 1e-6) {
    _vX.set(1, 0, 0);
  } else {
    _vX.normalize();
  }
  _vZ.crossVectors(_vX, _vY).normalize();
  _vX.crossVectors(_vY, _vZ).normalize();
  _mBasis.makeBasis(_vX, _vY, _vZ);
  return out.setFromRotationMatrix(_mBasis).normalize();
}

/**
 * Computes the virtual world origin and world quaternion of the RightHand prop anchor
 * (identical to HeldPropPreview's anchorGroup, even when preview props are detached for GLB export!).
 */
function getRightPropAnchorWorld(
  bones: BonesMap,
  calib: CanonicalRigCalib,
  doRetarget: boolean,
  outOrigin: THREE.Vector3,
  outQuat: THREE.Quaternion
): boolean {
  const hand = bones.RightHand;
  if (!hand) return false;
  hand.updateWorldMatrix(true, false);
  const qHandW = _qTmp;
  hand.getWorldQuaternion(qHandW);
  const invCHand = doRetarget ? (calib.invCanonQuat.get('RightHand') || _qIdentity) : _qIdentity;

  // P_anchor = P_hand + Q_hand * rightPalmLocalOffset
  outOrigin.copy(calib.rightPalmLocalOffset).applyQuaternion(qHandW);
  _vTmp1.setFromMatrixPosition(hand.matrixWorld);
  outOrigin.add(_vTmp1);

  // Q_anchor = Q_hand * inv(C_RightHand) * Rx(+90°)
  outQuat.copy(qHandW).multiply(invCHand).multiply(_qRxPlus90).normalize();
  return true;
}

/**
 * Exact Analytical 2-Bone Arm IK Solver (Law of Cosines) in Canonical Retargeted Space.
 * Places the palm center (or wrist) accurately at `targetPalmWorld`, keeps elbow strictly on its
 * anatomical hinge plane toward `elbowPoleWorld`, distributes 55% of forearm pronation/supination
 * twist cleanly onto LowerArm to eliminate wrist candy-wrapper pinch, and sets exact Hand orientation.
 */
export function solveTwoBoneArmIK(
  bones: BonesMap,
  calib: CanonicalRigCalib,
  side: 'Left' | 'Right',
  targetPalmWorld: THREE.Vector3,
  elbowPoleWorld: THREE.Vector3,
  desiredHandCanonWorld: THREE.Quaternion | null,
  doRetarget: boolean
): void {
  const upperName = `${side}UpperArm`;
  const lowerName = `${side}LowerArm`;
  const twistName = `${side}LowerArmTwist`;
  const handName = `${side}Hand`;

  const upperBone = bones[upperName];
  const lowerBone = bones[lowerName];
  const twistBone = bones[twistName];
  const handBone = bones[handName];
  if (!upperBone || !lowerBone || !handBone) return;

  // Ensure shoulder parent chain world matrices are current
  if (upperBone.parent) {
    upperBone.parent.updateWorldMatrix(true, false);
    upperBone.parent.getWorldQuaternion(_qParentW);
  } else {
    _qParentW.identity();
  }
  upperBone.updateWorldMatrix(true, false);
  _vS.setFromMatrixPosition(upperBone.matrixWorld);

  // Measure exact bone lengths from live rig hierarchy
  const L1 = lowerBone.position.length();
  const hasTwistParent = !!(twistBone && handBone.parent === twistBone);
  const L2 = hasTwistParent
    ? twistBone!.position.length() + handBone.position.length()
    : handBone.position.length();
  if (L1 < 0.02 || L2 < 0.02) return;

  const cUpper = doRetarget ? (calib.canonQuat.get(upperName) || _qIdentity) : _qIdentity;
  const invCUpper = doRetarget ? (calib.invCanonQuat.get(upperName) || _qIdentity) : _qIdentity;
  const cLower = doRetarget ? (calib.canonQuat.get(lowerName) || _qIdentity) : _qIdentity;
  const invCLower = doRetarget ? (calib.invCanonQuat.get(lowerName) || _qIdentity) : _qIdentity;
  const cHand = doRetarget ? (calib.canonQuat.get(handName) || _qIdentity) : _qIdentity;

  // Offset target from Palm Center back to Wrist Joint using desired hand orientation
  const palmCanonOff = side === 'Right' ? calib.rightPalmCanonOffset : calib.leftPalmCanonOffset;
  _vT.copy(targetPalmWorld);
  if (desiredHandCanonWorld) {
    _vPalmOff.copy(palmCanonOff).applyQuaternion(desiredHandCanonWorld);
    _vT.sub(_vPalmOff);
  }

  // Analytical 2-Bone Law of Cosines
  _vD.subVectors(_vT, _vS);
  const rawDist = _vD.length();
  if (rawDist < 1e-4) return;

  const minDist = Math.abs(L1 - L2) + 0.015;
  const maxDist = (L1 + L2) * 0.992;
  const dist = clamp(rawDist, minDist, maxDist);

  _vDir.copy(_vD).divideScalar(rawDist);

  // Pole direction projected perpendicular to shoulder->wrist line
  _vPole.subVectors(elbowPoleWorld, _vS);
  _vBend.copy(_vPole).addScaledVector(_vDir, -_vPole.dot(_vDir));
  if (_vBend.lengthSq() < 1e-6) {
    _vBend.set(side === 'Left' ? 0.5 : -0.5, -0.85, -0.2);
    _vBend.addScaledVector(_vDir, -_vBend.dot(_vDir));
  }
  _vBend.normalize();

  const cosAlpha = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // World elbow position E
  _vE.copy(_vS)
    .addScaledVector(_vDir, L1 * cosAlpha)
    .addScaledVector(_vBend, L1 * sinAlpha);

  // Desired world directions for upper arm and forearm
  _vU.subVectors(_vE, _vS).normalize();
  // Recompute clamped target wrist position at exact reach distance
  _vTmp1.copy(_vS).addScaledVector(_vDir, dist);
  _vF.subVectors(_vTmp1, _vE).normalize();

  // Elbow flexion angle beta >= 0 (in canonical space, LowerArm bends via Rx(-beta))
  const cosBeta = clamp(_vU.dot(_vF), -1, 1);
  const beta = Math.acos(cosBeta);

  // Build UpperArm canonical world frame:
  //   -Y = uDir (shoulder -> elbow)
  //   +Z = elbow flexion interior direction (fDir component perpendicular to uDir, or -bendDir if nearly straight)
  //   +X = Y × Z
  _vY.copy(_vU).negate();
  _vZ.copy(_vF).addScaledVector(_vU, -_vF.dot(_vU));
  if (_vZ.lengthSq() < 1e-6) {
    _vZ.copy(_vBend).negate();
  } else {
    _vZ.normalize();
  }
  _vX.crossVectors(_vY, _vZ).normalize();
  _vZ.crossVectors(_vX, _vY).normalize();
  _mBasis.makeBasis(_vX, _vY, _vZ);
  _qUpperCanonW.setFromRotationMatrix(_mBasis).normalize();

  // UpperArm local quaternion: inv(Q_parent_world) * Q_upper_canon_world * C_UpperArm
  _qInvParentW.copy(_qParentW).invert();
  upperBone.quaternion.copy(_qInvParentW).multiply(_qUpperCanonW).multiply(cUpper).normalize();

  // Forearm hinge bend Rx(-beta) + smooth pronation/supination twist distribution
  _qLowerHinge.setFromAxisAngle(_axisX, -beta);
  _qLowerNoTwistW.copy(_qUpperCanonW).multiply(_qLowerHinge).normalize();

  let forearmTwist = 0;
  if (desiredHandCanonWorld) {
    // Relative rotation from un-twisted forearm to desired hand orientation
    _qRel.copy(_qLowerNoTwistW).invert().multiply(desiredHandCanonWorld).normalize();
    // Extract twist around canonical longitudinal forearm axis +Y
    const qy = _qRel.y;
    const qw = _qRel.w;
    const len = Math.hypot(qy, qw);
    if (len > 1e-5) {
      let twistAngle = 2 * Math.atan2(qy / len, qw / len);
      if (twistAngle > Math.PI) twistAngle -= Math.PI * 2;
      if (twistAngle < -Math.PI) twistAngle += Math.PI * 2;
      forearmTwist = clamp(twistAngle * 0.55, -1.35, 1.35);
    }
  }

  _qTwistY.setFromAxisAngle(_axisY, forearmTwist);
  // A_lower = Rx(-beta) * Ry(forearmTwist)
  // Note: Ry(forearmTwist) twists around (0, -L2, 0), preserving exact wrist position!
  _qTmp.copy(_qLowerHinge).multiply(_qTwistY).normalize();
  lowerBone.quaternion.copy(invCUpper).multiply(_qTmp).multiply(cLower).normalize();

  if (hasTwistParent && twistBone) {
    twistBone.quaternion.identity();
  }

  // Exact Hand orientation in local space
  if (desiredHandCanonWorld) {
    _qLowerCanonW.copy(_qUpperCanonW).multiply(_qTmp).normalize();
    _qRel.copy(_qLowerCanonW).invert().multiply(desiredHandCanonWorld).normalize();
    handBone.quaternion.copy(invCLower).multiply(_qRel).multiply(cHand).normalize();
  } else {
    handBone.quaternion.copy(invCLower).multiply(cHand).normalize();
  }

  upperBone.updateMatrixWorld(true);
}

/**
 * Evaluates a point in a prop's local mesh space into world space using the RightHand virtual anchor.
 */
function propPointToWorld(
  anchorOrigin: THREE.Vector3,
  anchorQuat: THREE.Quaternion,
  propOffset: { x: number; y: number; z: number; rotX?: number; rotY?: number },
  localX: number,
  localY: number,
  localZ: number,
  out: THREE.Vector3
): THREE.Vector3 {
  _vLocalPt.set(localX, localY, localZ);
  if (propOffset.rotX || propOffset.rotY) {
    _eTmp.set(propOffset.rotX || 0, propOffset.rotY || 0, 0, 'XYZ');
    _qPropRot.setFromEuler(_eTmp);
    _vLocalPt.applyQuaternion(_qPropRot);
  }
  _vLocalPt.x += propOffset.x;
  _vLocalPt.y += propOffset.y;
  _vLocalPt.z += propOffset.z;
  return out.copy(_vLocalPt).applyQuaternion(anchorQuat).add(anchorOrigin);
}

/**
 * Applies exact two-handed weapon, equipment, and steering-wheel Arm IK onto the grounded skeleton.
 * Runs inside finalizeCanonicalPose so BOTH live 3D preview and Godot 4.8 .glb exports match identically.
 */
export function applyTwoHandedClipIK(
  bones: BonesMap,
  calib: CanonicalRigCalib,
  clip: AnimationClipName,
  timeSec: number,
  doRetarget: boolean
): void {
  const rootObj = bones.Root || bones.Hips;
  if (!rootObj || !bones.RightUpperArm || !bones.LeftUpperArm || !bones.RightHand || !bones.LeftHand) {
    return;
  }

  const needsIK =
    clip === 'Rifle_Aim_Shoot' ||
    clip === 'Pistol_Aim_Shoot' ||
    clip === 'Cover_Peek_Shoot' ||
    clip === 'Weapon_Reload' ||
    clip === 'Heavy_Axe_Swing' ||
    clip === 'Photo_Camera_Shoot' ||
    clip === 'Smartphone_Inspect' ||
    clip === 'Drive_Car_Steer' ||
    clip === 'Pilot_Boat_Helm' ||
    clip === 'Flashlight_Search';

  if (!needsIK) return;

  rootObj.updateMatrixWorld(true);
  _vRSh.setFromMatrixPosition(bones.RightUpperArm.matrixWorld);
  _vLSh.setFromMatrixPosition(bones.LeftUpperArm.matrixWorld);
  if (bones.Chest) _vChest.setFromMatrixPosition(bones.Chest.matrixWorld);
  else _vChest.copy(_vRSh).lerp(_vLSh, 0.5);
  if (bones.Head) _vHead.setFromMatrixPosition(bones.Head.matrixWorld);
  else _vHead.copy(_vChest).add(_vTmp1.set(0, 0.24, 0));
  if (bones.Hips) _vHips.setFromMatrixPosition(bones.Hips.matrixWorld);

  const armLen =
    (bones.RightLowerArm ? bones.RightLowerArm.position.length() : 0.29) +
    bones.RightHand.position.length();
  const s = clamp(armLen / 0.56, 0.72, 1.35);

  // =========================================================================
  // 1. RIFLE / SHOTGUN: TWO-HANDED SHOULDER-WELDED AIM & RECOIL
  // =========================================================================
  if (clip === 'Rifle_Aim_Shoot') {
    const u = (timeSec * 0.85) % 1;
    const recoil = u > 0.40 && u < 0.60 ? Math.sin(((u - 0.40) / 0.20) * Math.PI) : 0;
    const swayX = Math.sin(timeSec * 1.45) * 0.008;
    const swayY = Math.cos(timeSec * 1.85) * 0.006;

    // Right palm sits cleanly ahead of right shoulder pocket so buttstock (z = -0.245) welds to shoulder!
    _vRightPalmW.set(
      _vRSh.x + 0.045 * s + swayX,
      _vRSh.y - 0.055 * s + swayY + recoil * 0.012,
      _vRSh.z + 0.255 * s - recoil * 0.028
    );

    // Aim rifle barrel dead-straight forward (+Z) with crisp recoil climb
    _vAimFwd.set(swayX * 1.6, 0.015 + recoil * 0.11 + swayY * 1.2, 1).normalize();
    _vAimUp.set(0, 1, 0);
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    // Right elbow tucked naturally down and slightly out
    _vPoleW.set(_vRSh.x - 0.28 * s, _vRSh.y - 0.42 * s, _vRSh.z - 0.10 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    // Compute exact world position of rifle handguard underside (handguard spans z = 0.20..0.42)
    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      const forendZ = clamp(0.235 + 0.055 * s, 0.235, 0.295);
      propPointToWorld(
        _vPropOrigin,
        _qPropW,
        PROP_GROUP_OFFSETS.rifle,
        0.004,
        0.022,
        forendZ,
        _vLeftPalmW
      );

      // Left palm cradles the underside of the handguard (palm facing up & slightly inward, fingers wrapping right-forward)
      _vPalmNorm.set(-0.18, 0.95, 0.22).normalize();
      _vFingerDir.set(-0.82, 0.18, 0.54).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      // Left elbow drops cleanly underneath the rifle for authentic shooting support!
      _vPoleW.set(_vLSh.x + 0.12 * s, _vLSh.y - 0.55 * s, _vLSh.z + 0.15 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 2. PISTOL: TWO-HANDED TACTICAL AIM & DOUBLE-TAP RECOIL
  // =========================================================================
  if (clip === 'Pistol_Aim_Shoot') {
    const u = (timeSec * 0.92) % 1;
    const kick1 = u > 0.30 && u < 0.46 ? Math.sin(((u - 0.30) / 0.16) * Math.PI) : 0;
    const kick2 = u > 0.62 && u < 0.78 ? Math.sin(((u - 0.62) / 0.16) * Math.PI) : 0;
    const recoil = Math.max(kick1, kick2);
    const breath = Math.sin(timeSec * 2.1) * 0.008;

    // Right palm centered along right-eye sightline
    _vRightPalmW.set(
      (_vRSh.x + _vLSh.x) * 0.5 - 0.025 * s,
      _vRSh.y - 0.035 * s + breath + recoil * 0.025,
      Math.max(_vRSh.z, _vLSh.z) + armLen * 0.78 - recoil * 0.022
    );

    _vAimFwd.set(0, 0.01 + recoil * 0.22, 1).normalize();
    _vAimUp.set(0, 1, 0);
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.34 * s, _vRSh.y - 0.38 * s, _vRSh.z + 0.12 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    // Left palm wraps snugly around the left/front side of the pistol grip & right hand!
    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      propPointToWorld(
        _vPropOrigin,
        _qPropW,
        PROP_GROUP_OFFSETS.pistol,
        0.022,
        -0.012,
        0.008,
        _vLeftPalmW
      );
      _vPalmNorm.set(-0.96, 0.14, -0.22).normalize();
      _vFingerDir.set(-0.22, -0.10, 0.97).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.32 * s, _vLSh.y - 0.40 * s, _vLSh.z + 0.14 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 3. COVER PEEK & SHOOT: TWO-HANDED PISTOL TUCK -> PEEK AIM -> FIRE
  // =========================================================================
  if (clip === 'Cover_Peek_Shoot') {
    const u = (timeSec * 0.48) % 1;
    const peek = u > 0.25 && u < 0.78 ? Math.sin(((u - 0.25) / 0.53) * Math.PI) : 0;
    const fire = u > 0.46 && u < 0.58 ? Math.sin(((u - 0.46) / 0.12) * Math.PI) : 0;

    // Smoothly extends from tucked close-quarters chest ready to full forward sightline
    _vRightPalmW.set(
      (_vRSh.x + _vLSh.x) * 0.5 - 0.04 * s - peek * 0.03 * s,
      _vRSh.y - 0.11 * s + peek * 0.08 * s + fire * 0.022,
      Math.max(_vRSh.z, _vLSh.z) + (0.28 + peek * 0.46) * armLen - fire * 0.02
    );

    // Pistol tilts slightly inward while tucked behind cover, snaps dead-straight +Z when peeking
    _vAimFwd.set((1 - peek) * 0.24, 0.02 + fire * 0.20, 1).normalize();
    _vAimUp.set((1 - peek) * 0.14, 1, 0).normalize();
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.30 * s, _vRSh.y - 0.42 * s, _vRSh.z + 0.05 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      propPointToWorld(
        _vPropOrigin,
        _qPropW,
        PROP_GROUP_OFFSETS.pistol,
        0.022,
        -0.012,
        0.008,
        _vLeftPalmW
      );
      _vPalmNorm.set(-0.96, 0.15, -0.20).normalize();
      _vFingerDir.set(-0.20, -0.10, 0.97).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.28 * s, _vLSh.y - 0.42 * s, _vLSh.z + 0.10 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 4. WEAPON RELOAD: MAG DROP -> HIP POUCH -> SLAP MAG IN -> RACK SLIDE
  // =========================================================================
  if (clip === 'Weapon_Reload') {
    const u = (timeSec * 0.64) % 1;
    const rack = u > 0.80 ? Math.sin(((u - 0.80) / 0.20) * Math.PI) : 0;

    // Right hand holds pistol comfortably in chest workspace canted inward for easy reload
    _vRightPalmW.set(
      (_vRSh.x + _vLSh.x) * 0.5 - 0.03 * s,
      _vRSh.y - 0.09 * s + rack * 0.015,
      Math.max(_vRSh.z, _vLSh.z) + 0.30 * s - rack * 0.02
    );
    _vAimFwd.set(0.28, 0.14, 0.95).normalize();
    _vAimUp.set(-0.32, 0.94, 0.05).normalize();
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.26 * s, _vRSh.y - 0.44 * s, _vRSh.z - 0.02 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      // Exact magazine well and top-slide positions in world space
      const magWell = _vTmp2;
      const slidePt = _vTmp3;
      propPointToWorld(_vPropOrigin, _qPropW, PROP_GROUP_OFFSETS.pistol, 0.014, -0.055, 0.0, magWell);
      propPointToWorld(
        _vPropOrigin,
        _qPropW,
        PROP_GROUP_OFFSETS.pistol,
        0.018,
        0.048,
        0.065 - rack * 0.055,
        slidePt
      );

      // Left hip belt pouch target
      _vLeftPalmW.set(_vHips.x + 0.19 * s, _vHips.y - 0.01 * s, _vHips.z + 0.06 * s);

      if (u < 0.22) {
        // Eject / pull mag from magazine well
        const k = Math.sin((u / 0.22) * Math.PI * 0.5);
        _vLeftPalmW.copy(magWell).addScaledVector(_vAimUp, -k * 0.04);
      } else if (u < 0.62) {
        // Smooth arc down to left belt pouch and back up to magazine well
        const k = Math.sin(((u - 0.22) / 0.40) * Math.PI);
        _vLeftPalmW.lerpVectors(magWell, _vLeftPalmW, k);
      } else if (u < 0.80) {
        // Firmly insert & slap magazine into magazine well
        const k = Math.sin(((u - 0.62) / 0.18) * Math.PI);
        _vLeftPalmW.copy(magWell).addScaledVector(_vAimUp, -(1 - k) * 0.025);
      } else {
        // Reach over top slide and rack backward
        const blend = clamp((u - 0.80) / 0.06, 0, 1);
        _vLeftPalmW.lerpVectors(magWell, slidePt, blend);
      }

      _vPalmNorm.set(-0.75, 0.55, 0.35).normalize();
      _vFingerDir.set(-0.55, -0.25, 0.80).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.26 * s, _vLSh.y - 0.44 * s, _vLSh.z + 0.06 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 5. HEAVY AXE / BAT SWING: TWO-HANDED OVERHEAD WINDUP -> CLEAVE -> RECOVERY
  // =========================================================================
  if (clip === 'Heavy_Axe_Swing') {
    const u = (timeSec * 0.72) % 1;
    // Smooth periodic overhead-to-low-cleave arc angle (in sagittal plane centered in front of torso)
    // -2.0 rad = high overhead behind head, 0.0 = straight out chest level, +0.95 = low follow-through
    const keys = [-0.55, -1.65, -2.10, -1.95, 0.15, 0.88, 0.42, -0.25];
    const n = keys.length;
    const scaled = (((u % 1) + 1) % 1) * n;
    const i0 = Math.floor(scaled) % n;
    const i1 = (i0 + 1) % n;
    const iPrev = (i0 - 1 + n) % n;
    const iNext = (i0 + 2) % n;
    const ft = scaled - Math.floor(scaled);
    const ft2 = ft * ft;
    const ft3 = ft2 * ft;
    const arc =
      0.5 *
      (2 * keys[i0] +
        (-keys[iPrev] + keys[i1]) * ft +
        (2 * keys[iPrev] - 5 * keys[i0] + 4 * keys[i1] - keys[iNext]) * ft2 +
        (-keys[iPrev] + 3 * keys[i0] - 3 * keys[i1] + keys[iNext]) * ft3);

    // Center of shoulder bridge
    const midShX = (_vRSh.x + _vLSh.x) * 0.5;
    const midShY = (_vRSh.y + _vLSh.y) * 0.5;
    const midShZ = (_vRSh.z + _vLSh.z) * 0.5;
    const swingR = armLen * 0.72;

    // Right hand swings along centered vertical/diagonal cleave arc within comfortable 2-hand reach!
    _vRightPalmW.set(
      midShX - 0.04 * s + Math.sin(arc) * 0.05 * s,
      midShY - Math.sin(arc) * swingR,
      midShZ + Math.cos(arc) * swingR * 0.85 + 0.06 * s
    );

    // Axe head sweeps forward along the cleave arc
    _vAimFwd.set(0.08, -Math.sin(arc + 0.35), Math.cos(arc + 0.35)).normalize();
    _vAimUp.set(0, Math.cos(arc + 0.35), Math.sin(arc + 0.35)).normalize();
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.34 * s, _vRSh.y - 0.25 * s, _vRSh.z + 0.14 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      // Left palm locks directly onto the lower wooden shaft right below RightHand (y = -0.095)!
      propPointToWorld(_vPropOrigin, _qPropW, PROP_GROUP_OFFSETS.axe, 0.0, -0.095, 0.0, _vLeftPalmW);

      _eTmp.set(PROP_GROUP_OFFSETS.axe.rotX, 0, 0, 'XYZ');
      _qPropRot.setFromEuler(_eTmp);
      _qTmp.copy(_qPropW).multiply(_qPropRot);
      const shaftUp = _vTmp2.set(0, 1, 0).applyQuaternion(_qTmp).normalize();
      const shaftFwd = _vTmp3.set(0, 0, 1).applyQuaternion(_qTmp).normalize();

      _vPalmNorm.set(-shaftFwd.x * 0.25 - 0.88, -0.15, shaftFwd.z * 0.25).normalize();
      _vFingerDir.crossVectors(shaftUp, _vPalmNorm).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.34 * s, _vLSh.y - 0.25 * s, _vLSh.z + 0.14 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 6. PHOTO CAMERA SHOOT: LEVEL VIEWFINDER AT EYE + LEFT HAND CRADLES LENS
  // =========================================================================
  if (clip === 'Photo_Camera_Shoot') {
    const u = (timeSec * 0.46) % 1;
    const raise = u < 0.22 ? u / 0.22 : u > 0.82 ? (1 - u) / 0.18 : 1;
    const pan = Math.sin(u * Math.PI * 2) * 0.22 * raise;

    // Smoothly lift camera from chest ready right up in front of right eye
    _vRightPalmW.set(
      _vHead.x - 0.065 * s + Math.sin(pan) * 0.12 * s,
      _vChest.y + (0.04 + raise * 0.22) * s,
      _vHead.z + (0.24 + raise * 0.04) * s
    );

    // Camera lens dead-horizontal straight ahead (with pan yaw)
    _vAimFwd.set(Math.sin(pan), (1 - raise) * -0.18, Math.cos(pan)).normalize();
    _vAimUp.set(0, 1, 0);
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.30 * s, _vRSh.y - 0.42 * s, _vRSh.z + 0.08 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      // Left palm cradles bottom-left of camera body / lens barrel
      propPointToWorld(_vPropOrigin, _qPropW, PROP_GROUP_OFFSETS.camera, 0.048, -0.025, 0.035, _vLeftPalmW);
      _vPalmNorm.set(-0.45, 0.86, 0.20).normalize();
      _vFingerDir.set(-0.65, 0.15, 0.74).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.20 * s, _vLSh.y - 0.48 * s, _vLSh.z + 0.14 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 7. SMARTPHONE INSPECT: BOTH HANDS HOLDING & TYPING ON PHONE
  // =========================================================================
  if (clip === 'Smartphone_Inspect') {
    const t = timeSec * 2.4;
    const tilt = Math.sin(t * 0.5) * 0.03;

    _vRightPalmW.set(
      (_vRSh.x + _vLSh.x) * 0.5 - 0.03 * s,
      _vChest.y + 0.04 * s,
      _vChest.z + 0.30 * s
    );
    _vAimFwd.set(0.06, -0.12 + tilt, 0.99).normalize();
    _vAimUp.set(0, 1, 0);
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.24 * s, _vRSh.y - 0.44 * s, _vRSh.z + 0.02 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);

    if (getRightPropAnchorWorld(bones, calib, doRetarget, _vPropOrigin, _qPropW)) {
      propPointToWorld(_vPropOrigin, _qPropW, PROP_GROUP_OFFSETS.smartphone, 0.035, -0.025, 0.0, _vLeftPalmW);
      _vPalmNorm.set(-0.82, 0.48, -0.30).normalize();
      _vFingerDir.set(-0.48, -0.25, 0.84).normalize();
      buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);

      _vPoleW.set(_vLSh.x + 0.24 * s, _vLSh.y - 0.44 * s, _vLSh.z + 0.02 * s);
      solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);
    }
    return;
  }

  // =========================================================================
  // 8. DRIVE CAR STEER & PILOT BOAT HELM: HANDS LOCKED TO WHEEL RIM!
  // =========================================================================
  if (clip === 'Drive_Car_Steer' || clip === 'Pilot_Boat_Helm') {
    const anchor = bones.Chest || bones.Spine1 || bones.Hips;
    if (!anchor) return;
    anchor.updateWorldMatrix(true, false);

    const t = timeSec * 1.4;
    const steer = clip === 'Drive_Car_Steer' ? Math.sin(t) * 0.55 : Math.sin(t * 0.85) * 0.42;
    const shiftGear = clip === 'Drive_Car_Steer' ? Math.max(0, Math.sin(t * 0.55 - 1.2)) ** 4 : 0;

    // Exact steering wheel world transform (matches HeldPropPreview steering_wheel on Chest)
    const sw = PROP_GROUP_OFFSETS.steering_wheel;
    for (let i = 0; i < anchor.children.length; i++) {
      const ch = anchor.children[i];
      if (ch.name === '__AnimationPreviewProp_steering_wheel') {
        ch.rotation.set(sw.rotX, 0, steer, 'XYZ');
        ch.updateMatrixWorld(true);
      }
    }
    anchor.getWorldQuaternion(_qTmp);
    _qPropRot.setFromAxisAngle(_axisX, sw.rotX);
    _qSteerSpin.setFromAxisAngle(_axisZ, steer);
    _qWheelW.copy(_qTmp).multiply(_qPropRot).multiply(_qSteerSpin).normalize();

    _vPropOrigin.set(sw.x, sw.y, sw.z).applyMatrix4(anchor.matrixWorld);

    // 10-o'clock (Left) and 2-o'clock (Right) points on torus rim (radius = 0.175)
    const angleL = (145 * Math.PI) / 180;
    const angleR = (35 * Math.PI) / 180;
    // Note: in character space +X = Left, -X = Right
    _vLeftPalmW
      .set(Math.cos(angleR) * sw.radius, Math.sin(angleR) * sw.radius, 0)
      .applyQuaternion(_qWheelW)
      .add(_vPropOrigin);

    _vRightPalmW
      .set(Math.cos(angleL) * sw.radius, Math.sin(angleL) * sw.radius, 0)
      .applyQuaternion(_qWheelW)
      .add(_vPropOrigin);

    if (shiftGear > 0.01) {
      // Smoothly move RightHand down to center console gear shifter
      _vTmp2.set(_vHips.x - 0.22 * s, _vHips.y + 0.06 * s, _vHips.z + 0.34 * s);
      _vRightPalmW.lerp(_vTmp2, shiftGear);
    }

    _vPalmNorm.set(-0.82, -0.35, 0.45).normalize();
    _vFingerDir.set(-0.20, 0.10, 0.97).normalize();
    buildLeftHandCanonQuat(_vPalmNorm, _vFingerDir, _qLeftHandCanonW);
    _vPoleW.set(_vLSh.x + 0.28 * s, _vLSh.y - 0.45 * s, _vLSh.z + 0.10 * s);
    solveTwoBoneArmIK(bones, calib, 'Left', _vLeftPalmW, _vPoleW, _qLeftHandCanonW, doRetarget);

    _vPalmNorm.set(0.82, -0.35, 0.45).normalize();
    _vFingerDir.set(0.20, 0.10, 0.97).normalize();
    buildRightHandCanonQuat(_vPalmNorm, _vFingerDir, _qHandCanonW);
    _vPoleW.set(_vRSh.x - 0.28 * s, _vRSh.y - 0.45 * s, _vRSh.z + 0.10 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);
    return;
  }

  // =========================================================================
  // 9. FLASHLIGHT SEARCH: LEVEL TACTICAL BEAM SWEEP (NO FLOOR DROOP)
  // =========================================================================
  if (clip === 'Flashlight_Search') {
    const t = timeSec * 1.25;
    const scanYaw = Math.sin(t) * 0.58;
    const scanPitch = Math.sin(t * 0.7) * 0.14;

    const beamYaw = scanYaw * 0.65;
    _vRightPalmW.set(
      _vRSh.x + 0.04 * s + Math.sin(beamYaw) * 0.16 * s,
      _vRSh.y - 0.06 * s + scanPitch * 0.10 * s,
      _vRSh.z + 0.42 * s
    );
    _vAimFwd.set(Math.sin(beamYaw), scanPitch * 0.65, Math.cos(beamYaw)).normalize();
    _vAimUp.set(0, 1, 0);
    buildForwardUpQuat(_vAimFwd, _vAimUp, _qAimW);
    _qHandCanonW.copy(_qAimW).multiply(_qRxMinus90).normalize();

    _vPoleW.set(_vRSh.x - 0.28 * s, _vRSh.y - 0.42 * s, _vRSh.z + 0.06 * s);
    solveTwoBoneArmIK(bones, calib, 'Right', _vRightPalmW, _vPoleW, _qHandCanonW, doRetarget);
  }
}
