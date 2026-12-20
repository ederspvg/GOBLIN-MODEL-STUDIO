import type { AnimationCategory, AnimationClipName } from '../types/character';
import type { BonesMap } from './ParametricHuman';

export type PreviewPropType =
  | 'none'
  | 'pistol'
  | 'rifle'
  | 'blade'
  | 'axe'
  | 'camera'
  | 'smartphone'
  | 'flashlight'
  | 'steering_wheel';

export interface GameAnimationMeta {
  id: AnimationClipName;
  label: string;
  category: AnimationCategory;
  durationSec: number;
  loop: boolean;
  prop: PreviewPropType;
  defaultExport?: boolean;
}

export const ANIMATION_CATEGORY_LABELS: Record<AnimationCategory | 'all', string> = {
  all: 'Todas (42)',
  locomotion: 'Locomoção & Fuga',
  stealth_acrobatics: 'Furtivo, Salto & Rolamento',
  climbing: 'Escalada & Beiradas',
  water_diving: 'Água & Mergulho',
  melee_combat: 'Luta Corpo a Corpo',
  firearms: 'Armas de Fogo',
  melee_weapons: 'Armas Brancas',
  vehicles: 'Pilotagem Veículos',
  equipment: 'Câmera, Celular & Itens',
};

export const GAME_ANIMATION_CATALOG: GameAnimationMeta[] = [
  // 1. Locomoção & Fuga
  { id: 'T_Pose', label: 'A-Pose (Escultura / Bind)', category: 'locomotion', durationSec: 1.0, loop: false, prop: 'none' },
  { id: 'Idle_Breathing', label: 'Idle Respiração (Exploração)', category: 'locomotion', durationSec: 3.3, loop: true, prop: 'none', defaultExport: true },
  { id: 'Walk_Cycle', label: 'Caminhada Confiante', category: 'locomotion', durationSec: 1.04, loop: true, prop: 'none', defaultExport: true },
  { id: 'Run_Cycle', label: 'Corrida Atlética (FFXV)', category: 'locomotion', durationSec: 0.68, loop: true, prop: 'none', defaultExport: true },
  { id: 'Sprint_Panic_Flee', label: 'Fuga em Pânico (Olhando p/ Trás)', category: 'locomotion', durationSec: 0.62, loop: true, prop: 'none', defaultExport: true },
  { id: 'Exhausted_Injured_Walk', label: 'Caminhada Ferida / Mancando (RE4)', category: 'locomotion', durationSec: 1.45, loop: true, prop: 'none' },
  { id: 'Turn_Look_Behind', label: 'Olhar por Cima do Ombro (Tensão)', category: 'locomotion', durationSec: 2.4, loop: true, prop: 'none' },

  // 2. Furtividade, Agachar, Saltos & Acrobacia
  { id: 'Crouch_Idle', label: 'Agachado Parado (Furtividade)', category: 'stealth_acrobatics', durationSec: 2.6, loop: true, prop: 'none', defaultExport: true },
  { id: 'Crouch_Walk', label: 'Andar Agachado (Stealth)', category: 'stealth_acrobatics', durationSec: 1.18, loop: true, prop: 'none', defaultExport: true },
  { id: 'Prone_Crawl', label: 'Rastejar no Chão (Túneis)', category: 'stealth_acrobatics', durationSec: 1.35, loop: true, prop: 'none' },
  { id: 'Jump_Action', label: 'Salto Atlético', category: 'stealth_acrobatics', durationSec: 1.38, loop: true, prop: 'none', defaultExport: true },
  { id: 'Running_Vault', label: 'Saltar Obstáculo (Parkour Vault)', category: 'stealth_acrobatics', durationSec: 1.15, loop: true, prop: 'none' },
  { id: 'Combat_Roll', label: 'Rolar no Chão (Esquiva 360°)', category: 'stealth_acrobatics', durationSec: 0.95, loop: true, prop: 'none', defaultExport: true },
  { id: 'Hard_Landing', label: 'Queda & Absorção de Impacto', category: 'stealth_acrobatics', durationSec: 1.2, loop: true, prop: 'none' },

  // 3. Escalada & Travessia
  { id: 'Climb_Ladder', label: 'Subir Escada Vertical', category: 'climbing', durationSec: 1.25, loop: true, prop: 'none', defaultExport: true },
  { id: 'Climb_Wall_Ledge', label: 'Escalada de Parede / Rocha', category: 'climbing', durationSec: 1.55, loop: true, prop: 'none', defaultExport: true },
  { id: 'Ledge_Hang_Shimmy', label: 'Pendurado na Beirada (Deslizar)', category: 'climbing', durationSec: 1.4, loop: true, prop: 'none' },
  { id: 'Ledge_Pull_Up', label: 'Subir na Beirada (Pull-up)', category: 'climbing', durationSec: 1.5, loop: true, prop: 'none' },

  // 4. Água, Lagos & Túneis Alagados
  { id: 'Swim_Surface_Freestyle', label: 'Nado Livre (Lagos / Superfície)', category: 'water_diving', durationSec: 1.35, loop: true, prop: 'none', defaultExport: true },
  { id: 'Swim_Tread_Water', label: 'Boiar / Sustentação na Água', category: 'water_diving', durationSec: 1.6, loop: true, prop: 'none' },
  { id: 'Dive_Underwater_Swim', label: 'Mergulho Submerso (Túneis Alagados)', category: 'water_diving', durationSec: 1.5, loop: true, prop: 'none', defaultExport: true },
  { id: 'Dive_Plunge_Entry', label: 'Mergulho de Ponta (Saltar na Água)', category: 'water_diving', durationSec: 1.4, loop: true, prop: 'none' },

  // 5. Combate Corpo a Corpo & Luta
  { id: 'Combat_Ready', label: 'Guarda de Combate (RE4 / FFXV)', category: 'melee_combat', durationSec: 2.0, loop: true, prop: 'none', defaultExport: true },
  { id: 'Melee_Punch_Combo', label: 'Combo de Socos (Jab + Direto + Gancho)', category: 'melee_combat', durationSec: 1.25, loop: true, prop: 'none', defaultExport: true },
  { id: 'Melee_Roundhouse_Kick', label: 'Chute Giratório / Frontal', category: 'melee_combat', durationSec: 1.15, loop: true, prop: 'none' },
  { id: 'Combat_Block_Guard', label: 'Bloqueio / Defesa Fechada', category: 'melee_combat', durationSec: 1.8, loop: true, prop: 'none' },
  { id: 'Combat_Dodge_Step', label: 'Esquiva Lateral Rápida', category: 'melee_combat', durationSec: 0.9, loop: true, prop: 'none' },

  // 6. Armas de Fogo
  { id: 'Pistol_Aim_Shoot', label: 'Pistola: Mirar & Atirar (Recuo)', category: 'firearms', durationSec: 1.1, loop: true, prop: 'pistol', defaultExport: true },
  { id: 'Rifle_Aim_Shoot', label: 'Rifle / Escopeta: Mirar & Atirar', category: 'firearms', durationSec: 1.2, loop: true, prop: 'rifle', defaultExport: true },
  { id: 'Weapon_Reload', label: 'Recarregar Arma (Troca de Pente)', category: 'firearms', durationSec: 1.6, loop: true, prop: 'pistol' },
  { id: 'Cover_Peek_Shoot', label: 'Cobertura na Parede & Atirar', category: 'firearms', durationSec: 2.1, loop: true, prop: 'pistol' },

  // 7. Armas Brancas
  { id: 'Blade_Slash_Combo', label: 'Faca / Espada: Corte Duplo', category: 'melee_weapons', durationSec: 1.15, loop: true, prop: 'blade', defaultExport: true },
  { id: 'Heavy_Axe_Swing', label: 'Machado / Bastão: Golpe Pesado', category: 'melee_weapons', durationSec: 1.4, loop: true, prop: 'axe' },
  { id: 'Stealth_Takedown', label: 'Abate Furtivo por Trás', category: 'melee_weapons', durationSec: 1.5, loop: true, prop: 'blade' },

  // 8. Pilotagem de Veículos
  { id: 'Drive_Car_Steer', label: 'Dirigir Carro (Volante + Marcha)', category: 'vehicles', durationSec: 2.4, loop: true, prop: 'steering_wheel', defaultExport: true },
  { id: 'Ride_Motorcycle', label: 'Pilotar Moto (Curva Inclinada)', category: 'vehicles', durationSec: 2.2, loop: true, prop: 'none' },
  { id: 'Pilot_Boat_Helm', label: 'Pilotar Barco / Lancha (Em Pé)', category: 'vehicles', durationSec: 2.4, loop: true, prop: 'steering_wheel' },

  // 9. Equipamentos, Investigação & Diálogo
  { id: 'Photo_Camera_Shoot', label: 'Câmera Fotográfica (Enquadrar + Click)', category: 'equipment', durationSec: 2.2, loop: true, prop: 'camera', defaultExport: true },
  { id: 'Smartphone_Inspect', label: 'Celular (Digitar / Mensagem / Mapa)', category: 'equipment', durationSec: 2.6, loop: true, prop: 'smartphone', defaultExport: true },
  { id: 'Flashlight_Search', label: 'Lanterna Tática (Alan Wake / Noir)', category: 'equipment', durationSec: 2.6, loop: true, prop: 'flashlight', defaultExport: true },
  { id: 'Interact_Pickup_Door', label: 'Abrir Porta / Pegar Item', category: 'equipment', durationSec: 1.7, loop: true, prop: 'none' },
  { id: 'Talk_Gesture', label: 'Diálogo / Gesto Noir', category: 'equipment', durationSec: 2.7, loop: true, prop: 'none' },
];

export function getAnimationMeta(id: AnimationClipName): GameAnimationMeta {
  return GAME_ANIMATION_CATALOG.find((a) => a.id === id) || GAME_ANIMATION_CATALOG[1];
}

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
  for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
    if (bones[`${side}${finger}1`]) bones[`${side}${finger}1`].rotation.z = -s * curl * 0.75;
    if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * curl * 0.95;
    if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * curl * 0.8;
  }
  if (bones[`${side}Thumb1`]) {
    bones[`${side}Thumb1`].rotation.x = thumbCurl * 0.35;
    bones[`${side}Thumb1`].rotation.z = -s * thumbCurl * 0.36;
  }
  if (bones[`${side}Thumb2`]) bones[`${side}Thumb2`].rotation.z = -s * thumbCurl * 0.48;
  if (bones[`${side}Thumb3`]) bones[`${side}Thumb3`].rotation.z = -s * thumbCurl * 0.42;
}

function setTriggerHand(bones: BonesMap, side: 'Left' | 'Right', recoil = 0): void {
  setHandCurl(bones, side, 0.92, 0.72);
  const s = side === 'Left' ? 1 : -1;
  // Index finger partially straight on trigger, squeezes on recoil
  if (bones[`${side}Index1`]) bones[`${side}Index1`].rotation.z = -s * (0.28 + recoil * 0.45);
  if (bones[`${side}Index2`]) bones[`${side}Index2`].rotation.z = -s * (0.35 + recoil * 0.45);
}

/**
 * Evaluates the 35 extended 3D exploration/action/horror gameplay animations onto the 53-bone rig.
 * Returns true if handled (otherwise caller runs the original 7 core animations).
 */
export function applyExtendedGameAnimation(
  bones: BonesMap,
  clip: AnimationClipName,
  timeSec: number,
  baseHipY: number
): boolean {
  // =========================================================================
  // LOCOMOÇÃO & FUGA
  // =========================================================================
  if (clip === 'Sprint_Panic_Flee') {
    const u = (timeSec * 1.62) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;
    const lookBack = Math.max(0, Math.sin(timeSec * 1.35)) ** 2;

    const thighKeys = [-0.68, -0.05, 0.62, 0.80, 0.24, -0.62, -1.04, -0.90];
    const kneeKeys = [0.30, 0.56, 0.20, 1.02, 1.72, 1.54, 0.96, 0.40];
    const armKeys = [0.82, 0.62, -0.22, -0.94, -1.12, -0.68, 0.14, 0.74];

    const bob = sampleCyclic(u, [-0.08, -0.12, -0.02, 0.06, -0.08, -0.12, -0.02, 0.06]);
    const hipYaw = -Math.cos(tau) * 0.28;

    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.04, baseHipY + bob, 0);
      bones.Hips.rotation.set(0.22, hipYaw, Math.sin(tau) * 0.11);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.14, -hipYaw * 0.35 - lookBack * 0.18, 0);
    if (bones.Spine1) bones.Spine1.rotation.set(0.12, -hipYaw * 0.55 - lookBack * 0.22, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.08, -hipYaw * 0.75 - lookBack * 0.35, 0);
    // Frantic glance back over right shoulder while sprinting!
    if (bones.Neck) bones.Neck.rotation.set(-0.22, lookBack * 0.55, 0);
    if (bones.Head) bones.Head.rotation.set(-0.14, lookBack * 0.75 + hipYaw * 0.35, -lookBack * 0.12);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = sampleCyclic(u, thighKeys);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = sampleCyclic(u, kneeKeys);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = sampleCyclic(uR, thighKeys);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = sampleCyclic(uR, kneeKeys);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(sampleCyclic(u, armKeys), -0.22, 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.45;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(sampleCyclic(uR, armKeys), 0.22, -0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.48;
    setHandCurl(bones, 'Left', 0.85);
    setHandCurl(bones, 'Right', 0.85);
    return true;
  }

  if (clip === 'Exhausted_Injured_Walk') {
    const u = (timeSec * 0.68) % 1;
    const tau = u * Math.PI * 2;
    const limpDip = Math.max(0, Math.sin(tau)) * 0.085;

    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.05, baseHipY - 0.07 - limpDip, 0);
      bones.Hips.rotation.set(0.16, -0.14 + Math.cos(tau) * 0.08, 0.10 + limpDip * 0.7);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.18, 0.08, -0.06);
    if (bones.Chest) bones.Chest.rotation.set(0.14 + Math.sin(tau * 2) * 0.04, 0.12, -0.05);
    if (bones.Neck) bones.Neck.rotation.set(-0.10, -0.06, 0.05);
    if (bones.Head) bones.Head.rotation.set(0.08 + Math.sin(tau * 2) * 0.04, -0.08, 0.06);

    // Left leg healthy, right leg dragging/limping
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = sampleCyclic(u, [-0.36, -0.08, 0.22, 0.30, 0.12, -0.24]);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = sampleCyclic(u, [0.16, 0.30, 0.24, 0.76, 0.68, 0.22]);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(sampleCyclic(u, [0.18, 0.10, -0.12, -0.20, -0.06, 0.14]), 0, -0.08);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = sampleCyclic(u, [0.55, 0.48, 0.32, 0.26, 0.38, 0.52]);

    // Right arm clutching injured left ribs/abdomen; left arm balancing
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.56, 0.52, -0.18);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.45;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(Math.sin(tau) * 0.22, 0, 0.18);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.35;
    setHandCurl(bones, 'Right', 0.45);
    setHandCurl(bones, 'Left', 0.30);
    return true;
  }

  if (clip === 'Turn_Look_Behind') {
    const sweep = Math.sin(timeSec * 1.3);
    const lookAmt = Math.max(-1, Math.min(1, sweep * 1.45));

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.03, 0);
      bones.Hips.rotation.y = lookAmt * 0.22;
    }
    if (bones.Spine) bones.Spine.rotation.set(0.04, lookAmt * 0.28, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.03, lookAmt * 0.36, -lookAmt * 0.06);
    if (bones.Neck) bones.Neck.rotation.set(-0.04, lookAmt * 0.35, 0);
    if (bones.Head) bones.Head.rotation.set(-0.03, lookAmt * 0.48, 0);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.18, 0, 0.16);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.45;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.24, 0, -0.16);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.52;
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.12, 0, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.22;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.10, 0, -0.08);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.20;
    setHandCurl(bones, 'Left', 0.45);
    setHandCurl(bones, 'Right', 0.55);
    return true;
  }

  // =========================================================================
  // FURTIVIDADE, AGACHAR, SALTOS & ACROBACIA
  // =========================================================================
  if (clip === 'Crouch_Idle') {
    const breath = Math.sin(timeSec * 2.2);
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.36 + breath * 0.008, -0.04);
      bones.Hips.rotation.set(0.24, -0.18, 0);
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.20 + breath * 0.015;
    if (bones.Chest) bones.Chest.rotation.set(0.16 + breath * 0.02, 0.14, 0);
    if (bones.Neck) bones.Neck.rotation.x = -0.26;
    if (bones.Head) bones.Head.rotation.set(-0.26, Math.sin(timeSec * 0.85) * 0.22, 0);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-1.05, 0.12, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.56;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.51;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.92, -0.10, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.48;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.56;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = -0.18;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.55, -0.18, 0.22);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.10;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.48, 0.22, -0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.02;
    setHandCurl(bones, 'Left', 0.55);
    setHandCurl(bones, 'Right', 0.62);
    return true;
  }

  if (clip === 'Crouch_Walk') {
    const u = (timeSec * 0.84) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;
    const thighKeys = [-1.25, -0.96, -0.62, -0.45, -0.78, -1.32];
    const kneeKeys = [1.32, 1.54, 1.42, 1.68, 1.85, 1.48];

    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.035, baseHipY - 0.34 - Math.cos(tau * 2) * 0.025, 0);
      bones.Hips.rotation.set(0.26, -Math.cos(tau) * 0.14, Math.sin(tau) * 0.06);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.22, Math.cos(tau) * 0.08, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.18, Math.cos(tau) * 0.12, 0);
    if (bones.Neck) bones.Neck.rotation.x = -0.32;
    if (bones.Head) bones.Head.rotation.x = -0.26;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(sampleCyclic(u, thighKeys), 0.06, 0.10);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = sampleCyclic(u, kneeKeys);
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.45;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(sampleCyclic(uR, thighKeys), -0.06, -0.10);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = sampleCyclic(uR, kneeKeys);
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.45;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.35 + Math.cos(tau) * 0.25, 0, 0.22);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.05;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.35 - Math.cos(tau) * 0.25, 0, -0.22);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.05;
    setHandCurl(bones, 'Left', 0.45);
    setHandCurl(bones, 'Right', 0.45);
    return true;
  }

  if (clip === 'Prone_Crawl') {
    const u = (timeSec * 0.74) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;
    // Character flat on belly crawling forward through low tunnels
    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.04, 0.18, 0);
      bones.Hips.rotation.set(1.48, Math.sin(tau) * 0.14, Math.cos(tau) * 0.10);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.16, -Math.sin(tau) * 0.18, 0);
    if (bones.Chest) bones.Chest.rotation.set(-0.22, -Math.sin(tau) * 0.22, 0);
    if (bones.Neck) bones.Neck.rotation.x = -0.46;
    if (bones.Head) bones.Head.rotation.x = -0.44;

    // Alternating army-crawl elbows pulling forward
    const lReach = sampleCyclic(u, [-2.35, -1.65, -0.95, -1.85]);
    const rReach = sampleCyclic(uR, [-2.35, -1.65, -0.95, -1.85]);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(lReach, -0.25, 0.48);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.25;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(rReach, 0.25, -0.48);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.25;

    // Alternating frog-kick knees pushing off ground
    const lLegPush = sampleCyclic(uR, [-0.55, -0.15, 0.06, -0.35]);
    const rLegPush = sampleCyclic(u, [-0.55, -0.15, 0.06, -0.35]);
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lLegPush, 0.15, 0.32 + Math.max(0, -lLegPush) * 0.55);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.25 + Math.max(0, -lLegPush) * 1.45;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rLegPush, -0.15, -0.32 - Math.max(0, -rLegPush) * 0.55);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.25 + Math.max(0, -rLegPush) * 1.45;
    setHandCurl(bones, 'Left', 0.22);
    setHandCurl(bones, 'Right', 0.22);
    return true;
  }

  if (clip === 'Running_Vault') {
    const u = (timeSec * 0.86) % 1;
    const arc = Math.sin(u * Math.PI);
    if (bones.Hips) {
      bones.Hips.position.set(arc * 0.14, baseHipY - 0.10 + arc * 0.48, 0);
      bones.Hips.rotation.set(0.32 + arc * 0.52, arc * 0.35, -arc * 0.55);
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.22;
    if (bones.Chest) bones.Chest.rotation.set(0.18, -arc * 0.32, arc * 0.25);
    if (bones.Head) bones.Head.rotation.set(-0.35, 0, 0);

    // Left hand plants on obstacle; right arm swings high for balance; legs tuck sideways
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.85 + arc * 1.15, 0, 0.25);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.35;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.35 * arc, 0, -0.45 - arc * 0.65);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.85;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.35 - arc * 1.05, 0, 0.12 + arc * 0.22);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.35 + arc * 1.45;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.20 - arc * 0.92, 0, -0.10 + arc * 0.18);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.25 + arc * 1.38;
    setHandCurl(bones, 'Left', 0.12);
    setHandCurl(bones, 'Right', 0.65);
    return true;
  }

  if (clip === 'Combat_Roll') {
    const u = (timeSec * 1.05) % 1;
    // Full tucked 360-degree shoulder combat roll!
    const tuck = Math.sin(u * Math.PI);
    const spin = u * Math.PI * 2;
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.56 * tuck, 0);
      bones.Hips.rotation.set(spin, 0.22 * tuck, 0.26 * tuck);
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.45 * tuck;
    if (bones.Chest) bones.Chest.rotation.x = 0.45 * tuck;
    if (bones.Neck) bones.Neck.rotation.x = 0.42 * tuck;
    if (bones.Head) bones.Head.rotation.set(0.45 * tuck, -0.32 * tuck, 0);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = -1.55 * tuck;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 2.05 * tuck;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -1.42 * tuck;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.98 * tuck;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.35 * tuck, -0.45 * tuck, 0.25);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.65 * tuck;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.15 * tuck, 0.45 * tuck, -0.25);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.55 * tuck;
    setHandCurl(bones, 'Left', 0.85);
    setHandCurl(bones, 'Right', 0.85);
    return true;
  }

  if (clip === 'Hard_Landing') {
    const u = (timeSec * 0.82) % 1;
    const impact = u < 0.28 ? u / 0.28 : Math.max(0, 1 - (u - 0.28) / 0.72);
    const drop = Math.sin(impact * Math.PI * 0.5);
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.42 * drop, 0);
      bones.Hips.rotation.set(0.32 * drop, -0.12 * drop, 0);
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.36 * drop;
    if (bones.Chest) bones.Chest.rotation.x = 0.28 * drop;
    if (bones.Head) bones.Head.rotation.x = -0.38 * drop;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-1.28 * drop, 0.12, 0.16);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.88 * drop;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.92 * drop, -0.12, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.75 * drop;

    // Superhero / RE4 3-point ground brace
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.12 * drop, 0, -0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.25 * drop;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(0.38 * drop, 0, 0.45 * drop);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.95 * drop;
    setHandCurl(bones, 'Right', 0.88);
    setHandCurl(bones, 'Left', 0.75);
    return true;
  }

  // =========================================================================
  // ESCALADA & BEIRADAS
  // =========================================================================
  if (clip === 'Climb_Ladder') {
    const u = (timeSec * 0.80) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.04, baseHipY + 0.06 + Math.sin(tau * 2) * 0.045, 0);
      bones.Hips.rotation.set(0.06, Math.sin(tau) * 0.12, Math.cos(tau) * 0.06);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.05, -Math.sin(tau) * 0.10, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.04, -Math.sin(tau) * 0.14, 0);
    if (bones.Head) bones.Head.rotation.x = -0.28; // looking up at rungs

    const armClimb = [-2.55, -2.05, -1.15, -0.78, -1.35, -2.25];
    const elbowClimb = [-0.45, -1.15, -1.65, -1.45, -0.95, -0.40];
    const thighClimb = [-0.20, -0.88, -1.28, -0.95, -0.45, -0.12];
    const kneeClimb = [0.28, 1.35, 1.65, 1.25, 0.65, 0.22];

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(sampleCyclic(u, armClimb), 0, 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = sampleCyclic(u, elbowClimb);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(sampleCyclic(uR, armClimb), 0, -0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = sampleCyclic(uR, elbowClimb);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(sampleCyclic(uR, thighClimb), 0, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = sampleCyclic(uR, kneeClimb);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(sampleCyclic(u, thighClimb), 0, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = sampleCyclic(u, kneeClimb);
    setHandCurl(bones, 'Left', 0.92);
    setHandCurl(bones, 'Right', 0.92);
    return true;
  }

  if (clip === 'Climb_Wall_Ledge') {
    const u = (timeSec * 0.65) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;
    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.08, baseHipY + 0.04 + Math.sin(tau * 2) * 0.05, 0);
      bones.Hips.rotation.set(0.10, Math.sin(tau) * 0.18, Math.cos(tau) * 0.10);
    }
    if (bones.Chest) bones.Chest.rotation.set(0.08, -Math.sin(tau) * 0.22, 0);
    if (bones.Head) bones.Head.rotation.set(-0.42, Math.sin(tau) * 0.18, 0);

    // Wide rock-climbing handholds & splayed frog knees
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(sampleCyclic(u, [-2.65, -2.1, -1.25, -1.9]), 0, 0.48);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = sampleCyclic(u, [-0.55, -1.25, -1.55, -0.95]);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(sampleCyclic(uR, [-2.65, -2.1, -1.25, -1.9]), 0, -0.48);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = sampleCyclic(uR, [-0.55, -1.25, -1.55, -0.95]);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(sampleCyclic(uR, [-0.45, -1.15, -1.32, -0.70]), 0.25, 0.42);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = sampleCyclic(uR, [0.55, 1.48, 1.68, 0.95]);
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(sampleCyclic(u, [-0.45, -1.15, -1.32, -0.70]), -0.25, -0.42);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = sampleCyclic(u, [0.55, 1.48, 1.68, 0.95]);
    setHandCurl(bones, 'Left', 0.85);
    setHandCurl(bones, 'Right', 0.85);
    return true;
  }

  if (clip === 'Ledge_Hang_Shimmy') {
    const tau = timeSec * 4.5;
    if (bones.Hips) {
      bones.Hips.position.set(Math.sin(tau) * 0.06, baseHipY + 0.10 + Math.abs(Math.cos(tau)) * 0.04, 0);
      bones.Hips.rotation.set(0.08, 0, Math.sin(tau) * 0.12);
    }
    if (bones.Chest) bones.Chest.rotation.x = -0.08;
    if (bones.Head) bones.Head.rotation.set(-0.32, Math.sin(tau * 0.5) * 0.28, 0);

    // Arms fully overhead grasping ledge, alternating lateral reach
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-2.82 + Math.max(0, Math.sin(tau)) * 0.25, 0, 0.26 + Math.max(0, Math.sin(tau)) * 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.35 - Math.max(0, -Math.sin(tau)) * 0.45;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-2.82 + Math.max(0, -Math.sin(tau)) * 0.25, 0, -0.26 - Math.max(0, -Math.sin(tau)) * 0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.35 - Math.max(0, Math.sin(tau)) * 0.45;

    // Dangling legs slightly bent against wall
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.22 + Math.sin(tau) * 0.12, 0, 0.06);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.55;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.18 - Math.sin(tau) * 0.12, 0, -0.06);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.48;
    setHandCurl(bones, 'Left', 0.92);
    setHandCurl(bones, 'Right', 0.92);
    return true;
  }

  if (clip === 'Ledge_Pull_Up') {
    const u = (timeSec * 0.66) % 1;
    const pull = Math.sin(u * Math.PI);
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.10 + pull * 0.44, pull * 0.08);
      bones.Hips.rotation.x = 0.12 + pull * 0.32;
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.18 * pull;
    if (bones.Chest) bones.Chest.rotation.x = 0.22 * pull;
    if (bones.Head) bones.Head.rotation.x = -0.32 + pull * 0.18;

    const armX = -2.75 + pull * 2.15;
    const elbX = -0.35 - Math.sin(u * Math.PI) * 1.45;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(armX, 0, 0.28 + pull * 0.18);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = elbX;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(armX, 0, -0.28 - pull * 0.18);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = elbX;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = -0.20 - pull * 0.95;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.35 + pull * 1.25;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -0.15 - pull * 0.55;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.28 + pull * 0.85;
    setHandCurl(bones, 'Left', 0.90);
    setHandCurl(bones, 'Right', 0.90);
    return true;
  }

  // =========================================================================
  // ÁGUA, LAGOS & TÚNEIS ALAGADOS
  // =========================================================================
  if (clip === 'Swim_Surface_Freestyle') {
    const u = (timeSec * 0.74) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;
    // Horizontal buoyant freestyle swimming on lake surface!
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY + 0.04 + Math.sin(tau * 2) * 0.03, 0);
      bones.Hips.rotation.set(1.42, 0, Math.sin(tau) * 0.20);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.14, 0, Math.sin(tau) * 0.10);
    if (bones.Chest) bones.Chest.rotation.set(-0.18, 0, Math.sin(tau) * 0.12);
    // Head lifts slightly & turns to breathe
    if (bones.Neck) bones.Neck.rotation.x = -0.45;
    if (bones.Head) bones.Head.rotation.set(-0.35, Math.max(0, Math.sin(tau)) * 0.55, 0);

    // Full 360-degree freestyle crawl arm strokes (clean lateral clearance)
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-tau - 1.5, 0, 0.34 + Math.max(0, Math.sin(tau)) * 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.35 - Math.max(0, Math.cos(tau)) * 0.85;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-(tau + Math.PI) - 1.5, 0, -0.34 - Math.max(0, -Math.sin(tau)) * 0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.35 - Math.max(0, -Math.cos(tau)) * 0.85;

    // Fast flutter kick (3x frequency!)
    const kick = Math.sin(tau * 3);
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = kick * 0.32;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.25 + Math.max(0, -kick) * 0.42;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.55;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -kick * 0.32;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.25 + Math.max(0, kick) * 0.42;
    if (bones.RightFoot) bones.RightFoot.rotation.x = 0.55;
    setHandCurl(bones, 'Left', 0.12);
    setHandCurl(bones, 'Right', 0.12);
    return true;
  }

  if (clip === 'Swim_Tread_Water') {
    const tau = timeSec * 3.8;
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY + Math.sin(tau) * 0.06, 0);
      bones.Hips.rotation.set(0.18, Math.sin(tau * 0.5) * 0.10, 0);
    }
    if (bones.Chest) bones.Chest.rotation.x = -0.06;
    if (bones.Head) bones.Head.rotation.set(-0.14, Math.sin(tau * 0.4) * 0.18, 0);

    // Sculling arms out to sides
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.52 + Math.sin(tau) * 0.28, Math.cos(tau) * 0.35, 0.68 + Math.cos(tau) * 0.25);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.78 + Math.sin(tau) * 0.22;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.52 - Math.sin(tau) * 0.28, -Math.cos(tau) * 0.35, -0.68 - Math.cos(tau) * 0.25);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.78 - Math.sin(tau) * 0.22;

    // Eggbeater / bicycle kick underneath
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.55 + Math.sin(tau) * 0.42, 0.15, 0.22);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.85 + Math.cos(tau) * 0.55;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.55 - Math.sin(tau) * 0.42, -0.15, -0.22);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.85 - Math.cos(tau) * 0.55;
    setHandCurl(bones, 'Left', 0.14);
    setHandCurl(bones, 'Right', 0.14);
    return true;
  }

  if (clip === 'Dive_Underwater_Swim') {
    const u = (timeSec * 0.66) % 1;
    const tau = u * Math.PI * 2;
    // Deep underwater breaststroke / flooded tunnel cave diving!
    const sweep = Math.sin(tau);
    const glide = Math.cos(tau);

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY + 0.06 + Math.sin(tau) * 0.05, 0);
      bones.Hips.rotation.set(1.52 + Math.sin(tau) * 0.08, 0, 0);
    }
    if (bones.Spine) bones.Spine.rotation.x = -0.14 - glide * 0.08;
    if (bones.Chest) bones.Chest.rotation.x = -0.18 - glide * 0.10;
    if (bones.Neck) bones.Neck.rotation.x = -0.42;
    if (bones.Head) bones.Head.rotation.set(-0.42, Math.sin(tau * 0.5) * 0.14, 0);

    // Symmetrical powerful underwater breaststroke arm sweep
    const armPitch = -2.45 + Math.max(0, sweep) * 1.45;
    const armSpread = 0.18 + Math.max(0, sweep) * 0.95;
    const elbowBend = -0.22 - Math.max(0, -glide) * 1.15;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(armPitch, 0, armSpread);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = elbowBend;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(armPitch, 0, -armSpread);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = elbowBend;

    // Frog kick propulsion (phase-shifted after arm pull)
    const frog = Math.max(0, -sweep);
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-frog * 0.72, 0.22 * frog, 0.12 + frog * 0.45);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.18 + frog * 1.42;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.52;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-frog * 0.72, -0.22 * frog, -0.12 - frog * 0.45);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.18 + frog * 1.42;
    if (bones.RightFoot) bones.RightFoot.rotation.x = 0.52;
    setHandCurl(bones, 'Left', 0.10);
    setHandCurl(bones, 'Right', 0.10);
    return true;
  }

  if (clip === 'Dive_Plunge_Entry') {
    const u = (timeSec * 0.72) % 1;
    const arc = Math.sin(u * Math.PI);
    const pitch = u < 0.25 ? (u / 0.25) * 0.4 : 0.4 + ((u - 0.25) / 0.75) * 1.85;
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.14 + arc * 0.46, 0);
      bones.Hips.rotation.x = pitch;
    }
    if (bones.Spine) bones.Spine.rotation.x = -0.12 * arc;
    if (bones.Chest) bones.Chest.rotation.x = -0.14 * arc;
    if (bones.Head) bones.Head.rotation.x = -0.32;

    const armRaise = -0.4 - Math.min(1, u * 1.6) * 2.55;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(armRaise, 0, 0.12);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.12;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(armRaise, 0, -0.12);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.12;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = u < 0.25 ? -0.65 * (u / 0.25) : 0.08;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = u < 0.25 ? 1.15 * (u / 0.25) : 0.08;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = u < 0.25 ? -0.65 * (u / 0.25) : 0.08;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = u < 0.25 ? 1.15 * (u / 0.25) : 0.08;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.55;
    if (bones.RightFoot) bones.RightFoot.rotation.x = 0.55;
    setHandCurl(bones, 'Left', 0.08);
    setHandCurl(bones, 'Right', 0.08);
    return true;
  }

  // =========================================================================
  // COMBATE CORPO A CORPO & LUTA
  // =========================================================================
  if (clip === 'Melee_Punch_Combo') {
    const u = (timeSec * 0.80) % 1;
    // 0..0.33: Left Jab | 0.33..0.66: Right Cross | 0.66..1.0: Left Hook
    const jab = u < 0.33 ? Math.sin((u / 0.33) * Math.PI) : 0;
    const cross = u >= 0.33 && u < 0.66 ? Math.sin(((u - 0.33) / 0.33) * Math.PI) : 0;
    const hook = u >= 0.66 ? Math.sin(((u - 0.66) / 0.34) * Math.PI) : 0;
    const twist = -0.35 + jab * 0.45 - cross * 0.85 + hook * 0.95;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.11, (jab + cross + hook) * 0.06);
      bones.Hips.rotation.set(0.10, twist * 0.45, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08, twist * 0.35, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.08, twist * 0.65, 0);
    if (bones.Head) bones.Head.rotation.set(-0.10, -twist * 0.72, 0);

    // Left arm (jab + hook)
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(
        -0.95 - jab * 0.55 - hook * 0.45,
        -0.25 + hook * 0.85,
        0.25 + hook * 0.65
      );
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.35 + jab * 1.15;

    // Right arm (cross)
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-1.02 - cross * 0.55, 0.30 - cross * 0.25, -0.24);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.42 + cross * 1.24;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.36, 0.10, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.44;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.08;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.20, -0.10, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.22;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.42;
    setHandCurl(bones, 'Left', 0.98, 0.92);
    setHandCurl(bones, 'Right', 0.98, 0.92);
    return true;
  }

  if (clip === 'Melee_Roundhouse_Kick') {
    const u = (timeSec * 0.86) % 1;
    const kick = Math.sin(u * Math.PI);
    const snap = Math.max(0, Math.sin(((u - 0.15) / 0.70) * Math.PI));

    if (bones.Hips) {
      bones.Hips.position.set(-0.08 * kick, baseHipY - 0.06, 0);
      bones.Hips.rotation.set(-0.14 * kick, -1.25 * kick, -0.45 * kick);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.06, 0.35 * kick, 0.18 * kick);
    if (bones.Chest) bones.Chest.rotation.set(0.08, 0.45 * kick, 0.20 * kick);
    if (bones.Head) bones.Head.rotation.set(-0.06, 0.45 * kick, 0.14 * kick);

    // Standing left leg pivots cleanly
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.12, 0.35 * kick, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.22;

    // Right leg whips up into high martial-arts roundhouse kick!
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-1.45 * kick, -0.25 * kick, -0.58 * kick);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.45 * kick - 1.35 * snap;
    if (bones.RightFoot) bones.RightFoot.rotation.x = 0.48 * snap;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.75, -0.25, 0.45);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.25;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.55, 0.35, -0.52);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.35;
    setHandCurl(bones, 'Left', 0.95);
    setHandCurl(bones, 'Right', 0.95);
    return true;
  }

  if (clip === 'Combat_Block_Guard') {
    const pulse = Math.sin(timeSec * 3.4);
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.14, -0.04);
      bones.Hips.rotation.set(0.14, -0.32, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.14, 0.12, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.16 + pulse * 0.02, 0.16, 0);
    if (bones.Head) bones.Head.rotation.set(-0.18, 0.14, 0);

    // Tight high forearms crossed protecting face/jaw
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.32, -0.58, 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.85;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.28, 0.56, -0.24);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.82;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.40, 0.10, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.52;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.12;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.18, -0.10, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.26;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.44;
    setHandCurl(bones, 'Left', 0.96);
    setHandCurl(bones, 'Right', 0.96);
    return true;
  }

  if (clip === 'Combat_Dodge_Step') {
    const u = (timeSec * 1.1) % 1;
    const dash = Math.sin(u * Math.PI * 2);
    const dip = Math.abs(dash);
    if (bones.Hips) {
      bones.Hips.position.set(dash * 0.22, baseHipY - 0.14 - dip * 0.10, 0);
      bones.Hips.rotation.set(0.16, -dash * 0.28, -dash * 0.18);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.14, dash * 0.16, dash * 0.12);
    if (bones.Chest) bones.Chest.rotation.set(0.12, dash * 0.16, dash * 0.10);
    if (bones.Head) bones.Head.rotation.set(-0.16, 0, -dash * 0.08);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.48, 0, 0.18 + Math.max(0, dash) * 0.38);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.78 + dip * 0.35;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.48, 0, -0.18 - Math.max(0, -dash) * 0.38);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.78 + dip * 0.35;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.82, -0.24, 0.32);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.35;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.88, 0.24, -0.32);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.35;
    setHandCurl(bones, 'Left', 0.92);
    setHandCurl(bones, 'Right', 0.92);
    return true;
  }

  // =========================================================================
  // ARMAS DE FOGO
  // =========================================================================
  if (clip === 'Pistol_Aim_Shoot') {
    const u = (timeSec * 0.92) % 1;
    // Crisp recoil kick at u = 0.35 and u = 0.65 (double-tap!)
    const kick1 = u > 0.30 && u < 0.46 ? Math.sin(((u - 0.30) / 0.16) * Math.PI) : 0;
    const kick2 = u > 0.62 && u < 0.78 ? Math.sin(((u - 0.62) / 0.16) * Math.PI) : 0;
    const recoil = Math.max(kick1, kick2);
    const breath = Math.sin(timeSec * 2.1) * 0.012;

    // Weaver/Isosceles tactical stance — both feet planted, pistol dead-level forward!
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.05, -recoil * 0.018);
      bones.Hips.rotation.set(0.05, -0.18, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.06 - recoil * 0.03, 0.08, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.05 - recoil * 0.05 + breath, 0.10, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.04, 0.02, 0);
    if (bones.Head) bones.Head.rotation.set(-0.04, 0.02, -0.05);

    // Two-handed tactical pistol grip straight ahead (RH & LH meet cleanly at center sightline!)
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, -0.12, 0.03);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.46 - recoil * 0.15 + breath, 0.36, -0.03);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.14 - recoil * 0.08;
    // Wrist counter-yaw & level pitch so pistol barrel aims dead straight along world +Z!
    if (bones.RightHand) bones.RightHand.rotation.set(0.06 - recoil * 0.18, -0.34, 0);

    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, 0.16, -0.02);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.38 - recoil * 0.13 + breath, -0.52, 0.06);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.34 - recoil * 0.08;

    // Balanced grounded staggered stance
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.26, 0.08, 0.10);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.32;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.06;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.18, -0.08, -0.10);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.18;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.36;

    setTriggerHand(bones, 'Right', recoil);
    setHandCurl(bones, 'Left', 0.85, 0.65);
    return true;
  }

  if (clip === 'Rifle_Aim_Shoot') {
    const u = (timeSec * 0.85) % 1;
    const recoil = u > 0.40 && u < 0.60 ? Math.sin(((u - 0.40) / 0.20) * Math.PI) : 0;

    // Authentic bladed tactical rifle stance: Left shoulder forward (+Z), Right shoulder back (-Z) pocket!
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.06, -recoil * 0.028);
      bones.Hips.rotation.set(0.06, -0.52, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.06 - recoil * 0.03, 0.04, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.05 - recoil * 0.05, 0.04, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.02, 0.20, -0.04);
    if (bones.Head) bones.Head.rotation.set(0.05, 0.24, -0.12); // cheek welded straight down rifle sights!

    // Shoulders braced for two-handed rifle grip (exact arm/hand positioning solved by TwoHandedArmIK!)
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, -0.10, 0.04);
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, 0.18, 0.02);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.34, 0.14, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.42;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.08;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.24, -0.14, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.24;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.46;

    setTriggerHand(bones, 'Right', recoil);
    setHandCurl(bones, 'Left', 0.86, 0.42);
    return true;
  }

  if (clip === 'Weapon_Reload') {
    const u = (timeSec * 0.64) % 1;
    // 0..0.35: drop mag -> 0.35..0.70: grab fresh mag from hip -> 0.70..1.0: slap mag in & rack slide
    const grabHip = u > 0.25 && u < 0.62 ? Math.sin(((u - 0.25) / 0.37) * Math.PI) : 0;
    const rack = u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) : 0;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.04, 0);
      bones.Hips.rotation.y = -0.16;
    }
    if (bones.Chest) bones.Chest.rotation.set(0.08, 0.10, 0);
    if (bones.Head) bones.Head.rotation.set(0.20, 0.04, 0);

    // Right hand holds pistol canted slightly inward at chest level
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.86 + rack * 0.10, 0.38, -0.16);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.16;
    if (bones.RightHand) bones.RightHand.rotation.set(0.42, -0.22, -0.24);

    // Left hand reaches to left belt pouch then snaps up to magazine well / slide
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.88 + grabHip * 0.82, -0.46 + grabHip * 0.52, 0.14 + grabHip * 0.14);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.32 + grabHip * 0.85 - rack * 0.16;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.18, 0.06, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.24;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.06;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.14, -0.06, -0.08);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.16;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.30;
    setHandCurl(bones, 'Right', 0.90);
    setHandCurl(bones, 'Left', 0.86);
    return true;
  }

  if (clip === 'Cover_Peek_Shoot') {
    const u = (timeSec * 0.48) % 1;
    const peek = u > 0.25 && u < 0.78 ? Math.sin(((u - 0.25) / 0.53) * Math.PI) : 0;
    const fire = u > 0.46 && u < 0.58 ? Math.sin(((u - 0.46) / 0.12) * Math.PI) : 0;

    if (bones.Hips) {
      bones.Hips.position.set(peek * 0.16, baseHipY - 0.24 + peek * 0.08, 0);
      bones.Hips.rotation.set(0.14, -0.30 + peek * 0.20, -peek * 0.18);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.12, 0.12, -peek * 0.14);
    if (bones.Chest) bones.Chest.rotation.set(0.08, 0.16, -peek * 0.14);
    if (bones.Head) bones.Head.rotation.set(-0.12, 0.10, peek * 0.12);

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.78 - peek * 0.68 - fire * 0.14, 0.36 - peek * 0.08, -0.14);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.26 + peek * 1.10;
    if (bones.RightHand) bones.RightHand.rotation.set(0.38 - peek * 0.32 - fire * 0.16, -0.26, 0);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.74 - peek * 0.62, -0.48, 0.12);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.24 + peek * 0.84;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.88, 0.10, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.38;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.50;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.76, -0.10, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.30;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.54;
    setTriggerHand(bones, 'Right', fire);
    setHandCurl(bones, 'Left', 0.82);
    return true;
  }

  // =========================================================================
  // ARMAS BRANCAS
  // =========================================================================
  if (clip === 'Blade_Slash_Combo') {
    const u = (timeSec * 0.86) % 1;
    // Fast diagonal forehand slash + backhand return slash in front of body
    const slash1 = u < 0.48 ? Math.sin((u / 0.48) * Math.PI) : 0;
    const slash2 = u >= 0.48 ? Math.sin(((u - 0.48) / 0.52) * Math.PI) : 0;
    const yaw = -0.38 + slash1 * 0.92 - slash2 * 0.82;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.08, (slash1 + slash2) * 0.05);
      bones.Hips.rotation.set(0.10, yaw * 0.45, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08, yaw * 0.32, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.08, yaw * 0.52, 0);
    if (bones.Head) bones.Head.rotation.set(-0.10, -yaw * 0.68, 0);

    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(
        -1.35 + slash1 * 0.52 - slash2 * 0.22,
        -0.38 + slash1 * 1.15 - slash2 * 0.95,
        -0.34 + slash1 * 0.35 - slash2 * 0.25
      );
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.78 + slash1 * 0.45 + slash2 * 0.38;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.68, -0.28, 0.28);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.18;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.36, 0.10, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.46;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.10;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.22, -0.10, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.24;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.46;
    setHandCurl(bones, 'Right', 0.98, 0.90);
    setHandCurl(bones, 'Left', 0.85);
    return true;
  }

  if (clip === 'Heavy_Axe_Swing') {
    const u = (timeSec * 0.72) % 1;
    // 0..0.45: windup overhead -> 0.45..0.68: heavy cleave down -> 0.68..1.0: recovery
    const swingAngle = sampleCyclic(u, [-0.85, -2.05, -2.55, -2.45, -0.55, 0.12, -0.18, -0.58]);
    const torsoPitch = sampleCyclic(u, [0.04, -0.16, -0.22, -0.14, 0.30, 0.38, 0.22, 0.10]);

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.08 - Math.max(0, torsoPitch) * 0.12, 0);
      bones.Hips.rotation.set(torsoPitch * 0.40, -0.22, 0);
    }
    if (bones.Spine) bones.Spine.rotation.x = torsoPitch * 0.42;
    if (bones.Chest) bones.Chest.rotation.set(torsoPitch * 0.50, 0.16, 0);
    if (bones.Head) bones.Head.rotation.x = -torsoPitch * 0.50;

    // Both hands gripping heavy two-handed axe handle together
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(swingAngle, 0.42, -0.10);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.62;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(swingAngle + 0.06, -0.46, 0.12);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.68;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.36, 0.10, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.48;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.12;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.22, -0.10, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.24;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.46;
    setHandCurl(bones, 'Right', 0.98, 0.92);
    setHandCurl(bones, 'Left', 0.98, 0.92);
    return true;
  }

  if (clip === 'Stealth_Takedown') {
    const u = (timeSec * 0.66) % 1;
    const strike = u > 0.35 && u < 0.78 ? Math.sin(((u - 0.35) / 0.43) * Math.PI) : 0;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.24 + strike * 0.06, strike * 0.08);
      bones.Hips.rotation.set(0.22, -0.22 + strike * 0.35, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.18, strike * 0.22, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.14, strike * 0.28, 0);
    if (bones.Head) bones.Head.rotation.set(-0.22, -strike * 0.18, 0);

    // Left arm wraps forward to restrain; right arm executes quick close-quarters strike
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.18 - strike * 0.22, -0.45 - strike * 0.35, 0.22);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.25 - strike * 0.32;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.85 - strike * 0.72, 0.42 - strike * 0.65, -0.35);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.55 + strike * 0.85;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.88, 0.10, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.32;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.35, -0.10, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.15;
    setHandCurl(bones, 'Left', 0.88);
    setHandCurl(bones, 'Right', 0.98);
    return true;
  }

  // =========================================================================
  // PILOTAGEM DE VEÍCULOS
  // =========================================================================
  if (clip === 'Drive_Car_Steer') {
    const t = timeSec * 1.4;
    const steer = Math.sin(t) * 0.55;
    const shiftGear = Math.max(0, Math.sin(t * 0.55 - 1.2)) ** 4;

    // Seated car driver posture (feet on gas/brake pedals, hands turning steering wheel + gear shift!)
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.36 + Math.sin(timeSec * 11) * 0.004, 0);
      bones.Hips.rotation.set(-0.14, 0, steer * 0.04);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.08, 0, steer * 0.05);
    if (bones.Chest) bones.Chest.rotation.set(-0.05, steer * 0.06, steer * 0.06);
    if (bones.Head) bones.Head.rotation.set(0.10, -steer * 0.24, -steer * 0.06);

    // Legs seated forward operating pedals
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-1.42, 0.06, 0.12);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.26;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.18;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-1.38, -0.06, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.18;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.10 + Math.sin(t * 1.8) * 0.14;

    // Left hand on 10-o'clock steering wheel; right hand alternates wheel & center gear stick!
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.12 - steer * 0.28, -0.14, 0.20);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.68 - steer * 0.18;

    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(
        -1.12 + steer * 0.28 + shiftGear * 0.62,
        0.14 + shiftGear * 0.24,
        -0.20 + shiftGear * 0.08
      );
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.68 + steer * 0.18 - shiftGear * 0.42;
    setHandCurl(bones, 'Left', 0.88);
    setHandCurl(bones, 'Right', 0.88);
    return true;
  }

  if (clip === 'Ride_Motorcycle') {
    const t = timeSec * 1.5;
    const lean = Math.sin(t) * 0.18;
    const roadVib = Math.sin(timeSec * 18) * 0.004;

    if (bones.Hips) {
      bones.Hips.position.set(lean * 0.08, baseHipY - 0.30 + roadVib, 0);
      bones.Hips.rotation.set(0.24, lean * 0.10, -lean);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.22, 0, -lean * 0.18);
    if (bones.Chest) bones.Chest.rotation.set(0.18, 0, -lean * 0.14);
    if (bones.Neck) bones.Neck.rotation.x = -0.28;
    if (bones.Head) bones.Head.rotation.set(-0.28, -lean * 0.32, lean * 0.42); // horizon level!

    // Straddling motorcycle tank with knees tucked on footpegs
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-1.12, 0.18, 0.34);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 1.62;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.32;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-1.12, -0.18, -0.34);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 1.62;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.32;

    // Hands forward gripping handlebars + right wrist twisting throttle
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.26, -0.10, 0.34);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.45;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.26, 0.10, -0.34);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.45;
    if (bones.RightHand) bones.RightHand.rotation.x = -0.12 - Math.max(0, Math.cos(t)) * 0.22;
    setHandCurl(bones, 'Left', 0.92);
    setHandCurl(bones, 'Right', 0.92);
    return true;
  }

  if (clip === 'Pilot_Boat_Helm') {
    const t = timeSec * 1.4;
    const waveRoll = Math.sin(t * 1.2) * 0.08;
    const helm = Math.sin(t * 0.85) * 0.42;

    if (bones.Hips) {
      bones.Hips.position.set(waveRoll * 0.25, baseHipY - 0.06 + Math.cos(t * 1.2) * 0.02, 0);
      bones.Hips.rotation.set(0.06, 0, waveRoll);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08, helm * 0.08, -waveRoll * 0.55);
    if (bones.Chest) bones.Chest.rotation.set(0.06, helm * 0.10, -waveRoll * 0.45);
    if (bones.Head) bones.Head.rotation.set(-0.08, -helm * 0.18, 0);

    // Wide braced sea-legs stance on boat deck
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.22, 0.08, 0.20);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.38;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.18, -0.08, -0.20);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.34;

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.98 - helm * 0.28, -0.12, 0.22);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.75;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.98 + helm * 0.28, 0.12, -0.22);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.75;
    setHandCurl(bones, 'Left', 0.88);
    setHandCurl(bones, 'Right', 0.88);
    return true;
  }

  // =========================================================================
  // EQUIPAMENTOS, INVESTIGAÇÃO & DIÁLOGO
  // =========================================================================
  if (clip === 'Photo_Camera_Shoot') {
    const u = (timeSec * 0.46) % 1;
    // Smoothly raises camera to eye, pans to frame subject, clicks shutter!
    const raise = u < 0.22 ? u / 0.22 : u > 0.82 ? (1 - u) / 0.18 : 1;
    const pan = Math.sin(u * Math.PI * 2) * 0.22 * raise;
    const click = u > 0.50 && u < 0.58 ? 1 : 0;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.04, 0);
      bones.Hips.rotation.y = -0.12 + pan * 0.35;
    }
    if (bones.Spine) bones.Spine.rotation.set(0.05 * raise, pan * 0.35, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.04 * raise, pan * 0.45, 0);
    if (bones.Head) bones.Head.rotation.set(0.08 * raise, pan * 0.25, -0.08 * raise);

    // Both hands raised cradling camera viewfinder right in front of right eye; wrist levels lens straight forward (+Z)!
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.30 - raise * 0.72, 0.44 * raise, -0.16 - raise * 0.10);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.45 - raise * 1.12;
    if (bones.RightHand) bones.RightHand.rotation.set(0.98 * raise, -0.40 * raise, 0);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.30 - raise * 0.76, -0.48 * raise, 0.14 + raise * 0.08);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.48 - raise * 1.10;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.16, 0.06, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.20;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.04;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.14, -0.06, -0.08);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.16;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.30;

    setTriggerHand(bones, 'Right', click);
    setHandCurl(bones, 'Left', 0.65);
    return true;
  }

  if (clip === 'Smartphone_Inspect') {
    const t = timeSec * 2.4;
    const thumbTap = Math.max(0, Math.sin(t * 2.4));

    if (bones.Hips) {
      bones.Hips.position.set(0.015 * Math.sin(t * 0.4), baseHipY - 0.02, 0);
      bones.Hips.rotation.y = -0.06;
    }
    if (bones.Spine) bones.Spine.rotation.x = 0.06;
    if (bones.Chest) bones.Chest.rotation.x = 0.08;
    // Head tilted naturally downward reading smartphone screen
    if (bones.Neck) bones.Neck.rotation.x = 0.24;
    if (bones.Head) bones.Head.rotation.set(0.28 + Math.sin(t * 0.6) * 0.03, 0.04, 0);

    // Right hand holds smartphone at chest height angled toward eyes; left hand supports/scrolls
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.62, 0.36, -0.14);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.28;
    if (bones.RightHand) bones.RightHand.rotation.set(0.46, -0.28, 0.16);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.58, -0.38, 0.14);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.22 + thumbTap * 0.06;

    setHandCurl(bones, 'Right', 0.68, 0.25 + thumbTap * 0.45);
    setHandCurl(bones, 'Left', 0.56, 0.30 + (1 - thumbTap) * 0.38);
    return true;
  }

  if (clip === 'Flashlight_Search') {
    const t = timeSec * 1.25;
    const scanYaw = Math.sin(t) * 0.58;
    const scanPitch = Math.sin(t * 0.7) * 0.16;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.04, 0);
      bones.Hips.rotation.set(0.05, scanYaw * 0.22, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.06, scanYaw * 0.28, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.05, scanYaw * 0.38, 0);
    if (bones.Neck) bones.Neck.rotation.set(scanPitch * 0.35, scanYaw * 0.25, 0);
    if (bones.Head) bones.Head.rotation.set(scanPitch * 0.45, scanYaw * 0.30, 0);

    // Alan Wake / Resident Evil tense flashlight sweep dead-level ahead at shoulder height
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.12 + scanPitch, -scanYaw * 0.30 + 0.14, -0.12);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.46;
    if (bones.RightHand) bones.RightHand.rotation.set(0.04, -0.10, 0);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.42, -0.18, 0.20);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.92;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.22, 0.06, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.28;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.06;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.16, -0.06, -0.08);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.18;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.34;
    setHandCurl(bones, 'Right', 0.90);
    setHandCurl(bones, 'Left', 0.52);
    return true;
  }

  if (clip === 'Interact_Pickup_Door') {
    const u = (timeSec * 0.60) % 1;
    const reach = Math.sin(u * Math.PI);
    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.18 * reach, reach * 0.08);
      bones.Hips.rotation.set(0.18 * reach, -0.16 * reach, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.24 * reach, 0.14 * reach, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.22 * reach, 0.18 * reach, 0);
    if (bones.Head) bones.Head.rotation.x = 0.22 * reach;

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.25 - reach * 1.08, 0.18 * reach, -0.14);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -0.35 - reach * 0.28;
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(0.18 * reach, 0, 0.16);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.42;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.x = -0.58 * reach;
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.88 * reach;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.x = -0.32 * reach;
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.72 * reach;
    setHandCurl(bones, 'Right', 0.22 + reach * 0.68);
    setHandCurl(bones, 'Left', 0.35);
    return true;
  }

  return false;
}
