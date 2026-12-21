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
  all: 'Todas (52)',
  locomotion: 'Locomoção & Fuga',
  melee_combat: 'Luta Corpo a Corpo',
  stylish_poses: 'Poses JoJo & Fashion',
  stealth_acrobatics: 'Furtivo, Salto & Rolamento',
  climbing: 'Escalada & Beiradas',
  water_diving: 'Água & Mergulho',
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
  { id: 'Walk_Feminine_Catwalk', label: 'Caminhada Feminina / Passarela', category: 'locomotion', durationSec: 1.12, loop: true, prop: 'none' },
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
  { id: 'Combat_Ready', label: 'Guarda de Combate (Boxe / MMA)', category: 'melee_combat', durationSec: 2.0, loop: true, prop: 'none', defaultExport: true },
  { id: 'Melee_Punch_Combo', label: 'Combo de Socos (Jab + Direto + Gancho)', category: 'melee_combat', durationSec: 1.38, loop: true, prop: 'none', defaultExport: true },
  { id: 'Melee_Roundhouse_Kick', label: 'Chute Circular Alto (Roundhouse)', category: 'melee_combat', durationSec: 1.22, loop: true, prop: 'none' },
  { id: 'Melee_Uppercut_Finisher', label: 'Gancho Ascendente (Uppercut Finalizador)', category: 'melee_combat', durationSec: 1.18, loop: true, prop: 'none' },
  { id: 'Melee_Spinning_Back_Kick', label: 'Chute Giratório 360° (Back Kick)', category: 'melee_combat', durationSec: 1.28, loop: true, prop: 'none' },
  { id: 'Combat_Block_Guard', label: 'Bloqueio / Defesa Fechada (Absorção)', category: 'melee_combat', durationSec: 1.8, loop: true, prop: 'none' },
  { id: 'Combat_Dodge_Step', label: 'Esquiva de Boxe (Slip & Bob-and-Weave)', category: 'melee_combat', durationSec: 1.05, loop: true, prop: 'none' },
  { id: 'Combat_Taunt_Challenge', label: 'Provocação de Luta ("Vem Pra Cima")', category: 'melee_combat', durationSec: 2.1, loop: true, prop: 'none' },

  // 6. Poses Estilo JoJo & Fashion / Jogo de Luta
  { id: 'Pose_JoJo_Menacing', label: 'Pose JoJo: Apontar Ameaçador (Jotaro / Dio)', category: 'stylish_poses', durationSec: 3.2, loop: true, prop: 'none' },
  { id: 'Pose_JoJo_Hand_Face', label: 'Pose JoJo: Mão no Rosto (Jonathan / Caesar)', category: 'stylish_poses', durationSec: 3.4, loop: true, prop: 'none' },
  { id: 'Pose_JoJo_Back_Arch', label: 'Pose JoJo: Arco Dramático (Giorno / Killer Queen)', category: 'stylish_poses', durationSec: 3.4, loop: true, prop: 'none' },
  { id: 'Pose_Fashion_Runway_Hip', label: 'Pose Fashion: Passarela & Quadril', category: 'stylish_poses', durationSec: 3.2, loop: true, prop: 'none' },
  { id: 'Pose_Fashion_Vogue_Frame', label: 'Pose Fashion: Moldura Editorial (Vogue)', category: 'stylish_poses', durationSec: 3.2, loop: true, prop: 'none' },
  { id: 'Pose_Fighting_Victory', label: 'Pose Vitória: Jogo de Luta (Finalizador)', category: 'stylish_poses', durationSec: 3.0, loop: true, prop: 'none' },

  // 7. Armas de Fogo
  { id: 'Pistol_Aim_Shoot', label: 'Pistola: Mirar & Atirar (Recuo)', category: 'firearms', durationSec: 1.1, loop: true, prop: 'pistol', defaultExport: true },
  { id: 'Rifle_Aim_Shoot', label: 'Rifle / Escopeta: Mirar & Atirar', category: 'firearms', durationSec: 1.2, loop: true, prop: 'rifle', defaultExport: true },
  { id: 'Weapon_Reload', label: 'Recarregar Arma (Troca de Pente)', category: 'firearms', durationSec: 1.6, loop: true, prop: 'pistol' },
  { id: 'Cover_Peek_Shoot', label: 'Cobertura na Parede & Atirar', category: 'firearms', durationSec: 2.1, loop: true, prop: 'pistol' },

  // 8. Armas Brancas
  { id: 'Blade_Slash_Combo', label: 'Faca / Espada: Corte Duplo', category: 'melee_weapons', durationSec: 1.15, loop: true, prop: 'blade', defaultExport: true },
  { id: 'Heavy_Axe_Swing', label: 'Machado / Bastão: Golpe Pesado', category: 'melee_weapons', durationSec: 1.4, loop: true, prop: 'axe' },
  { id: 'Stealth_Takedown', label: 'Abate Furtivo por Trás', category: 'melee_weapons', durationSec: 1.5, loop: true, prop: 'blade' },

  // 9. Pilotagem de Veículos
  { id: 'Drive_Car_Steer', label: 'Dirigir Carro (Volante + Marcha)', category: 'vehicles', durationSec: 2.4, loop: true, prop: 'steering_wheel', defaultExport: true },
  { id: 'Ride_Motorcycle', label: 'Pilotar Moto (Curva Inclinada)', category: 'vehicles', durationSec: 2.2, loop: true, prop: 'none' },
  { id: 'Pilot_Boat_Helm', label: 'Pilotar Barco / Lancha (Em Pé)', category: 'vehicles', durationSec: 2.4, loop: true, prop: 'steering_wheel' },

  // 10. Equipamentos, Investigação & Diálogo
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
 * Asymmetric martial-arts snap envelope over local phase t in [0, 1]:
 * fast explosive acceleration -> crisp impact peak -> elastic return to guard.
 */
function strikeEnvelope(t: number, peakAt = 0.30, hold = 0.14): number {
  if (t <= 0 || t >= 1) return 0;
  if (t < peakAt) {
    const k = t / peakAt;
    return 1 - (1 - k) * (1 - k) * (1 - k);
  }
  if (t < peakAt + hold) {
    return 1;
  }
  const k = (t - peakAt - hold) / Math.max(1e-4, 1 - peakAt - hold);
  return 0.5 * (1 + Math.cos(k * Math.PI));
}

function smoothWindow(u: number, start: number, end: number): number {
  if (u <= start || u >= end) return 0;
  return (u - start) / (end - start);
}

type StylizedHandStyle = 'graceful' | 'jojo_point' | 'jojo_spread' | 'beckon';

function setStylizedHand(
  bones: BonesMap,
  side: 'Left' | 'Right',
  style: StylizedHandStyle,
  wavePhase = 0
): void {
  const s = side === 'Left' ? 1 : -1;
  if (style === 'graceful') {
    // Soft editorial / runway cascading fingers (index straightest, pinky gently curved)
    const curls = { Index: 0.10, Middle: 0.18, Ring: 0.28, Pinky: 0.38 };
    for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
      const c = curls[finger];
      if (bones[`${side}${finger}1`]) bones[`${side}${finger}1`].rotation.z = -s * c * 0.72;
      if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * c * 0.85;
      if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * c * 0.65;
    }
    if (bones[`${side}Thumb1`]) {
      bones[`${side}Thumb1`].rotation.x = 0.12;
      bones[`${side}Thumb1`].rotation.z = -s * 0.14;
    }
    return;
  }

  if (style === 'jojo_point') {
    // Iconic Jotaro / Dio dramatic pointing hand: index straight & locked, other 3 curled tight!
    setHandCurl(bones, side, 0.96, 0.78);
    if (bones[`${side}Index1`]) bones[`${side}Index1`].rotation.z = 0;
    if (bones[`${side}Index2`]) bones[`${side}Index2`].rotation.z = 0;
    if (bones[`${side}Index3`]) bones[`${side}Index3`].rotation.z = 0;
    if (bones[`${side}Thumb1`]) {
      bones[`${side}Thumb1`].rotation.x = 0.15;
      bones[`${side}Thumb1`].rotation.z = -s * 0.24;
    }
    return;
  }

  if (style === 'jojo_spread') {
    // Theatrical fanned/arched JoJo pose fingers (Jonathan / Caesar / Giorno)
    const curls = { Index: 0.08, Middle: 0.14, Ring: 0.26, Pinky: 0.16 };
    const splays = { Index: 0.18, Middle: 0.05, Ring: -0.07, Pinky: -0.20 };
    for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
      const c = curls[finger];
      if (bones[`${side}${finger}1`]) {
        bones[`${side}${finger}1`].rotation.set(splays[finger], 0, -s * c * 0.65);
      }
      if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * c * 0.85;
      if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * c * 0.60;
    }
    if (bones[`${side}Thumb1`]) {
      bones[`${side}Thumb1`].rotation.set(0.28, 0, s * 0.10);
    }
    return;
  }

  // 'beckon': fighting-game "bring it on" beckoning curl wave
  const curlAmt = 0.16 + 0.72 * Math.max(0, Math.sin(wavePhase));
  for (const finger of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
    if (bones[`${side}${finger}1`]) bones[`${side}${finger}1`].rotation.z = -s * curlAmt * 0.80;
    if (bones[`${side}${finger}2`]) bones[`${side}${finger}2`].rotation.z = -s * curlAmt * 1.05;
    if (bones[`${side}${finger}3`]) bones[`${side}${finger}3`].rotation.z = -s * curlAmt * 0.85;
  }
  if (bones[`${side}Thumb1`]) {
    bones[`${side}Thumb1`].rotation.x = 0.18;
    bones[`${side}Thumb1`].rotation.z = -s * 0.25;
  }
}

/**
 * Evaluates extended full-body gameplay, combat, locomotion, and stylish pose animations
 * onto the 53-bone canonical rig. Returns true if handled.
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
  if (clip === 'Walk_Feminine_Catwalk') {
    const u = (timeSec * (1 / 1.12)) % 1;
    const uR = (u + 0.5) % 1;
    const tau = u * Math.PI * 2;

    // Straighter runway stance knee + pointed catwalk ankle roll + narrow centerline footfall
    const thighKeys = [-0.42, -0.10, 0.18, 0.36, 0.24, -0.06, -0.44, -0.48];
    const kneeKeys  = [ 0.05,  0.14, 0.06, 0.22, 0.78,  0.96,  0.52,  0.10];
    const ankleKeys = [-0.08,  0.04, 0.10, 0.38, 0.32,  0.06,  0.00, -0.08];
    const toeKeys   = [ 0.00,  0.00, -0.12, -0.44, -0.14, 0.00, 0.00, 0.00];

    const lThigh = sampleCyclic(u, thighKeys);
    const lKnee = sampleCyclic(u, kneeKeys);
    const lAnkle = sampleCyclic(u, ankleKeys);
    const lToe = sampleCyclic(u, toeKeys);

    const rThigh = sampleCyclic(uR, thighKeys);
    const rKnee = sampleCyclic(uR, kneeKeys);
    const rAnkle = sampleCyclic(uR, ankleKeys);
    const rToe = sampleCyclic(uR, toeKeys);

    // Expressive feminine figure-8 hip sway & stance-side hip pop (Rz > 0 lifts Left hip)
    const hipSway = Math.sin(tau) * 0.044;
    const hipYaw = -Math.cos(tau) * 0.165;
    const hipRoll = Math.sin(tau) * 0.115;

    if (bones.Hips) {
      bones.Hips.position.set(hipSway, baseHipY, 0);
      bones.Hips.rotation.set(0.055, hipYaw, hipRoll);
    }

    // Poised lumbar S-curve & counter-rotation keeping shoulders level & gliding smoothly
    if (bones.Spine) bones.Spine.rotation.set(-0.048, -hipYaw * 0.42, -hipRoll * 0.62);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.032, -hipYaw * 0.44, -hipRoll * 0.34);
    if (bones.Chest) bones.Chest.rotation.set(-0.020, -hipYaw * 0.48, -hipRoll * 0.20);
    if (bones.UpperChest) bones.UpperChest.rotation.set(-0.010, -hipYaw * 0.28, 0);
    if (bones.Neck) bones.Neck.rotation.set(0.025, hipYaw * 0.34, 0);
    if (bones.Head) bones.Head.rotation.set(-0.030, hipYaw * 0.38, -hipRoll * 0.14);

    // Adducted catwalk leg placement toward centerline (never intersecting knees)
    const lAdduct = -0.058 - Math.cos(tau) * 0.014;
    const rAdduct = 0.058 + Math.cos(tau) * 0.014;
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(lThigh, 0.055, lAdduct);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = lKnee;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = lAnkle;
    if (bones.LeftToeBase) bones.LeftToeBase.rotation.x = lToe;

    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(rThigh, -0.055, rAdduct);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = rKnee;
    if (bones.RightFoot) bones.RightFoot.rotation.x = rAnkle;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = rToe;

    // Graceful relaxed arm carriage slightly sweeping behind the hip line
    const armKeys = [0.28, 0.20, -0.02, -0.22, -0.26, -0.14, 0.08, 0.25];
    const elbowKeys = [-0.22, -0.26, -0.34, -0.44, -0.46, -0.36, -0.26, -0.22];
    const lArm = sampleCyclic(u, armKeys);
    const rArm = sampleCyclic(uR, armKeys);

    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -lArm * 0.10, 0.015);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, rArm * 0.10, -0.015);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(lArm, 0.04, 0.075 + Math.max(0, hipSway) * 0.45);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(sampleCyclic(u, elbowKeys), -0.12, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(0.08 + lArm * 0.16, 0, -0.10);

    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(rArm, -0.04, -0.075 - Math.max(0, -hipSway) * 0.45);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(sampleCyclic(uR, elbowKeys), 0.12, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(0.08 + rArm * 0.16, 0, 0.10);

    setStylizedHand(bones, 'Left', 'graceful');
    setStylizedHand(bones, 'Right', 'graceful');
    return true;
  }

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
  // COMBATE CORPO A CORPO & LUTA (Biomechanical Kinetic-Chain Upgrades)
  // =========================================================================
  if (clip === 'Melee_Punch_Combo') {
    const u = (timeSec * (1 / 1.38)) % 1;
    // 3-hit orthodox combo with fast snap, hip/foot pivot, and tight cheek guard!
    const jab = strikeEnvelope(smoothWindow(u, 0.02, 0.30), 0.28, 0.12);
    const cross = strikeEnvelope(smoothWindow(u, 0.31, 0.64), 0.30, 0.14);
    const hookLoad = strikeEnvelope(smoothWindow(u, 0.58, 0.76), 0.55, 0.10);
    const hook = strikeEnvelope(smoothWindow(u, 0.66, 0.98), 0.30, 0.14);

    // Hip yaw: negative = bladed orthodox stance (left side forward); positive = right hip drives forward
    const hipYaw = -0.44 - jab * 0.10 + cross * 0.66 + hookLoad * 0.18 - hook * 0.54;
    const chestYaw = 0.14 - jab * 0.18 + cross * 0.38 + hookLoad * 0.14 - hook * 0.62;
    const stepZ = jab * 0.06 + cross * 0.09 + hook * 0.06;
    const weightX = -cross * 0.025 + hook * 0.04;

    if (bones.Hips) {
      bones.Hips.position.set(weightX, baseHipY - 0.085 - (cross + hook) * 0.02, stepZ);
      bones.Hips.rotation.set(0.08 + cross * 0.04, hipYaw, hook * 0.06 - cross * 0.04);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08, chestYaw * 0.35, 0);
    if (bones.Spine1) bones.Spine1.rotation.set(0.06, chestYaw * 0.35, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.07 + (jab + cross) * 0.03, chestYaw * 0.55, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.08, -(hipYaw + chestYaw) * 0.35, 0);
    if (bones.Head) bones.Head.rotation.set(0.05, -(hipYaw + chestYaw) * 0.58, -0.03);

    // Shoulder protraction drives reach cleanly along target line
    if (bones.LeftShoulder) {
      bones.LeftShoulder.rotation.set(0, -0.14 - jab * 0.24 - hook * 0.20, 0.10 + jab * 0.06 + hook * 0.10);
    }
    if (bones.RightShoulder) {
      bones.RightShoulder.rotation.set(0, 0.12 + cross * 0.26, -0.08 - cross * 0.08);
    }

    // LEFT ARM: orthodox guard -> dead-straight jab (+Z) -> horizontal high-elbow left hook!
    if (bones.LeftUpperArm) {
      const lPitch = -0.94 - jab * 0.62 - hook * 0.52;
      // Exact centerline jab aim + crisp sweeping left hook across target!
      const lYaw = -0.18 + jab * 0.62 + hookLoad * 0.55 - hook * 0.16;
      const lAbduct = 0.12 - jab * 0.06 + hook * 0.62 + hookLoad * 0.24;
      bones.LeftUpperArm.rotation.set(lPitch, lYaw, lAbduct);
    }
    if (bones.LeftLowerArm) {
      const lElbow = -1.26 + jab * 1.20 - hook * 0.18;
      const lPronate = -0.22 - jab * 0.48 - hook * 0.35;
      bones.LeftLowerArm.rotation.set(lElbow, lPronate, 0);
    }

    // RIGHT ARM: tight cheek guard -> explosive straight right cross dead-center (+Z)!
    if (bones.RightUpperArm) {
      const rPitch = -0.78 - cross * 0.80;
      const rYaw = 0.24 - cross * 1.02;
      const rAbduct = -0.10 + cross * 0.06;
      bones.RightUpperArm.rotation.set(rPitch, rYaw, rAbduct);
    }
    if (bones.RightLowerArm) {
      const rElbow = -1.58 + cross * 1.52;
      const rPronate = 0.25 + cross * 0.48;
      bones.RightLowerArm.rotation.set(rElbow, rPronate, 0);
    }

    // Active boxing footwork: lead leg steps & plants; rear heel pivots sharply on cross!
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.set(-0.38 - jab * 0.12 - hook * 0.08, 0.12 + hook * 0.24, 0.11);
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.48 + jab * 0.10 + hook * 0.12;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.10;

    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(0.22 + cross * 0.10, -0.14 - cross * 0.34, -0.11);
    }
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.34 + cross * 0.08;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.52 - cross * 0.16;
    if (bones.RightToeBase) bones.RightToeBase.rotation.x = -0.14 - cross * 0.16;

    setHandCurl(bones, 'Left', 0.98, 0.94);
    setHandCurl(bones, 'Right', 0.98, 0.94);
    return true;
  }

  if (clip === 'Melee_Roundhouse_Kick') {
    const u = (timeSec * (1 / 1.22)) % 1;
    // Authentic 4-phase martial-arts high roundhouse: pivot -> high chamber -> horizontal whip -> rechamber!
    const lift = strikeEnvelope(smoothWindow(u, 0.06, 0.94), 0.38, 0.16);
    const snap = strikeEnvelope(smoothWindow(u, 0.30, 0.76), 0.34, 0.14);

    // Positive Hips.y turns RIGHT hip OVER toward target (+Z); negative Hips.z leans torso LEFT for high kick!
    if (bones.Hips) {
      bones.Hips.position.set(0.10 * lift, baseHipY - 0.04 + lift * 0.03, 0.05 * snap);
      bones.Hips.rotation.set(-0.14 * lift, -0.34 + lift * 1.48, -0.46 * lift);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.06, -0.18 * lift, 0.10 * lift);
    if (bones.Spine1) bones.Spine1.rotation.set(0.04, -0.18 * lift, 0.08 * lift);
    if (bones.Chest) bones.Chest.rotation.set(0.06, -0.34 * lift, 0.10 * lift);
    // Head spots target straight ahead (+Z) throughout the kick
    if (bones.Neck) bones.Neck.rotation.set(-0.04, -0.22 * lift, 0.08 * lift);
    if (bones.Head) bones.Head.rotation.set(0.04, -0.44 * lift, 0.14 * lift);

    // Standing left leg pivots cleanly outward under load
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.set(-0.22 + 0.14 * lift, -0.55 * lift, 0.10 + 0.12 * lift);
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.30 - 0.18 * lift;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.08;

    // Right kicking leg: chambers knee high & sideways -> whips shin horizontally at chest/head height!
    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(
        0.18 - lift * 1.88,
        -0.12 - lift * 0.22,
        -0.10 - lift * 0.68
      );
    }
    if (bones.RightLowerLeg) {
      const chamberKnee = 0.28 + lift * 1.50;
      bones.RightLowerLeg.rotation.x = Math.max(0.06, chamberKnee - snap * 1.60);
    }
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.32 + lift * 0.42 + snap * 0.56;

    // Martial-arts arm counterbalance: right arm whips down/back for torque, left hand guards chin!
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.92, -0.22, 0.18 + lift * 0.12);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.42;
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-0.78 + lift * 1.18 + snap * 0.25, 0.20 - lift * 0.25, -0.14 - lift * 0.36);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.48 + lift * 0.85;

    setHandCurl(bones, 'Left', 0.96, 0.90);
    setHandCurl(bones, 'Right', 0.96, 0.90);
    return true;
  }

  if (clip === 'Melee_Uppercut_Finisher') {
    const u = (timeSec * (1 / 1.18)) % 1;
    // Deep coil dip -> explosive rising rear uppercut driving FORWARD & UPWARD under opponent's chin!
    const coil = strikeEnvelope(smoothWindow(u, 0.02, 0.44), 0.55, 0.08);
    const rise = strikeEnvelope(smoothWindow(u, 0.28, 0.92), 0.26, 0.16);

    const hipYaw = -0.44 - coil * 0.24 + rise * 0.72;
    const chestYaw = 0.14 - coil * 0.16 + rise * 0.44;

    if (bones.Hips) {
      bones.Hips.position.set(
        -coil * 0.04 + rise * 0.02,
        baseHipY - 0.08 - coil * 0.14 + rise * 0.09,
        rise * 0.10
      );
      bones.Hips.rotation.set(0.08 + coil * 0.12 - rise * 0.10, hipYaw, coil * 0.14 - rise * 0.08);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08 + coil * 0.10 - rise * 0.10, chestYaw * 0.35, coil * 0.08 - rise * 0.05);
    if (bones.Spine1) bones.Spine1.rotation.set(0.06 - rise * 0.08, chestYaw * 0.35, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.06 - rise * 0.10, chestYaw * 0.52, 0);
    if (bones.Neck) bones.Neck.rotation.set(-0.06 + rise * 0.06, -(hipYaw + chestYaw) * 0.35, 0);
    if (bones.Head) bones.Head.rotation.set(0.04 + rise * 0.06, -(hipYaw + chestYaw) * 0.52, -0.03);

    // Lead left hand stays high guarding temple/jaw
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.14, 0.10);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.96 - rise * 0.08, -0.18, 0.16);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-1.44, -0.22, 0);

    // Rear right arm scoops low by hip, then explodes FORWARD & UPWARD right under opponent's chin!
    if (bones.RightShoulder) {
      bones.RightShoulder.rotation.set(0, 0.10 + rise * 0.24, -0.06 + coil * 0.10 - rise * 0.14);
    }
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(
        -0.78 + coil * 0.88 - rise * 0.64,
        0.24 - coil * 0.16 - rise * 1.08,
        -0.12 - coil * 0.14 + rise * 0.04
      );
    }
    if (bones.RightLowerArm) {
      // Strong 75°-85° rising scoop driving dead-center forward + upward (+Z, +Y) with palm supinated!
      bones.RightLowerArm.rotation.set(-1.54 + coil * 0.42 + rise * 0.42, 0.22 - rise * 0.78, 0);
    }

    // Explosive leg drive from coiled crouch into tall launch
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.set(-0.38 - coil * 0.34 + rise * 0.22, 0.12, 0.12);
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = Math.max(0.14, 0.48 + coil * 0.56 - rise * 0.34);
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.10;

    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(0.20 - coil * 0.28 + rise * 0.12, -0.14 - rise * 0.36, -0.12);
    }
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = Math.max(0.12, 0.34 + coil * 0.54 - rise * 0.24);
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.48 - rise * 0.22;

    setHandCurl(bones, 'Left', 0.98, 0.94);
    setHandCurl(bones, 'Right', 0.98, 0.94);
    return true;
  }

  if (clip === 'Melee_Spinning_Back_Kick') {
    const u = (timeSec * (1 / 1.28)) % 1;
    // Smooth 360-degree clockwise spin (0 -> -2π) with high solar-plexus backward heel thrust toward +Z!
    const spinEase = u < 0.08 ? 0 : u > 0.92 ? 1 : 0.5 - 0.5 * Math.cos(((u - 0.08) / 0.84) * Math.PI);
    const spinYaw = -spinEase * Math.PI * 2;
    const kickEnv = strikeEnvelope(smoothWindow(u, 0.24, 0.78), 0.38, 0.16);
    const thrust = strikeEnvelope(smoothWindow(u, 0.34, 0.68), 0.35, 0.14);

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.04, 0.04 * thrust);
      // Hips uses XYZ Euler: at spinYaw ≈ -π, NEGATIVE Hips.x pitches torso toward -Z and lifts back-kick HIGH (+Y, +Z)!
      bones.Hips.rotation.set(0.08 - kickEnv * 0.62, -0.34 + spinYaw, kickEnv * 0.16);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.08 + kickEnv * 0.22, 0.10, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.06 + kickEnv * 0.16, 0.14 - kickEnv * 0.35, 0);
    // Head spots target back over right shoulder during thrust!
    if (bones.Neck) bones.Neck.rotation.set(-0.08 - kickEnv * 0.18, -kickEnv * 0.42, 0);
    if (bones.Head) bones.Head.rotation.set(-0.04 - kickEnv * 0.18, 0.14 - kickEnv * 0.62, 0);

    // Standing left leg counter-pitches cleanly under the tilted pelvis
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.24 - kickEnv * 0.28, 0.06, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.30 - kickEnv * 0.16;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.06;

    // Right leg chambers tight then drives straight backward & UP into solar-plexus/chest height!
    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(
        0.18 + kickEnv * 0.56 + thrust * 0.74,
        -0.08,
        -0.10 - kickEnv * 0.14
      );
    }
    if (bones.RightLowerLeg) {
      const chamber = 0.30 + kickEnv * 1.44;
      bones.RightLowerLeg.rotation.x = Math.max(0.06, chamber - thrust * 1.56);
    }
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.40 - thrust * 0.24;

    // Tight tucked combat arms for fast rotational inertia
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.88, -0.26, 0.16 + kickEnv * 0.16);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.48;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.80, 0.24, -0.16 - kickEnv * 0.22);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.52;

    setHandCurl(bones, 'Left', 0.96, 0.92);
    setHandCurl(bones, 'Right', 0.96, 0.92);
    return true;
  }

  if (clip === 'Combat_Block_Guard') {
    const u = (timeSec * (1 / 1.8)) % 1;
    // Periodic heavy-hit impact absorption recoil (twice per loop)
    const hit1 = strikeEnvelope(smoothWindow(u, 0.22, 0.48), 0.22, 0.10);
    const hit2 = strikeEnvelope(smoothWindow(u, 0.64, 0.90), 0.22, 0.10);
    const impact = Math.max(hit1, hit2);
    const breath = Math.sin(u * Math.PI * 2) * 0.015;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.12 - impact * 0.05, -0.04 - impact * 0.05);
      bones.Hips.rotation.set(0.14 + impact * 0.06, -0.34, 0);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.14 + impact * 0.06, 0.10, 0);
    if (bones.Spine1) bones.Spine1.rotation.set(0.10, 0.08, 0);
    if (bones.Chest) bones.Chest.rotation.set(0.14 + breath + impact * 0.08, 0.14, 0);
    // Chin tucked deep behind raised shoulders & tight vertical forearms!
    if (bones.Neck) bones.Neck.rotation.set(0.06, 0.06, 0);
    if (bones.Head) bones.Head.rotation.set(0.12 + impact * 0.06, 0.08, -0.03);

    // High hunched shoulders + tight shell guard framing temples (cleanly IN FRONT of face!)
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.18, 0.16 + impact * 0.05);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.18, -0.16 - impact * 0.05);

    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-1.14 - impact * 0.08, -0.28, 0.08);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-1.66 - impact * 0.08, 0.28, 0);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.10 - impact * 0.08, 0.28, -0.08);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-1.68 - impact * 0.08, -0.28, 0);

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.44 - impact * 0.08, 0.10, 0.13);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.58 + impact * 0.14;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.14;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.20 - impact * 0.04, -0.10, -0.13);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.34 + impact * 0.14;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.54;
    setHandCurl(bones, 'Left', 0.98, 0.94);
    setHandCurl(bones, 'Right', 0.98, 0.94);
    return true;
  }

  if (clip === 'Combat_Dodge_Step') {
    const u = (timeSec * (1 / 1.05)) % 1;
    const tau = u * Math.PI * 2;
    // Authentic boxing slip + U-curve bob-and-weave duck under a swinging hook!
    const sway = Math.sin(tau);                        // left (+1) -> right (-1)
    const weaveDip = Math.pow(0.5 - 0.5 * Math.cos(tau * 2), 0.85); // deep U-dip at mid-transition

    if (bones.Hips) {
      bones.Hips.position.set(sway * 0.17, baseHipY - 0.12 - weaveDip * 0.20, 0.02);
      bones.Hips.rotation.set(0.14 + weaveDip * 0.16, -0.34 - sway * 0.24, sway * 0.14);
    }
    if (bones.Spine) bones.Spine.rotation.set(0.12 + weaveDip * 0.16, sway * 0.14, -sway * 0.16);
    if (bones.Spine1) bones.Spine1.rotation.set(0.08 + weaveDip * 0.12, sway * 0.10, -sway * 0.10);
    if (bones.Chest) bones.Chest.rotation.set(0.10 + weaveDip * 0.10, 0.16 + sway * 0.12, -sway * 0.08);
    // Eyes stay locked dead-straight forward on opponent throughout the duck!
    if (bones.Neck) bones.Neck.rotation.set(-0.14 - weaveDip * 0.22, 0.06, 0);
    if (bones.Head) bones.Head.rotation.set(-0.10 - weaveDip * 0.22, 0.12 + sway * 0.06, sway * 0.08);

    // Deep spring-loaded legs absorbing the bob-and-weave
    if (bones.LeftUpperLeg) {
      bones.LeftUpperLeg.rotation.set(-0.46 - weaveDip * 0.44, 0.12, 0.14 + Math.max(0, sway) * 0.14);
    }
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.64 + weaveDip * 0.72;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.18 - weaveDip * 0.24;

    if (bones.RightUpperLeg) {
      bones.RightUpperLeg.rotation.set(-0.24 - weaveDip * 0.48, -0.12, -0.14 - Math.max(0, -sway) * 0.14);
    }
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.56 + weaveDip * 0.76;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.32 - weaveDip * 0.22;

    // Hands glued tightly to jaw/cheekbones during slip & weave
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.16, 0.12);
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.16, -0.12);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.98 - weaveDip * 0.12, -0.26, 0.12);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.56;
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-0.94 - weaveDip * 0.12, 0.26, -0.12);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.x = -1.60;

    setHandCurl(bones, 'Left', 0.96, 0.92);
    setHandCurl(bones, 'Right', 0.96, 0.92);
    return true;
  }

  if (clip === 'Combat_Taunt_Challenge') {
    const u = (timeSec * (1 / 2.1)) % 1;
    const tau = u * Math.PI * 2;
    const sway = Math.sin(tau);
    const beckonWave = tau * 3.0; // 3 crisp "bring it on" waves per loop

    // Cocky bladed stance with weight leaning slightly back on rear hip
    if (bones.Hips) {
      bones.Hips.position.set(-0.03 + sway * 0.015, baseHipY - 0.04, -0.02);
      bones.Hips.rotation.set(-0.04, -0.42 + sway * 0.04, -0.06);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.04, 0.10, 0.05);
    if (bones.Chest) bones.Chest.rotation.set(-0.04 + Math.sin(tau * 2) * 0.015, 0.14, 0.04);
    if (bones.Neck) bones.Neck.rotation.set(-0.04, 0.10, 0);
    // Confident raised chin & cocky head tilt
    if (bones.Head) bones.Head.rotation.set(-0.10, 0.20, -0.09 + sway * 0.04);

    // Relaxed wide stance
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.24, 0.14, 0.10);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.24;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.14, -0.12, -0.12);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.22;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.34;

    // Left arm poised low/relaxed near waist
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(0.10, -0.08, 0.24);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -0.68;

    // Right arm extended confidently forward beckoning the opponent ("come get some")
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.14, -0.04);
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-1.14 + Math.sin(beckonWave) * 0.05, 0.22, -0.12);
    }
    if (bones.RightLowerArm) {
      bones.RightLowerArm.rotation.set(-0.62 - Math.max(0, Math.sin(beckonWave)) * 0.24, -0.82, 0);
    }
    if (bones.RightHand) {
      bones.RightHand.rotation.set(0.18 + Math.max(0, Math.sin(beckonWave)) * 0.36, 0, 0);
    }

    setHandCurl(bones, 'Left', 0.42);
    setStylizedHand(bones, 'Right', 'beckon', beckonWave);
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

  // =========================================================================
  // POSES ESTILO JOJO'S BIZARRE ADVENTURE & FASHION / JOGO DE LUTA
  // =========================================================================
  if (clip === 'Pose_JoJo_Menacing') {
    const u = (timeSec * (1 / 3.2)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);
    const pulse = Math.sin(tau * 2) * 0.012;

    // Iconic Jotaro / Dio dramatic lean-back contrapposto with commanding point!
    if (bones.Hips) {
      bones.Hips.position.set(0.03 + breath * 0.008, baseHipY - 0.04, 0.04);
      bones.Hips.rotation.set(-0.10, -0.38 + breath * 0.025, -0.11);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.15 + breath * 0.016, 0.08, 0.08);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.13 + breath * 0.014, 0.08, 0.06);
    if (bones.Chest) bones.Chest.rotation.set(-0.10 + breath * 0.018, 0.14, 0.05);
    if (bones.UpperChest) bones.UpperChest.rotation.set(-0.04, 0.06, 0);
    // Menacing downward glare counter-pitching the deep back arch!
    if (bones.Neck) bones.Neck.rotation.set(0.22, 0.08, -0.04);
    if (bones.Head) bones.Head.rotation.set(0.24 - breath * 0.018, 0.24, -0.10);

    // Wide dramatic stance: front left leg braced, back right leg long & planted
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.34, 0.16, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.32;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.04;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.24, -0.18, -0.16);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.12;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.32;

    // Right arm shoots dramatically forward at eye-level in Jotaro's iconic commanding point!
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.16, -0.06);
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-1.32 + pulse, 0.22, -0.08);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-0.08, 0.18, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(0.06, -0.12, 0);

    // Left arm crooked stylishly near collar / hat-brim attitude (well clear of face)
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.06, 0.08);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.92 + breath * 0.02, -0.06, 0.62);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-1.62, -0.36, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(-0.16, 0.18, 0);

    setStylizedHand(bones, 'Right', 'jojo_point');
    setStylizedHand(bones, 'Left', 'jojo_spread');
    return true;
  }

  if (clip === 'Pose_JoJo_Hand_Face') {
    const u = (timeSec * (1 / 3.4)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);

    // Iconic Jonathan Joestar / Caesar Zeppeli theatrical eye-framing pose!
    if (bones.Hips) {
      bones.Hips.position.set(-0.055 + breath * 0.008, baseHipY - 0.03, 0.02);
      bones.Hips.rotation.set(-0.06, 0.34, 0.16);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.10 + breath * 0.015, -0.12, -0.14);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.09 + breath * 0.014, -0.10, -0.10);
    if (bones.Chest) bones.Chest.rotation.set(-0.08 + breath * 0.016, -0.14, -0.08);
    if (bones.Neck) bones.Neck.rotation.set(0.10, -0.04, 0.08);
    if (bones.Head) bones.Head.rotation.set(0.10 - breath * 0.015, -0.16, 0.14);

    // Expressive contrapposto legs: right supporting straight, left stylishly popped forward
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.08, -0.12, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.08;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.14;
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.34, 0.18, 0.06);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.42;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.26;

    // Right hand raised dramatically framing the right eye/temple with spread fingers (zero head clip!)
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.14, -0.10);
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(-1.42 + breath * 0.02, 0.24, -0.46);
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-1.54, -0.68, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(-0.12, -0.20, 0.18);

    // Left arm swept dramatically outward & gracefully flared
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.06, 0.06);
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(0.22 - breath * 0.02, 0.14, 0.64);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-0.52, -0.35, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(0.24, 0, -0.28);

    setStylizedHand(bones, 'Right', 'jojo_spread');
    setStylizedHand(bones, 'Left', 'jojo_spread');
    return true;
  }

  if (clip === 'Pose_JoJo_Back_Arch') {
    const u = (timeSec * (1 / 3.4)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);

    // Giorno Giovanna / Killer Queen dramatic side-twist back-arch & over-shoulder glare!
    if (bones.Hips) {
      bones.Hips.position.set(0.04, baseHipY - 0.04, 0.04);
      bones.Hips.rotation.set(-0.10, 0.56 + breath * 0.02, -0.13);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.16 + breath * 0.015, -0.14, 0.08);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.14 + breath * 0.014, -0.16, 0.06);
    if (bones.Chest) bones.Chest.rotation.set(-0.12 + breath * 0.016, -0.20, 0.04);
    // Sharp charismatic over-the-shoulder look toward camera!
    if (bones.Neck) bones.Neck.rotation.set(0.18, -0.24, 0.04);
    if (bones.Head) bones.Head.rotation.set(0.20 - breath * 0.015, -0.34, 0.12);

    // Stylized wide asymmetrical JoJo stance
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.30, 0.16, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.28;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.04;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.22, -0.22, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.18;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.34;

    // Left hand poised stylishly at lapel / collarbone (Giorno signature!)
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.14, 0.08);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-0.78 + breath * 0.02, -0.28, 0.50);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-1.62, 0.42, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(0.14, 0.16, 0);

    // Right arm swept back & angled with poised editorial wrist
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.08, -0.06);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(0.34 - breath * 0.02, -0.16, -0.52);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-0.76, 0.30, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(0.22, 0, 0.24);

    setStylizedHand(bones, 'Left', 'jojo_spread');
    setStylizedHand(bones, 'Right', 'graceful');
    return true;
  }

  if (clip === 'Pose_Fashion_Runway_Hip') {
    const u = (timeSec * (1 / 3.2)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);

    // High-fashion Milan/Paris catwalk end-pose: popped right hip, hand on waist, pointed front toe!
    if (bones.Hips) {
      bones.Hips.position.set(-0.055 + breath * 0.006, baseHipY - 0.02, 0.01);
      // Rz < 0 raises Right hip & drops Left hip!
      bones.Hips.rotation.set(0.04, 0.24 + breath * 0.02, -0.17);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.06 + breath * 0.012, -0.08, 0.12);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.04 + breath * 0.012, -0.08, 0.08);
    if (bones.Chest) bones.Chest.rotation.set(-0.04 + breath * 0.015, -0.12, 0.05);
    if (bones.Neck) bones.Neck.rotation.set(0.02, 0.04, -0.03);
    if (bones.Head) bones.Head.rotation.set(-0.03, -0.08 + breath * 0.03, -0.07);

    // Right leg straight supporting; Left leg extended gracefully forward & slightly crossed with pointed toe
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.04, -0.08, -0.10);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.06;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.08;

    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.30, 0.14, -0.06);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.24;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = 0.34;

    // Right hand confidently planted right onto the popped right hip crest!
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.04, -0.08);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(0.32, 0.82, -0.68);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-1.38, -0.24, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(0.28, 0, -0.18);

    // Left arm draped gracefully slightly behind left hip
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(0.14 + breath * 0.02, 0.06, 0.16);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-0.32, -0.14, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(0.12, 0, -0.16);

    setStylizedHand(bones, 'Right', 'graceful');
    setStylizedHand(bones, 'Left', 'graceful');
    return true;
  }

  if (clip === 'Pose_Fashion_Vogue_Frame') {
    const u = (timeSec * (1 / 3.2)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);

    // High-fashion Vogue geometric arm-frame portrait pose!
    if (bones.Hips) {
      bones.Hips.position.set(0.035, baseHipY - 0.025, 0);
      bones.Hips.rotation.set(-0.04, -0.28 + breath * 0.02, 0.11);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.06 + breath * 0.012, 0.08, -0.08);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.05 + breath * 0.012, 0.08, -0.06);
    if (bones.Chest) bones.Chest.rotation.set(-0.04 + breath * 0.015, 0.12, -0.04);
    if (bones.Neck) bones.Neck.rotation.set(0.04, 0.04, 0.04);
    if (bones.Head) bones.Head.rotation.set(-0.02, 0.16 + breath * 0.025, 0.08);

    // Editorial stance with right knee subtly popped forward
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(0.04, 0.08, 0.08);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.06;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(-0.28, -0.12, 0.04);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.34;
    if (bones.RightFoot) bones.RightFoot.rotation.x = 0.24;

    // Left arm forms dramatic upper editorial halo frame above/beside head (clean clearance!)
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.08, 0.14);
    if (bones.LeftUpperArm) bones.LeftUpperArm.rotation.set(-2.32 + breath * 0.02, -0.08, 0.62);
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.set(-1.26, 0.28, 0);
    if (bones.LeftHand) bones.LeftHand.rotation.set(0.18, 0, -0.14);

    // Right arm forms crisp lower horizontal Vogue frame in front of collarbone
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.14, -0.06);
    if (bones.RightUpperArm) bones.RightUpperArm.rotation.set(-1.12 - breath * 0.02, 0.32, -0.48);
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-1.38, -0.58, 0);
    if (bones.RightHand) bones.RightHand.rotation.set(-0.08, 0.12, 0.12);

    setStylizedHand(bones, 'Left', 'graceful');
    setStylizedHand(bones, 'Right', 'graceful');
    return true;
  }

  if (clip === 'Pose_Fighting_Victory') {
    const u = (timeSec * (1 / 3.0)) % 1;
    const tau = u * Math.PI * 2;
    const breath = Math.sin(tau);
    // Smooth dramatic surge into triumphant held victory fist pump!
    const surge =
      u < 0.22
        ? 0.5 - 0.5 * Math.cos((u / 0.22) * Math.PI)
        : u > 0.88
          ? 0.5 + 0.5 * Math.cos(((u - 0.88) / 0.12) * Math.PI)
          : 1;
    const poseMix = 0.25 + 0.75 * surge;

    if (bones.Hips) {
      bones.Hips.position.set(0, baseHipY - 0.045 + poseMix * 0.02, 0);
      bones.Hips.rotation.set(-0.06 * poseMix, -0.30 * poseMix, -0.06 * poseMix);
    }
    if (bones.Spine) bones.Spine.rotation.set(-0.08 * poseMix + breath * 0.014, 0.08 * poseMix, 0.04 * poseMix);
    if (bones.Spine1) bones.Spine1.rotation.set(-0.06 * poseMix, 0.08 * poseMix, 0);
    if (bones.Chest) bones.Chest.rotation.set(-0.08 * poseMix + breath * 0.018, 0.12 * poseMix, 0);
    if (bones.Neck) bones.Neck.rotation.set(0.06 * poseMix, 0.08 * poseMix, 0);
    if (bones.Head) bones.Head.rotation.set(-0.06 * poseMix, 0.24 * poseMix, -0.04 * poseMix);

    // Heroic wide planted stance
    if (bones.LeftUpperLeg) bones.LeftUpperLeg.rotation.set(-0.24, 0.14, 0.14);
    if (bones.LeftLowerLeg) bones.LeftLowerLeg.rotation.x = 0.26;
    if (bones.LeftFoot) bones.LeftFoot.rotation.x = -0.02;
    if (bones.RightUpperLeg) bones.RightUpperLeg.rotation.set(0.18, -0.14, -0.14);
    if (bones.RightLowerLeg) bones.RightLowerLeg.rotation.x = 0.18;
    if (bones.RightFoot) bones.RightFoot.rotation.x = -0.34;

    // Right arm rockets up in a triumphant fighting-game victory fist!
    if (bones.RightShoulder) bones.RightShoulder.rotation.set(0, 0.10 * poseMix, -0.18 * poseMix);
    if (bones.RightUpperArm) {
      bones.RightUpperArm.rotation.set(
        -0.70 - 1.76 * poseMix + breath * 0.03,
        -0.14 * poseMix,
        -0.16 - 0.28 * poseMix
      );
    }
    if (bones.RightLowerArm) bones.RightLowerArm.rotation.set(-1.35 + 0.82 * poseMix, 0.22, 0);

    // Left arm pulls fiercely down & back at waist with clenched fist
    if (bones.LeftShoulder) bones.LeftShoulder.rotation.set(0, -0.10, 0.06);
    if (bones.LeftUpperArm) {
      bones.LeftUpperArm.rotation.set(-0.40 + 0.68 * poseMix, -0.10, 0.18 + 0.20 * poseMix);
    }
    if (bones.LeftLowerArm) bones.LeftLowerArm.rotation.x = -1.25 + 0.30 * poseMix;

    setHandCurl(bones, 'Right', 0.98, 0.94);
    setHandCurl(bones, 'Left', 0.98, 0.94);
    return true;
  }

  return false;
}
