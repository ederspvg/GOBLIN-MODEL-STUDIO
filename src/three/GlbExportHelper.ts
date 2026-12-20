import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { AnimationClipName } from '../types/character';
import type { BuiltCharacterRig } from './ParametricHuman';
import type { EquippedMakeHumanAsset } from './MhCloFitter';
import { applyProceduralAnimationPose, getCanonicalRigCalib } from './RigAndAnimations';
import { getAnimationMeta } from './GameActionAnimations';
import { applyBvhClipToRig, type ParsedBvhClip } from './MakeHumanBvhRetargeter';
import { decimateSkinnedGeometry } from './SkinnedMeshDecimator';
import {
  applySternRestMorphWeights,
  bakeFacialExpressionClipsToThree,
  STERN_NEUTRAL_EXPRESSION,
} from './FacialExpressionClips';

export interface GodotGlbExportOptions {
  equippedMhAssets?: EquippedMakeHumanAsset[];
  /** When set (e.g. 15000), decimates exported meshes proportionally to stay <= target tris */
  decimateTargetTris?: number | null;
}

export interface GodotGlbExportStats {
  skinCount: number;
  meshCount: number;
  triangleCount: number;
  materialCount: number;
  animationCount: number;
  meshNames: string[];
}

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

/**
 * Checks whether an Object3D or Mesh should be excluded from Godot 4.8 GLB export
 * (outlines, distortion wireframes, test preview props, gizmos, or stray placeholder meshes).
 */
function isExcludedFromGodotExport(obj: THREE.Object3D, outlineSet: Set<THREE.Object3D>): boolean {
  if (outlineSet.has(obj)) return true;
  if (obj.userData?.isDistortionAlert) return true;
  if (obj.userData?.isAnimationPreviewProp) return true;

  const lower = (obj.name || '').toLowerCase();
  if (
    lower.includes('_outline') ||
    lower.includes('outline_') ||
    lower.endsWith('outline') ||
    lower.includes('distortion_alert') ||
    lower.includes('__animationpreviewprop') ||
    lower.includes('icosphere') ||
    lower.includes('scenelampgizmo') ||
    lower.includes('placeholder') ||
    lower.includes('brushring')
  ) {
    return true;
  }

  // Exclude hidden objects (unless it's a bone)
  if (!(obj instanceof THREE.Bone) && !obj.visible) {
    return true;
  }

  return false;
}

function isAncestorExcluded(
  obj: THREE.Object3D,
  stopAt: THREE.Object3D,
  outlineSet: Set<THREE.Object3D>
): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (isExcludedFromGodotExport(cur, outlineSet)) return true;
    cur = cur.parent;
  }
  return false;
}

function countGeometryTris(geo: THREE.BufferGeometry): number {
  if (geo.index) return Math.floor(geo.index.count / 3);
  const pos = geo.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

/**
 * Sanitizes a cloned BufferGeometry for Godot 4.8:
 * - Removes vertex color attribute (`color` / COLOR_0) so PBR baseColor hex is never double-darkened
 * - Replaces any non-finite positions with 0
 * - Normalizes 4-bone skinWeights to sum cleanly to 1.0 and clamps skinIndices to valid bone range
 */
function sanitizeGeometryForGodot(
  geo: THREE.BufferGeometry,
  boneCount: number,
  stripVertexColors: boolean
): void {
  if (stripVertexColors && geo.attributes.color) {
    geo.deleteAttribute('color');
  }

  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        pos.setXYZ(i, 0, 0, 0);
      }
    }
    pos.needsUpdate = true;
  }

  const sIdx = geo.attributes.skinIndex as THREE.BufferAttribute | undefined;
  const sW = geo.attributes.skinWeight as THREE.BufferAttribute | undefined;
  if (sIdx && sW && boneCount > 0) {
    const maxBone = boneCount - 1;
    const fallbackBone = boneCount > 1 ? 1 : 0; // Hips if present, else Root
    const cleanIdx = new Uint16Array(sIdx.count * 4);
    const cleanW = new Float32Array(sW.count * 4);

    for (let i = 0; i < sIdx.count; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        let bi = Math.round(sIdx.getComponent(i, k));
        let bw = sW.getComponent(i, k);
        if (!Number.isFinite(bi) || bi < 0 || bi > maxBone) bi = fallbackBone;
        if (!Number.isFinite(bw) || bw < 0) bw = 0;
        cleanIdx[i * 4 + k] = bi;
        cleanW[i * 4 + k] = bw;
        sum += bw;
      }
      if (sum > 1e-5) {
        const inv = 1 / sum;
        cleanW[i * 4 + 0] *= inv;
        cleanW[i * 4 + 1] *= inv;
        cleanW[i * 4 + 2] *= inv;
        cleanW[i * 4 + 3] *= inv;
      } else {
        cleanIdx[i * 4 + 0] = fallbackBone;
        cleanW[i * 4 + 0] = 1;
        cleanW[i * 4 + 1] = 0;
        cleanW[i * 4 + 2] = 0;
        cleanW[i * 4 + 3] = 0;
      }
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(cleanIdx, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(cleanW, 4));
  }

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

function normalizeHex(hex: string | undefined | null, fallback = '#C8C8C8'): string {
  if (!hex || typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback;
}

/**
 * Resolves the exact chosen hex color for a mesh so Godot 4.8 PBR materials match the .md technical sheet 1:1.
 */
function resolveExportHexForMesh(
  mesh: THREE.Mesh,
  rig: BuiltCharacterRig,
  styledMap: Map<THREE.Mesh, { baseHex: string; slotTag: string }>,
  mhAssetByNid: Map<number, EquippedMakeHumanAsset>
): string {
  const lower = (mesh.name || '').toLowerCase();
  const styled = styledMap.get(mesh);

  // 1. Body skin always uses the character's exact chosen skin_hex (not '#FFFFFF' used for vertex-color preview)
  if (lower === 'body_sculpted' || styled?.slotTag === 'body_sculpted') {
    return normalizeHex(rig.resolvedMorphology?.skin_hex, '#D8A988');
  }
  if (lower === 'eyelashes') return '#110E14';
  if (lower === 'teeth') return '#F3EFE6';

  // 2. Equipped MakeHuman .mhclo piece -> prefer live equippedMhAssets tintHex!
  const mhNid = typeof mesh.userData?.mhNid === 'number' ? mesh.userData.mhNid : null;
  if (mhNid !== null) {
    const eq = mhAssetByNid.get(mhNid);
    if (eq) {
      return normalizeHex(eq.tintHex || eq.parsed?.diffuseColorHex, styled?.baseHex || '#8C94A0');
    }
  }

  // 3. Live styledMeshes entry or ShaderMaterial uniform uBaseColor
  if (styled?.baseHex && styled.baseHex.toUpperCase() !== '#FFFFFF') {
    return normalizeHex(styled.baseHex);
  }
  const mat = mesh.material;
  if (mat instanceof THREE.ShaderMaterial && mat.uniforms?.uBaseColor?.value instanceof THREE.Color) {
    return `#${mat.uniforms.uBaseColor.value.getHexString().toUpperCase()}`;
  }
  if (
    mat &&
    'color' in mat &&
    (mat as THREE.MeshStandardMaterial).color instanceof THREE.Color
  ) {
    return `#${(mat as THREE.MeshStandardMaterial).color.getHexString().toUpperCase()}`;
  }

  return normalizeHex(styled?.baseHex, '#B8C0CC');
}

/**
 * Builds a clean Godot 4.8 MeshStandardMaterial for each exported mesh:
 * - Eyes keep their real eye-pack texture (system_eye_materials01/02/03) + alphaTest
 * - Body, clothes, hair, beard, boots get baked hex baseColor + roughness ~0.85 + NO diffuse texture
 * - Clothes/hair/beard/lashes use DoubleSide so thin open shells never back-face cull in Godot
 */
function buildGodotPbrMaterial(
  mesh: THREE.Mesh,
  rig: BuiltCharacterRig,
  styledMap: Map<THREE.Mesh, { baseHex: string; slotTag: string }>,
  mhAssetByNid: Map<number, EquippedMakeHumanAsset>
): THREE.MeshStandardMaterial {
  const lower = (mesh.name || '').toLowerCase();
  const origMat = mesh.material;

  // Eyes preserve their real eye texture packs (with heterochromia & calibrated iris disc)
  if (lower === 'eye_l' || lower === 'eye_r' || lower.includes('eyeball')) {
    let eyeTex: THREE.Texture | null = null;
    if (origMat instanceof THREE.MeshStandardMaterial && origMat.map) {
      eyeTex = origMat.map;
    } else if (origMat instanceof THREE.ShaderMaterial && origMat.uniforms?.uAlbedoTex?.value) {
      eyeTex = origMat.uniforms.uAlbedoTex.value as THREE.Texture;
    }
    return new THREE.MeshStandardMaterial({
      name: `mat_${mesh.name || 'eye'}`,
      color: new THREE.Color('#FFFFFF'),
      map: eyeTex,
      roughness: 0.18,
      metalness: 0.0,
      alphaTest: 0.05,
      side: THREE.FrontSide,
    });
  }

  const hex = resolveExportHexForMesh(mesh, rig, styledMap, mhAssetByNid);

  if (lower === 'teeth') {
    return new THREE.MeshStandardMaterial({
      name: 'mat_teeth',
      color: new THREE.Color(hex),
      roughness: 0.35,
      metalness: 0.0,
      side: THREE.FrontSide,
    });
  }

  if (lower === 'body_sculpted') {
    return new THREE.MeshStandardMaterial({
      name: 'mat_body_skin',
      color: new THREE.Color(hex),
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.FrontSide,
    });
  }

  // Clothes, footwear, hair, facial hair, eyelashes & accessories: baked hex color, roughness 0.85, no texture, double-sided
  return new THREE.MeshStandardMaterial({
    name: `mat_${mesh.name || 'part'}`,
    color: new THREE.Color(hex),
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
}

/**
 * Allocates per-mesh triangle budgets when decimation is enabled (target <= 15,000 visible tris).
 * Preserves eyes/eyelashes/teeth and face silhouette while proportionally reducing heavy body/garment meshes.
 */
function computePerMeshTriBudgets(
  entries: Array<{ name: string; origTris: number }>,
  targetTotalTris: number
): Map<string, number> {
  const budgets = new Map<string, number>();
  const totalOrig = entries.reduce((acc, e) => acc + e.origTris, 0);
  if (totalOrig <= targetTotalTris) {
    for (const e of entries) budgets.set(e.name, e.origTris);
    return budgets;
  }

  // Reserve small anatomical detail parts first (eyes, lashes, teeth) so faces stay expressive
  let fixedBudget = 0;
  const variableEntries: Array<{ name: string; origTris: number; weight: number }> = [];

  for (const e of entries) {
    const lower = e.name.toLowerCase();
    if (
      lower === 'eye_l' ||
      lower === 'eye_r' ||
      lower === 'eyelashes' ||
      lower === 'teeth' ||
      lower.startsWith('mhclo_eyebrows_')
    ) {
      // Keep small anatomical face parts & eyebrows crisp (cap each if high-poly)
      const cap =
        lower === 'teeth'
          ? 500
          : lower === 'eyelashes'
            ? 400
            : lower.startsWith('mhclo_eyebrows_')
              ? 600
              : 450;
      const b = Math.min(e.origTris, cap);
      budgets.set(e.name, b);
      fixedBudget += b;
    } else {
      const weight = lower === 'body_sculpted' ? 1.35 : 1.0;
      variableEntries.push({ ...e, weight });
    }
  }

  const remaining = Math.max(1200, targetTotalTris - fixedBudget);
  const weightedSum = variableEntries.reduce((acc, e) => acc + e.origTris * e.weight, 0);

  // Allocate proportionally with a safe floor per garment so no piece vanishes
  let assigned = 0;
  for (const e of variableEntries) {
    const share =
      weightedSum > 0 ? Math.floor(((e.origTris * e.weight) / weightedSum) * remaining) : 400;
    const minFloor = Math.min(e.origTris, 320);
    const b = Math.min(e.origTris, Math.max(minFloor, share));
    budgets.set(e.name, b);
    assigned += b;
  }

  // Final proportional trim if floors pushed sum slightly over remaining
  if (assigned > remaining && variableEntries.length > 0) {
    const scale = remaining / assigned;
    for (const e of variableEntries) {
      const cur = budgets.get(e.name) || e.origTris;
      budgets.set(e.name, Math.max(120, Math.floor(cur * scale)));
    }
  }

  return budgets;
}

/**
 * Post-processes binary GLB JSON chunk so all SkinnedMeshes sharing the same bone hierarchy
 * and inverseBindMatrices collapse into ONE single shared skin (`gltf.skins.length === 1`),
 * eliminating Three.js GLTFExporter's per-mesh duplicate skins that break Godot 4.8 skin bindings!
 */
export function deduplicateGlbSkins(glbBytes: Uint8Array): {
  bytes: Uint8Array;
  skinCount: number;
  meshCount: number;
  materialCount: number;
  animationCount: number;
  meshNames: string[];
} {
  const view = new DataView(glbBytes.buffer, glbBytes.byteOffset, glbBytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67 || glbBytes.byteLength < 20) {
    return {
      bytes: glbBytes,
      skinCount: 0,
      meshCount: 0,
      materialCount: 0,
      animationCount: 0,
      meshNames: [],
    };
  }

  const jsonChunkLen = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, true);
  if (jsonChunkType !== 0x4e4f534a) {
    return {
      bytes: glbBytes,
      skinCount: 0,
      meshCount: 0,
      materialCount: 0,
      animationCount: 0,
      meshNames: [],
    };
  }

  const jsonStart = 20;
  const jsonEnd = jsonStart + jsonChunkLen;
  const decoder = new TextDecoder('utf-8');
  const gltf = JSON.parse(decoder.decode(glbBytes.subarray(jsonStart, jsonEnd))) as {
    skins?: Array<{ joints?: number[]; inverseBindMatrices?: number; skeleton?: number; name?: string }>;
    nodes?: Array<{ name?: string; mesh?: number; skin?: number }>;
    meshes?: Array<{ name?: string }>;
    materials?: Array<{ name?: string }>;
    animations?: Array<{ name?: string }>;
  };

  let modified = false;
  if (Array.isArray(gltf.skins) && gltf.skins.length > 1) {
    const canonicalByKey = new Map<string, number>();
    const newSkins: typeof gltf.skins = [];
    const oldToNewSkin = new Map<number, number>();

    for (let i = 0; i < gltf.skins.length; i++) {
      const sk = gltf.skins[i];
      const jointsKey = Array.isArray(sk.joints) ? sk.joints.join(',') : `skin_${i}`;
      let targetIdx = canonicalByKey.get(jointsKey);
      if (targetIdx === undefined) {
        targetIdx = newSkins.length;
        canonicalByKey.set(jointsKey, targetIdx);
        newSkins.push({
          ...sk,
          name: sk.name || (targetIdx === 0 ? 'SharedCharacterSkin' : `SharedSkin_${targetIdx}`),
        });
      }
      oldToNewSkin.set(i, targetIdx);
    }

    if (newSkins.length < gltf.skins.length) {
      gltf.skins = newSkins;
      if (Array.isArray(gltf.nodes)) {
        for (const node of gltf.nodes) {
          if (typeof node.skin === 'number' && oldToNewSkin.has(node.skin)) {
            node.skin = oldToNewSkin.get(node.skin)!;
          }
        }
      }
      modified = true;
    }
  } else if (Array.isArray(gltf.skins) && gltf.skins.length === 1 && !gltf.skins[0].name) {
    gltf.skins[0].name = 'SharedCharacterSkin';
    modified = true;
  }

  if (Array.isArray(gltf.nodes) && Array.isArray(gltf.meshes)) {
    for (const node of gltf.nodes) {
      if (typeof node.mesh === 'number' && node.name && gltf.meshes[node.mesh] && !gltf.meshes[node.mesh].name) {
        gltf.meshes[node.mesh].name = node.name;
        modified = true;
      }
    }
  }

  const skinCount = gltf.skins?.length ?? 0;
  const meshCount = gltf.meshes?.length ?? 0;
  const materialCount = gltf.materials?.length ?? 0;
  const animationCount = gltf.animations?.length ?? 0;
  const meshNames = (gltf.meshes || []).map((m) => m.name || 'unnamed');

  if (!modified) {
    return { bytes: glbBytes, skinCount, meshCount, materialCount, animationCount, meshNames };
  }

  const encoder = new TextEncoder();
  const rawJsonBytes = encoder.encode(JSON.stringify(gltf));
  const paddedJsonLen = (rawJsonBytes.byteLength + 3) & ~3;
  const remainingBin = glbBytes.subarray(jsonEnd); // includes BIN chunk header + payload
  const totalLen = 12 + 8 + paddedJsonLen + remainingBin.byteLength;

  const out = new Uint8Array(totalLen);
  const outView = new DataView(out.buffer);
  // Header
  outView.setUint32(0, 0x46546c67, true); // 'glTF'
  outView.setUint32(4, 2, true); // version 2
  outView.setUint32(8, totalLen, true);
  // JSON chunk header
  outView.setUint32(12, paddedJsonLen, true);
  outView.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(rawJsonBytes, 20);
  for (let i = rawJsonBytes.byteLength; i < paddedJsonLen; i++) {
    out[20 + i] = 0x20; // space padding per glTF 2.0 spec
  }
  // BIN chunk (copied byte-for-byte with original alignment preserved)
  out.set(remainingBin, 20 + paddedJsonLen);

  return { bytes: out, skinCount, meshCount, materialCount, animationCount, meshNames };
}

/**
 * Exports a BuiltCharacterRig directly into a Godot 4.8-ready `.glb` binary:
 * 1) Single shared THREE.Skeleton + deduplicated `skins.length === 1` in GLB
 * 2) Clean PBR MeshStandardMaterial with baked hex colors (roughness 0.85, no clothes textures; real eye textures preserved)
 * 3) Zero duplicate `*_outline` meshes, zero distortion alerts, zero preview props, zero placeholders
 * 4) Optional skinning-preserving QEM decimation targeting <= 15k visible tris
 */
export async function exportRigToGodotGlbBytes(
  rig: BuiltCharacterRig,
  baseHipY: number,
  animations: THREE.AnimationClip[] = [],
  options: GodotGlbExportOptions = {}
): Promise<{ bytes: Uint8Array; stats: GodotGlbExportStats }> {
  const uniqueSourceBones = Array.from(new Set(Object.values(rig.bonesMap)));
  const savedQuats = uniqueSourceBones.map((b) => b.quaternion.clone());
  const savedHipPos = rig.bonesMap.Hips ? rig.bonesMap.Hips.position.clone() : null;
  const savedRootPos = rig.rootGroup.position.clone();
  const savedRootQuat = rig.rootGroup.quaternion.clone();
  const savedRootScale = rig.rootGroup.scale.clone();

  const tempGeometries: THREE.BufferGeometry[] = [];
  const tempMaterials: THREE.Material[] = [];

  try {
    // 1. Place source rig in clean rest bind pose at origin
    const calib = getCanonicalRigCalib(rig.bonesMap);
    for (const b of uniqueSourceBones) {
      b.quaternion.identity();
      b.rotation.set(0, 0, 0);
    }
    if (rig.bonesMap.Hips) {
      rig.bonesMap.Hips.position.set(0, baseHipY, calib.restHipZ);
    }
    rig.rootGroup.position.set(0, 0, 0);
    rig.rootGroup.quaternion.identity();
    rig.rootGroup.scale.set(1, 1, 1);
    rig.rootGroup.updateMatrixWorld(true);

    // 2. Clone ONE canonical shared bone hierarchy in the exact order of rig.skeleton.bones
    const exportRoot = new THREE.Group();
    exportRoot.name = 'CharacterRoot';

    const sourceBones = rig.skeleton?.bones?.length
      ? rig.skeleton.bones
      : uniqueSourceBones;
    const boneCloneMap = new Map<THREE.Bone, THREE.Bone>();
    const exportBonesList: THREE.Bone[] = [];

    for (const srcBone of sourceBones) {
      const cloneBone = new THREE.Bone();
      cloneBone.name = srcBone.name;
      cloneBone.position.copy(srcBone.position);
      cloneBone.quaternion.identity();
      cloneBone.scale.set(1, 1, 1);
      boneCloneMap.set(srcBone, cloneBone);
      exportBonesList.push(cloneBone);
    }

    for (const srcBone of sourceBones) {
      const cloneBone = boneCloneMap.get(srcBone)!;
      if (srcBone.parent instanceof THREE.Bone && boneCloneMap.has(srcBone.parent)) {
        boneCloneMap.get(srcBone.parent)!.add(cloneBone);
      } else {
        exportRoot.add(cloneBone);
      }
    }

    exportRoot.updateMatrixWorld(true);
    const sharedSkeleton = new THREE.Skeleton(exportBonesList);
    sharedSkeleton.calculateInverses();
    const identityBindMatrix = new THREE.Matrix4().identity();

    // 3. Collect valid visible character meshes (excluding outlines, distortion wireframes, props, placeholders)
    const outlineSet = new Set<THREE.Object3D>(rig.outlineMeshes || []);
    for (const am of rig.distortionAlertMeshes || []) {
      outlineSet.add(am);
    }

    const styledMap = new Map<THREE.Mesh, { baseHex: string; slotTag: string }>();
    for (const item of rig.styledMeshes || []) {
      styledMap.set(item.mesh, { baseHex: item.baseHex, slotTag: item.slotTag });
    }
    const mhAssetByNid = new Map<number, EquippedMakeHumanAsset>();
    for (const eq of options.equippedMhAssets || []) {
      mhAssetByNid.set(eq.nid, eq);
    }

    const validMeshes: THREE.Mesh[] = [];
    rig.rootGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (isAncestorExcluded(obj, rig.rootGroup, outlineSet)) return;
      if (!obj.geometry || !obj.geometry.attributes.position) return;
      validMeshes.push(obj);
    });

    // Optional triangle decimation budget (<= targetTotalTris across all visible exported meshes)
    const targetTris =
      typeof options.decimateTargetTris === 'number' && options.decimateTargetTris > 0
        ? options.decimateTargetTris
        : null;
    const perMeshBudgets = targetTris
      ? computePerMeshTriBudgets(
          validMeshes.map((m, idx) => ({
            name: m.name || `mesh_${idx}`,
            origTris: countGeometryTris(m.geometry),
          })),
          targetTris
        )
      : null;

    // Estimate neck/head Y threshold so body decimation preserves facial features crisply
    const headBonePos = new THREE.Vector3();
    if (rig.bonesMap.Neck) {
      rig.bonesMap.Neck.getWorldPosition(headBonePos);
    } else {
      headBonePos.set(0, rig.totalHeight * 0.80, 0);
    }

    let exportedTris = 0;
    const exportedMorphMeshes: THREE.SkinnedMesh[] = [];

    // 4. Rebuild every valid mesh bound to the ONE sharedSkeleton with clean Godot PBR materials
    for (let i = 0; i < validMeshes.length; i++) {
      const origMesh = validMeshes[i];
      const meshName = origMesh.name || `mesh_${i}`;
      const lowerName = meshName.toLowerCase();
      const isEye = lowerName === 'eye_l' || lowerName === 'eye_r' || lowerName.includes('eyeball');

      let exportGeo: THREE.BufferGeometry = origMesh.geometry.clone();
      sanitizeGeometryForGodot(exportGeo, exportBonesList.length, !isEye);

      // Apply skinning-preserving QEM decimation ONLY when explicitly requested by toggle
      if (perMeshBudgets) {
        const budget = perMeshBudgets.get(meshName);
        const curTris = countGeometryTris(exportGeo);
        if (budget && curTris > budget) {
          const decimated = decimateSkinnedGeometry(exportGeo, budget, {
            protectHeadY: lowerName === 'body_sculpted' ? headBonePos.y - 0.04 : Infinity,
          });
          exportGeo.dispose();
          exportGeo = decimated;
          sanitizeGeometryForGodot(exportGeo, exportBonesList.length, !isEye);
        }
      }
      exportGeo.name = meshName;
      tempGeometries.push(exportGeo);

      const exportMat = buildGodotPbrMaterial(origMesh, rig, styledMap, mhAssetByNid);
      tempMaterials.push(exportMat);
      exportedTris += countGeometryTris(exportGeo);

      const isSkinned =
        origMesh instanceof THREE.SkinnedMesh &&
        Boolean(exportGeo.attributes.skinIndex && exportGeo.attributes.skinWeight);

      if (isSkinned) {
        const skinned = new THREE.SkinnedMesh(exportGeo, exportMat);
        skinned.name = meshName;
        skinned.position.set(0, 0, 0);
        skinned.quaternion.identity();
        skinned.scale.set(1, 1, 1);
        skinned.frustumCulled = false;
        exportRoot.add(skinned);
        skinned.bind(sharedSkeleton, identityBindMatrix);
        if (exportGeo.morphAttributes.position?.length) {
          skinned.updateMorphTargets();
          if (origMesh.morphTargetDictionary) {
            skinned.morphTargetDictionary = { ...origMesh.morphTargetDictionary };
          }
          // Apply stern/tense neutral rest weights (never gentle/smiling!) for Godot 4.8 rest state
          applySternRestMorphWeights(skinned, STERN_NEUTRAL_EXPRESSION);
          exportedMorphMeshes.push(skinned);
        }
      } else {
        // Non-skinned rigid child mesh (e.g. procedural hair if no MakeHuman hair is equipped):
        // bake world transform relative to its nearest bone ancestor and attach to the matching cloned bone
        let boneAncestor: THREE.Bone | null = null;
        let cur: THREE.Object3D | null = origMesh.parent;
        while (cur && cur !== rig.rootGroup) {
          if (cur instanceof THREE.Bone && boneCloneMap.has(cur)) {
            boneAncestor = cur;
            break;
          }
          cur = cur.parent;
        }

        const rigidMesh = new THREE.Mesh(exportGeo, exportMat);
        rigidMesh.name = meshName;
        origMesh.updateWorldMatrix(true, false);
        if (boneAncestor) {
          const targetCloneBone = boneCloneMap.get(boneAncestor)!;
          boneAncestor.updateWorldMatrix(true, false);
          const relMatrix = new THREE.Matrix4()
            .copy(boneAncestor.matrixWorld)
            .invert()
            .multiply(origMesh.matrixWorld);
          relMatrix.decompose(rigidMesh.position, rigidMesh.quaternion, rigidMesh.scale);
          targetCloneBone.add(rigidMesh);
        } else {
          origMesh.matrixWorld.decompose(rigidMesh.position, rigidMesh.quaternion, rigidMesh.scale);
          exportRoot.add(rigidMesh);
        }
      }
    }

    exportRoot.updateMatrixWorld(true);

    // 4b. Bake named facial expression clips (Blink, Frown_Anger, Brow_Tension, Smile_Ironic, Surprise)
    // alongside all existing body clips (keeping all 21 body clips intact!)
    const facialClips = bakeFacialExpressionClipsToThree(
      exportedMorphMeshes,
      24,
      STERN_NEUTRAL_EXPRESSION
    );
    const existingNames = new Set(animations.map((c) => c.name));
    const allExportClips: THREE.AnimationClip[] = [
      ...animations,
      ...facialClips.filter((fc) => !existingNames.has(fc.name)),
    ];

    // 5. Serialize to binary GLB and collapse Three.js per-mesh skins into ONE shared skin (skins = 1)
    const rawBytes = await exportObjectToGlbBytes(exportRoot, allExportClips);
    const deduped = deduplicateGlbSkins(rawBytes);

    return {
      bytes: deduped.bytes,
      stats: {
        skinCount: deduped.skinCount,
        meshCount: deduped.meshCount,
        triangleCount: exportedTris,
        materialCount: deduped.materialCount,
        animationCount: deduped.animationCount,
        meshNames: deduped.meshNames,
      },
    };
  } finally {
    // Dispose temporary cloned export geometries & materials (never touch live preview textures!)
    for (const g of tempGeometries) g.dispose();
    for (const m of tempMaterials) m.dispose();

    // Restore live viewport rig pose & root transform
    uniqueSourceBones.forEach((b, idx) => b.quaternion.copy(savedQuats[idx]));
    if (rig.bonesMap.Hips && savedHipPos) {
      rig.bonesMap.Hips.position.copy(savedHipPos);
    }
    rig.rootGroup.position.copy(savedRootPos);
    rig.rootGroup.quaternion.copy(savedRootQuat);
    rig.rootGroup.scale.copy(savedRootScale);
    rig.rootGroup.updateMatrixWorld(true);
  }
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
      { binary: true, onlyVisible: true, animations }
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
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60000);
}

export function triggerGlbDownload(base64: string, filename: string): void {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  triggerGlbBytesDownload(bytes, filename);
}
