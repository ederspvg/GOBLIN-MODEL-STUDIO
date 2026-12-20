import * as THREE from 'three';
import type { PreviewPropType } from './GameActionAnimations';
import type { BonesMap } from './ParametricHuman';
import { getCanonicalRigCalib } from './RigAndAnimations';

const PROP_TAG = '__AnimationPreviewProp';

export const PROP_GROUP_OFFSETS = {
  pistol: { x: 0.015, y: 0.01, z: 0.02 },
  rifle: { x: 0.016, y: 0.01, z: 0.02 },
  axe: { x: 0.015, y: 0.0, z: 0.02, rotX: 0.25 },
  camera: { x: 0.065, y: 0.015, z: 0.04 },
  smartphone: { x: 0.03, y: 0.02, z: 0.04, rotX: -0.35, rotY: 0.12 },
  steering_wheel: { x: 0, y: 0.10, z: 0.44, rotX: -0.35, radius: 0.175 },
} as const;

/**
 * Builds composite multi-part (4–7 parts, varied metalness/roughness) 3D hand-held
 * test props in a clean canonical prop space where:
 *   +Z = forward aim / barrel / lens / flashlight beam
 *   +Y = top of slide / iron sights / camera prism
 *   +X = left / inward palm side
 * Mounted via an exact canonical RightHand anchor (inv(C_RightHand) * Rx(+90°)) so
 * props ALWAYS align dead-level with the hand grip and aim forward when the arm is raised!
 */
export function buildPreviewPropMesh(propType: PreviewPropType): THREE.Group | null {
  if (propType === 'none') return null;

  const group = new THREE.Group();
  group.name = `${PROP_TAG}_${propType}`;
  group.userData.isAnimationPreviewProp = true;

  const gunmetal = new THREE.MeshStandardMaterial({ color: '#272E38', metalness: 0.82, roughness: 0.28 });
  const matteGrip = new THREE.MeshStandardMaterial({ color: '#17191E', metalness: 0.12, roughness: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.92, roughness: 0.18 });
  const wood = new THREE.MeshStandardMaterial({ color: '#6E472B', metalness: 0.05, roughness: 0.72 });
  const screenGlow = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#0284C7',
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.1,
  });
  const lensGlass = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    metalness: 0.85,
    roughness: 0.08,
  });
  const warmLamp = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: '#FDE68A',
    emissiveIntensity: 1.4,
    roughness: 0.1,
  });

  if (propType === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.034, 0.20), gunmetal);
    slide.position.set(0, 0.042, 0.075);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 12), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.18);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.10, 0.042), matteGrip);
    grip.position.set(0, -0.014, 0.0);
    grip.rotation.x = 0.20;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.024, 0.044), gunmetal);
    guard.position.set(0, 0.014, 0.052);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.010, 0.012), steel);
    sight.position.set(0, 0.063, 0.162);
    group.add(slide, barrel, grip, guard, sight);
    group.position.set(PROP_GROUP_OFFSETS.pistol.x, PROP_GROUP_OFFSETS.pistol.y, PROP_GROUP_OFFSETS.pistol.z);
    return group;
  }

  if (propType === 'rifle') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.058, 0.26), gunmetal);
    receiver.position.set(0, 0.044, 0.10);
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.095, 0.038), matteGrip);
    pistolGrip.position.set(0, -0.010, -0.005);
    pistolGrip.rotation.x = 0.24;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.38, 12), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.052, 0.39);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.22), matteGrip);
    handguard.position.set(0, 0.042, 0.31);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.088, 0.23), wood);
    stock.position.set(0, 0.026, -0.13);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.125, 0.048), gunmetal);
    mag.position.set(0, -0.038, 0.145);
    mag.rotation.x = 0.18;
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.17, 12), lensGlass);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.096, 0.10);
    group.add(receiver, pistolGrip, barrel, handguard, stock, mag, scope);
    group.position.set(PROP_GROUP_OFFSETS.rifle.x, PROP_GROUP_OFFSETS.rifle.y, PROP_GROUP_OFFSETS.rifle.z);
    return group;
  }

  if (propType === 'blade') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.12, 10), matteGrip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.024), gunmetal);
    guard.position.y = 0.062;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.28, 0.030), steel);
    blade.position.y = 0.205;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.065, 4), steel);
    tip.position.y = 0.375;
    tip.scale.set(0.32, 1, 1);
    group.add(handle, guard, blade, tip);
    group.position.set(0.015, 0.0, 0.02);
    group.rotation.set(0.28, 0, 0);
    return group;
  }

  if (propType === 'axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.78, 10), wood);
    shaft.position.y = 0.21;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.052), gunmetal);
    collar.position.y = 0.56;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.14), steel);
    head.position.set(0, 0.56, 0.08);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.03, 10), gunmetal);
    pommel.position.y = -0.18;
    group.add(shaft, collar, head, pommel);
    group.position.set(PROP_GROUP_OFFSETS.axe.x, PROP_GROUP_OFFSETS.axe.y, PROP_GROUP_OFFSETS.axe.z);
    group.rotation.set(PROP_GROUP_OFFSETS.axe.rotX, 0, 0);
    return group;
  }

  if (propType === 'camera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.086, 0.060), matteGrip);
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.020, 0.060), gunmetal);
    topPlate.position.y = 0.050;
    const prism = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.026, 0.050), gunmetal);
    prism.position.y = 0.072;
    const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.070, 18), matteGrip);
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.set(0, -0.002, 0.062);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 18), lensGlass);
    glass.rotation.x = Math.PI / 2;
    glass.position.set(0, -0.002, 0.100);
    const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 12), steel);
    shutter.position.set(-0.042, 0.066, 0.012);
    group.add(body, topPlate, prism, lensBarrel, glass, shutter);
    group.position.set(0.065, 0.015, 0.04);
    return group;
  }

  if (propType === 'smartphone') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.146, 0.010), gunmetal);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.134, 0.003), screenGlow);
    screen.position.z = -0.0055;
    const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.005), matteGrip);
    camBump.position.set(0.018, 0.048, 0.006);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 12), lensGlass);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.018, 0.054, 0.009);
    group.add(chassis, screen, camBump, lens);
    group.position.set(0.03, 0.02, 0.04);
    group.rotation.set(-0.35, 0.12, 0);
    return group;
  }

  if (propType === 'flashlight') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.016, 0.21, 14), gunmetal);
    tube.rotation.x = Math.PI / 2;
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.019, 0.050, 16), matteGrip);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.z = 0.122;
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16), warmLamp);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.z = 0.148;
    const switchBtn = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.022), steel);
    switchBtn.position.set(0, 0.019, 0.042);
    group.add(tube, bezel, bulb, switchBtn);
    group.position.set(0.015, 0.01, 0.03);
    return group;
  }

  if (propType === 'steering_wheel') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 12, 28), matteGrip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.038, 16), gunmetal);
    hub.rotation.x = Math.PI / 2;
    const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.016), steel);
    spokeL.position.set(-0.08, 0, 0);
    const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.016), steel);
    spokeR.position.set(0.08, 0, 0);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.016), steel);
    spokeB.position.set(0, -0.08, 0);
    group.add(rim, hub, spokeL, spokeR, spokeB);
    group.position.set(0, 0.10, 0.44);
    group.rotation.x = -0.35;
    return group;
  }

  return null;
}

export function syncPreviewPropOnRig(
  bonesMap: BonesMap,
  propType: PreviewPropType,
  enabled: boolean
): void {
  // Remove any previously mounted preview props across all bones
  for (const bone of Object.values(bonesMap)) {
    for (let i = bone.children.length - 1; i >= 0; i--) {
      if (bone.children[i].userData?.isAnimationPreviewProp) {
        bone.remove(bone.children[i]);
      }
    }
  }

  if (!enabled || propType === 'none') return;
  const mesh = buildPreviewPropMesh(propType);
  if (!mesh) return;

  if (propType === 'steering_wheel') {
    const anchor = bonesMap.Chest || bonesMap.Spine1 || bonesMap.Hips;
    if (anchor) anchor.add(mesh);
    return;
  }

  const hand = bonesMap.RightHand || bonesMap.RightLowerArm;
  if (!hand) return;

  // Wrap in canonical hand anchor: inv(C_RightHand) * Rx(+90°)
  // so prop +Z aligns with canonical -Y (forward along extended arm/fingers)
  // and prop +Y aligns with canonical +Z (thumb / top of slide)!
  const calib = getCanonicalRigCalib(bonesMap);
  const invCHand = calib.invCanonQuat.get('RightHand') || new THREE.Quaternion();
  const qPropToCanon = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

  const anchorGroup = new THREE.Group();
  anchorGroup.name = `${PROP_TAG}_Anchor_${propType}`;
  anchorGroup.userData.isAnimationPreviewProp = true;
  anchorGroup.position.copy(calib.rightPalmLocalOffset);
  anchorGroup.quaternion.copy(invCHand).multiply(qPropToCanon);
  anchorGroup.add(mesh);
  hand.add(anchorGroup);
}
