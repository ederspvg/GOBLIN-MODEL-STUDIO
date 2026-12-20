import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { AnimationClipName } from '../types/character';
import type { BuiltCharacterRig } from './ParametricHuman';
import { applyProceduralAnimationPose } from './RigAndAnimations';
import { getAnimationMeta } from './GameActionAnimations';
import { applyBvhClipToRig, type ParsedBvhClip } from './MakeHumanBvhRetargeter';

/**
 * Samples selected gameplay animations + optional loaded MakeHuman/custom BVH clip into
 * authentic Three.js AnimationClip KeyframeTracks ready for Godot 4.8 AnimationPlayer (.glb)!
 */
export function bakeAnimationsToThreeClips(
  rig: BuiltCharacterRig,
  baseHipY: number,
  clipIds: AnimationClipName[],
  activeBvhClip?: ParsedBvhClip | null,
  fps = 24
): THREE.AnimationClip[] {
  const uniqueBones = Array.from(new Set(Object.values(rig.bonesMap)));
  const savedQuats = uniqueBones.map((b) => b.quaternion.clone());
  const savedHipPos = rig.bonesMap.Hips ? rig.bonesMap.Hips.position.clone() : new THREE.Vector3();

  const bakedClips: THREE.AnimationClip[] = [];
  const isMh = rig.isMakeHumanRig ?? true;

  const sampleClip = (
    clipName: string,
    durationSec: number,
    evaluator: (t: number) => void
  ): THREE.AnimationClip => {
    const safeDur = Math.max(0.25, durationSec);
    const numSamples = Math.max(4, Math.min(72, Math.round(safeDur * fps) + 1));
    const times: number[] = [];
    const quatBuffers = new Map<string, number[]>();
    const hipPosBuf: number[] = [];

    for (const b of uniqueBones) {
      quatBuffers.set(b.name, []);
    }

    for (let s = 0; s < numSamples; s++) {
      const t = (s / (numSamples - 1)) * safeDur;
      times.push(t);
      evaluator(t);
      for (const b of uniqueBones) {
        const arr = quatBuffers.get(b.name)!;
        arr.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      }
      if (rig.bonesMap.Hips) {
        hipPosBuf.push(
          rig.bonesMap.Hips.position.x,
          rig.bonesMap.Hips.position.y,
          rig.bonesMap.Hips.position.z
        );
      }
    }

    const tracks: THREE.KeyframeTrack[] = [];
    if (rig.bonesMap.Hips && hipPosBuf.length === times.length * 3) {
      tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, hipPosBuf));
    }

    for (const b of uniqueBones) {
      const vals = quatBuffers.get(b.name)!;
      // Skip completely identity bones to keep GLB compact and clean for Godot 4.8
      let hasMotion = false;
      for (let i = 0; i < vals.length; i += 4) {
        if (Math.abs(vals[i]) > 0.001 || Math.abs(vals[i + 1]) > 0.001 || Math.abs(vals[i + 2]) > 0.001) {
          hasMotion = true;
          break;
        }
      }
      if (hasMotion) {
        tracks.push(new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, vals));
      }
    }

    const clip = new THREE.AnimationClip(clipName, safeDur, tracks);
    clip.optimize();
    return clip;
  };

  for (const clipId of clipIds) {
    if (clipId === 'T_Pose') continue;
    const meta = getAnimationMeta(clipId);
    bakedClips.push(
      sampleClip(clipId, meta.durationSec, (t) => {
        applyProceduralAnimationPose(rig.bonesMap, clipId, t, baseHipY, isMh);
      })
    );
  }

  if (activeBvhClip) {
    const bvhDur = activeBvhClip.isStaticPose
      ? 1.5
      : Math.min(8.0, Math.max(0.5, activeBvhClip.frameCount * activeBvhClip.frameTime));
    const safeName = activeBvhClip.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'MakeHuman_BVH';
    bakedClips.push(
      sampleClip(`MH_${safeName}`, bvhDur, (t) => {
        applyBvhClipToRig(rig.bonesMap, activeBvhClip, t, baseHipY, true);
      })
    );
  }

  // Restore exact live bone transforms so viewport never flickers
  uniqueBones.forEach((b, idx) => b.quaternion.copy(savedQuats[idx]));
  if (rig.bonesMap.Hips) rig.bonesMap.Hips.position.copy(savedHipPos);

  return bakedClips;
}

export function exportObjectToGlbBytes(
  object: THREE.Object3D,
  animations: THREE.AnimationClip[] = []
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(new Uint8Array(result));
        } else {
          const jsonStr = JSON.stringify(result);
          resolve(new TextEncoder().encode(jsonStr));
        }
      },
      (err) => reject(err),
      { binary: true, animations }
    );
  });
}

export async function exportObjectToGlbBase64(
  object: THREE.Object3D,
  animations: THREE.AnimationClip[] = []
): Promise<string> {
  const bytes = await exportObjectToGlbBytes(object, animations);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function triggerGlbBytesDownload(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerGlbDownload(base64: string, filename: string): void {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  triggerGlbBytesDownload(bytes, filename);
}
