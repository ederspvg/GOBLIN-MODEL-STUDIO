import * as THREE from 'three';
import type { FacialExpressionClipName, FacialExpressionWeights } from '../types/character';

/**
 * Default stern / tense neutral resting facial weights for exported Godot 4.8 GLB models:
 * ensures the character never looks overly soft or smiling at rest when no facial clip is playing.
 */
export const STERN_NEUTRAL_EXPRESSION: Required<FacialExpressionWeights> = {
  blink: 0,
  jaw_open: 0,
  smile: 0,
  frown_anger: 0.28,
  brow_tension: 0.35,
  surprise: 0,
  sneer: 0,
};

export interface FacialExpressionClipMeta {
  id: FacialExpressionClipName;
  label: string;
  shortLabel: string;
  durationSec: number;
  loop: boolean;
  description: string;
}

export const FACIAL_EXPRESSION_CLIPS: FacialExpressionClipMeta[] = [
  {
    id: 'Blink',
    label: 'Piscar (Blink)',
    shortLabel: 'Blink',
    durationSec: 0.36,
    loop: false,
    description: 'Piscar pontual rápido preservando a expressão séria de repouso.',
  },
  {
    id: 'Frown_Anger',
    label: 'Raiva / Testa Franzida',
    shortLabel: 'Frown_Anger',
    durationSec: 1.6,
    loop: true,
    description: 'Testa franzida intensa, sobrancelhas baixas e tensão de raiva noir.',
  },
  {
    id: 'Brow_Tension',
    label: 'Sobrancelhas Tensionadas',
    shortLabel: 'Brow_Tension',
    durationSec: 1.8,
    loop: true,
    description: 'Foco investigativo com sobrancelhas cerradas sem abrir a boca.',
  },
  {
    id: 'Smile_Ironic',
    label: 'Sorriso Irônico (Sneer)',
    shortLabel: 'Smile_Ironic',
    durationSec: 1.8,
    loop: true,
    description: 'Meio sorriso cínico / irônico com sobrancelha tensionada.',
  },
  {
    id: 'Surprise',
    label: 'Surpresa (Sobrancelhas Erguidas)',
    shortLabel: 'Surprise',
    durationSec: 1.4,
    loop: true,
    description: 'Sobrancelhas erguidas e leve abertura de boca.',
  },
];

export function getFacialExpressionClipMeta(id: FacialExpressionClipName): FacialExpressionClipMeta {
  return FACIAL_EXPRESSION_CLIPS.find((c) => c.id === id) || FACIAL_EXPRESSION_CLIPS[0];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Evaluates a named facial expression clip at time `timeSec` (starting & ending on STERN_NEUTRAL_EXPRESSION).
 * Used identically for both live Studio 3D viewport previews and Godot 4.8 `.glb` animation baking.
 */
export function evaluateFacialExpressionClip(
  clipId: FacialExpressionClipName,
  timeSec: number,
  restBase: Required<FacialExpressionWeights> = STERN_NEUTRAL_EXPRESSION
): Required<FacialExpressionWeights> {
  const meta = getFacialExpressionClipMeta(clipId);
  const dur = Math.max(0.1, meta.durationSec);
  const localT = meta.loop ? ((timeSec % dur) + dur) % dur : clamp01(timeSec / dur) * dur;
  const u = localT / dur; // 0..1

  const out: Required<FacialExpressionWeights> = { ...restBase };

  if (clipId === 'Blink') {
    // Fast asymmetric blink: close 0..0.32, brief hold 0.32..0.44, smooth open 0.44..1.0
    let blinkW = 0;
    if (u < 0.32) {
      const k = u / 0.32;
      blinkW = k * k * (3 - 2 * k);
    } else if (u < 0.44) {
      blinkW = 1.0;
    } else {
      const k = 1 - (u - 0.44) / 0.56;
      blinkW = k * k * (3 - 2 * k);
    }
    out.blink = clamp01(blinkW);
    return out;
  }

  // Smooth periodic envelope: 0 at u=0, 1 at u=0.5, 0 at u=1 (seamless loop!)
  const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);

  if (clipId === 'Frown_Anger') {
    out.frown_anger = clamp01(restBase.frown_anger + (0.95 - restBase.frown_anger) * wave);
    out.brow_tension = clamp01(restBase.brow_tension + (0.92 - restBase.brow_tension) * wave);
    out.sneer = clamp01(0.18 * wave);
    return out;
  }

  if (clipId === 'Brow_Tension') {
    out.brow_tension = clamp01(restBase.brow_tension + (1.0 - restBase.brow_tension) * wave);
    out.frown_anger = clamp01(restBase.frown_anger + 0.22 * wave);
    return out;
  }

  if (clipId === 'Smile_Ironic') {
    out.sneer = clamp01(0.88 * wave);
    out.smile = clamp01(0.28 * wave);
    out.brow_tension = clamp01(restBase.brow_tension + 0.24 * wave);
    out.frown_anger = clamp01(restBase.frown_anger * (1 - 0.5 * wave));
    return out;
  }

  if (clipId === 'Surprise') {
    out.surprise = clamp01(0.95 * wave);
    out.jaw_open = clamp01(0.22 * wave);
    // Relax stern brow furrow cleanly so eyebrows lift clearly above neutral
    out.frown_anger = clamp01(restBase.frown_anger * (1 - wave));
    out.brow_tension = clamp01(restBase.brow_tension * (1 - wave));
    return out;
  }

  return out;
}

/**
 * Applies the default stern neutral rest weights to an exported mesh's morphTargetInfluences
 * so glTF `mesh.weights` puts the character in a serious/tense resting face in Godot 4.8.
 */
export function applySternRestMorphWeights(
  mesh: THREE.SkinnedMesh,
  restBase: Required<FacialExpressionWeights> = STERN_NEUTRAL_EXPRESSION
): void {
  const inf = mesh.morphTargetInfluences;
  const dict = mesh.morphTargetDictionary;
  if (!inf || !dict) return;

  inf.fill(0);
  for (const [key, val] of Object.entries(restBase)) {
    const idx = dict[key];
    if (idx !== undefined && idx >= 0 && idx < inf.length) {
      inf[idx] = clamp01(val);
    }
  }
}

/**
 * Bakes all 5 named facial expression clips (`Blink`, `Frown_Anger`, `Brow_Tension`,
 * `Smile_Ironic`, `Surprise`) as glTF-compliant `morphTargetInfluences` tracks driving
 * every facial morph mesh (body_sculpted, eyelashes, mhclo_eyebrows_*, mhclo_facial_hair_*).
 */
export function bakeFacialExpressionClipsToThree(
  morphMeshes: THREE.SkinnedMesh[],
  fps = 24,
  restBase: Required<FacialExpressionWeights> = STERN_NEUTRAL_EXPRESSION
): THREE.AnimationClip[] {
  const validMorphMeshes = morphMeshes.filter(
    (m) =>
      Boolean(m.name) &&
      Boolean(m.morphTargetInfluences && m.morphTargetInfluences.length > 0) &&
      Boolean(m.morphTargetDictionary)
  );
  if (validMorphMeshes.length === 0) return [];

  const clips: THREE.AnimationClip[] = [];

  for (const meta of FACIAL_EXPRESSION_CLIPS) {
    const dur = Math.max(0.2, meta.durationSec);
    const numSamples = Math.max(6, Math.min(48, Math.round(dur * fps) + 1));
    const times: number[] = [];
    const sampledWeights: Array<Required<FacialExpressionWeights>> = [];

    for (let s = 0; s < numSamples; s++) {
      const t = (s / (numSamples - 1)) * dur;
      times.push(t);
      sampledWeights.push(evaluateFacialExpressionClip(meta.id, t, restBase));
    }

    const tracks: THREE.KeyframeTrack[] = [];

    for (const mesh of validMorphMeshes) {
      const targetCount = mesh.morphTargetInfluences!.length;
      const dict = mesh.morphTargetDictionary!;
      const values = new Float32Array(numSamples * targetCount);

      // Map target index -> expression key name
      const idxToKey: Array<keyof FacialExpressionWeights | null> = new Array(targetCount).fill(null);
      for (const [k, idx] of Object.entries(dict)) {
        if (idx >= 0 && idx < targetCount) {
          idxToKey[idx] = k as keyof FacialExpressionWeights;
        }
      }

      for (let s = 0; s < numSamples; s++) {
        const expr = sampledWeights[s];
        const baseOff = s * targetCount;
        for (let ti = 0; ti < targetCount; ti++) {
          const key = idxToKey[ti];
          values[baseOff + ti] = key ? clamp01(expr[key] ?? 0) : 0;
        }
      }

      // Direct full-vector morphTargetInfluences track exports as a single glTF `weights` channel!
      const track = new THREE.NumberKeyframeTrack(`${mesh.name}.morphTargetInfluences`, times, values);
      tracks.push(track);
    }

    if (tracks.length > 0) {
      clips.push(new THREE.AnimationClip(meta.id, dur, tracks));
    }
  }

  return clips;
}
