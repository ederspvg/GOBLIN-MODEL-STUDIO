import type { AnimationClipName } from '../types/character';
import type { BonesMap } from './ParametricHuman';

export const ANIMATION_CLIPS: Array<{ id: AnimationClipName; label: string }> = [
  { id: 'T_Pose', label: 'T-Pose (Neutra)' },
  { id: 'Idle_Breathing', label: 'Idle Respiração' },
  { id: 'Walk_Cycle', label: 'Caminhada' },
  { id: 'Run_Cycle', label: 'Corrida' },
  { id: 'Jump_Action', label: 'Salto' },
  { id: 'Talk_Gesture', label: 'Diálogo / Gesto' },
  { id: 'Combat_Ready', label: 'Guarda de Combate' },
];

export function applyProceduralAnimationPose(
  bones: BonesMap,
  clip: AnimationClipName,
  timeSec: number,
  baseHipY: number
): void {
  // Reset rotations smoothly to rest pose first
  for (const bone of Object.values(bones)) {
    bone.rotation.set(0, 0, 0);
  }
  if (bones.Hips) {
    bones.Hips.position.y = baseHipY;
  }

  if (clip === 'T_Pose') {
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = -1.35;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = 1.35;
    return;
  }

  // Relax arms downward by default for all non-T-Pose clips
  if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = -0.14;
  if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = 0.14;

  if (clip === 'Idle_Breathing') {
    const s = Math.sin(timeSec * 2.2);
    if (bones.Chest) bones.Chest.rotation.x = s * 0.04;
    if (bones.Head) bones.Head.rotation.y = Math.sin(timeSec * 0.9) * 0.12;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = -0.16 - s * 0.03;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = 0.16 + s * 0.03;
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.18;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.18;
    return;
  }

  if (clip === 'Walk_Cycle' || clip === 'Run_Cycle') {
    const speed = clip === 'Run_Cycle' ? 8.4 : 4.8;
    const amp = clip === 'Run_Cycle' ? 0.78 : 0.48;
    const t = timeSec * speed;
    const bob = Math.abs(Math.sin(t)) * (clip === 'Run_Cycle' ? 0.055 : 0.025);

    if (bones.Hips) {
      bones.Hips.position.y = baseHipY + bob;
      bones.Hips.rotation.y = Math.sin(t) * 0.08;
    }
    if (bones.Spine) bones.Spine.rotation.x = clip === 'Run_Cycle' ? 0.18 : 0.05;
    if (bones.Chest) bones.Chest.rotation.y = -Math.sin(t) * 0.12;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = Math.sin(t) * amp;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -Math.sin(t) * amp;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = Math.max(0, -Math.cos(t)) * amp * 1.1;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = Math.max(0, Math.cos(t)) * amp * 1.1;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.x = -Math.sin(t) * amp * 0.75;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.x = Math.sin(t) * amp * 0.75;
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = clip === 'Run_Cycle' ? -1.1 : -0.35;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = clip === 'Run_Cycle' ? -1.1 : -0.35;
    return;
  }

  if (clip === 'Jump_Action') {
    const phase = (timeSec * 1.4) % 1;
    const arc = Math.sin(phase * Math.PI);
    if (bones.Hips) bones.Hips.position.y = baseHipY + arc * 0.28;
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = -arc * 0.65;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -arc * 0.45;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = arc * 0.95;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = arc * 0.75;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.z = -0.35 - arc * 1.4;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.z = 0.35 + arc * 1.4;
    return;
  }

  if (clip === 'Talk_Gesture') {
    const t = timeSec * 3.0;
    if (bones.Head) {
      bones.Head.rotation.y = Math.sin(t * 0.7) * 0.18;
      bones.Head.rotation.x = Math.sin(t * 1.3) * 0.08;
    }
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.x = -0.55 + Math.sin(t) * 0.22;
      bones.RightUpperArm.rotation.z = 0.25;
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.95 + Math.cos(t * 1.5) * 0.25;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.x = -0.25;
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.65;
    return;
  }

  if (clip === 'Combat_Ready') {
    const t = timeSec * 3.2;
    if (bones.Hips) bones.Hips.rotation.y = -0.35;
    if (bones.Chest) bones.Chest.rotation.x = 0.12;
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = -0.28;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = 0.24;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.32;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.22;
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.x = -0.85 + Math.sin(t) * 0.06;
      bones.LeftUpperArm.rotation.z = -0.32;
    }
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.x = -0.95 - Math.sin(t) * 0.06;
      bones.RightUpperArm.rotation.z = 0.28;
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.15;
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.05;
  }
}
