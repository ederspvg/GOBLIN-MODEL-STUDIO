import * as THREE from 'three';
import type {
  ArtStyle,
  FacialExpressionWeights,
  MorphologyParams,
  ScanProportionsRecord,
  SculptDeltasMap,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
} from '../types/character';
import {
  clampMorphologyParams,
  DEFAULT_FACIAL_EXPRESSIONS,
  deriveMorphologyFromProportions,
} from '../utils/morphologyDefaults';
import {
  createOutlineMaterial,
  createStylizedMaterial,
  DEFAULT_VIEWPORT_LIGHTING,
  type ViewportLightingConfig,
} from './ShadersGLSL';
import { buildStylizedHairGroup } from './HairStylesBuilder';
import {
  evaluateMakeHumanMorphology,
  getCachedMakeHumanAssets,
  type MakeHumanAssetData,
} from './MakeHumanLoader';
import {
  buildFittedMhCloSkinnedMesh,
  type EquippedMakeHumanAsset,
} from './MhCloFitter';

export interface BonesMap {
  [name: string]: THREE.Bone;
}

export interface SculptablePart {
  partKey: string;
  mesh: THREE.SkinnedMesh;
  basePositions: Float32Array;
  mirrorPartKey?: string;
}

export interface BuiltCharacterRig {
  rootGroup: THREE.Group;
  skeleton: THREE.Skeleton;
  bonesMap: BonesMap;
  styledMeshes: Array<{ mesh: THREE.Mesh; baseHex: string; slotTag: string }>;
  outlineMeshes: THREE.Mesh[];
  sculptableParts: Record<string, SculptablePart>;
  applyExpressions: (expr: FacialExpressionWeights) => void;
  totalHeight: number;
  triangleCount: number;
  boneCount: number;
  resolvedMorphology: MorphologyParams;
  resolvedStyleFamily: StyleFamily;
  isMakeHumanRig?: boolean;
  sourceLicense?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates a crisp 256x256 procedural anatomical eyeball texture (warm sclera,
 * radial iris fibers in eyeHex, dark limbal ring, obsidian pupil, and dual specular catchlights).
 */
const eyeTextureCache = new Map<string, THREE.CanvasTexture>();

function getProceduralEyeTexture(eyeHex: string, isAnime: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `${eyeHex}_${isAnime ? 'a' : 'r'}`;
  const existing = eyeTextureCache.get(cacheKey);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Warm natural sclera with subtle outer shading
  const scleraGrad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.5);
  scleraGrad.addColorStop(0, '#FCFBF9');
  scleraGrad.addColorStop(0.75, '#F2EFEA');
  scleraGrad.addColorStop(1.0, '#D4CFC8');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const irisR = size * (isAnime ? 0.255 : 0.215);
  const irisCol = new THREE.Color(eyeHex || '#3B5998');
  const irisDark = irisCol.clone().multiplyScalar(0.42);
  const irisBright = irisCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.28);

  // Outer limbal ring
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 1.07, 0, Math.PI * 2);
  ctx.fillStyle = `#${irisDark.getHexString()}`;
  ctx.fill();

  // Main iris gradient
  const irisGrad = ctx.createRadialGradient(cx, cy + irisR * 0.12, irisR * 0.18, cx, cy, irisR);
  irisGrad.addColorStop(0, `#${irisBright.getHexString()}`);
  irisGrad.addColorStop(0.55, `#${irisCol.getHexString()}`);
  irisGrad.addColorStop(0.92, `#${irisDark.getHexString()}`);
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Subtle radial iris striations
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * irisR * 0.42, Math.sin(a) * irisR * 0.42);
    ctx.lineTo(Math.cos(a) * irisR * 0.88, Math.sin(a) * irisR * 0.88);
    ctx.stroke();
  }
  ctx.restore();

  // Upper eyelid subtle shadow across top of iris
  const lidShadow = ctx.createLinearGradient(0, cy - irisR, 0, cy + irisR * 0.2);
  lidShadow.addColorStop(0, 'rgba(10, 12, 20, 0.55)');
  lidShadow.addColorStop(0.55, 'rgba(10, 12, 20, 0.12)');
  lidShadow.addColorStop(1, 'rgba(10, 12, 20, 0)');
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = lidShadow;
  ctx.fill();

  // Crisp pupil
  const pupilR = irisR * (isAnime ? 0.44 : 0.40);
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = '#08090E';
  ctx.fill();

  // Dual catchlights (graphic novel / anime sparkle)
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy - irisR * 0.28, irisR * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx - irisR * 0.26, cy + irisR * 0.24, irisR * 0.085, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  eyeTextureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Extracts a compact sub-mesh BufferGeometry (positions, UVs, indices, skinIndices, skinWeights)
 * from the unified MakeHuman vertex buffer, plus a map from global vertex index -> local index.
 */
function extractPartGeometry(
  assets: MakeHumanAssetData,
  morphedPositions: Float32Array,
  partTriIndices: Uint16Array,
  planarEyeUV = false
): {
  geometry: THREE.BufferGeometry;
  localToGlobal: Uint16Array;
  globalToLocal: Map<number, number>;
} {
  const globalToLocal = new Map<number, number>();
  const localToGlobalList: number[] = [];
  const localIndices = new Uint16Array(partTriIndices.length);

  for (let i = 0; i < partTriIndices.length; i++) {
    const gVi = partTriIndices[i];
    let lVi = globalToLocal.get(gVi);
    if (lVi === undefined) {
      lVi = localToGlobalList.length;
      globalToLocal.set(gVi, lVi);
      localToGlobalList.push(gVi);
    }
    localIndices[i] = lVi;
  }

  const count = localToGlobalList.length;
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const skinIdx = new Uint16Array(count * 4);
  const skinW = new Float32Array(count * 4);

  let cx = 0;
  let cy = 0;
  let cz = 0;
  let maxR = 0.014;

  for (let l = 0; l < count; l++) {
    const g = localToGlobalList[l];
    const px = morphedPositions[g * 3];
    const py = morphedPositions[g * 3 + 1];
    const pz = morphedPositions[g * 3 + 2];
    positions[l * 3] = px;
    positions[l * 3 + 1] = py;
    positions[l * 3 + 2] = pz;
    cx += px;
    cy += py;
    cz += pz;

    uvs[l * 2] = assets.uvs[g * 2];
    uvs[l * 2 + 1] = assets.uvs[g * 2 + 1];

    let wSum = 0;
    for (let k = 0; k < 4; k++) {
      skinIdx[l * 4 + k] = assets.skinIndices[g * 4 + k];
      const w = assets.skinWeights[g * 4 + k] / 255;
      skinW[l * 4 + k] = w;
      wSum += w;
    }
    if (wSum > 0.0001) {
      const inv = 1 / wSum;
      for (let k = 0; k < 4; k++) skinW[l * 4 + k] *= inv;
    } else {
      skinW[l * 4] = 1;
    }
  }

  if (planarEyeUV && count > 0) {
    cx /= count;
    cy /= count;
    cz /= count;
    maxR = 0.001;
    for (let l = 0; l < count; l++) {
      const r = Math.hypot(positions[l * 3] - cx, positions[l * 3 + 1] - cy, positions[l * 3 + 2] - cz);
      if (r > maxR) maxR = r;
    }
    const span = maxR * 2.15;
    for (let l = 0; l < count; l++) {
      const dx = positions[l * 3] - cx;
      const dy = positions[l * 3 + 1] - cy;
      const dz = positions[l * 3 + 2] - cz;
      // Only map iris on front (+Z) hemisphere; back hemisphere maps to sclera corner
      if (dz >= -maxR * 0.15) {
        uvs[l * 2] = clamp(0.5 + dx / span, 0.02, 0.98);
        uvs[l * 2 + 1] = clamp(0.5 + dy / span, 0.02, 0.98);
      } else {
        uvs[l * 2] = 0.04;
        uvs[l * 2 + 1] = 0.04;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  geo.setIndex(new THREE.BufferAttribute(localIndices, 1));
  geo.computeVertexNormals();

  return {
    geometry: geo,
    localToGlobal: new Uint16Array(localToGlobalList),
    globalToLocal,
  };
}

/**
 * Attaches the 6 real sculpted MakeHuman CC0 expression morph targets directly
 * as GPU morphAttributes.position on a SkinnedMesh geometry.
 */
function attachMakeHumanExpressionMorphs(
  assets: MakeHumanAssetData,
  geo: THREE.BufferGeometry,
  globalToLocal: Map<number, number>,
  scaleH: number
): Record<string, number> {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const count = posAttr.count;
  const invQuant = 1 / assets.quantScale;

  const exprDefs: Array<[string, string, number]> = [
    ['blink', 'expr_blink', 1.05],
    ['jaw_open', 'expr_jaw_open', 1.15],
    ['smile', 'expr_smile', 1.05],
    ['frown_anger', 'expr_frown', 1.10],
    ['surprise', 'expr_surprise', 1.05],
    ['sneer', 'expr_sneer', 1.10],
  ];

  const morphPositions: THREE.BufferAttribute[] = [];
  const dict: Record<string, number> = {};

  for (let m = 0; m < exprDefs.length; m++) {
    const [exprKey, targetKey, amp] = exprDefs[m];
    const arr = new Float32Array(posAttr.array);
    const t = assets.targets[targetKey];
    if (t) {
      const s = invQuant * scaleH * amp;
      for (let i = 0; i < t.count; i++) {
        const lVi = globalToLocal.get(t.indices[i]);
        if (lVi === undefined || lVi >= count) continue;
        arr[lVi * 3] += t.deltas[i * 3] * s;
        arr[lVi * 3 + 1] += t.deltas[i * 3 + 1] * s;
        arr[lVi * 3 + 2] += t.deltas[i * 3 + 2] * s;
      }
    }
    const attr = new THREE.Float32BufferAttribute(arr, 3);
    attr.name = exprKey;
    morphPositions.push(attr);
    dict[exprKey] = m;
  }

  geo.morphAttributes.position = morphPositions;
  geo.morphTargetsRelative = false;
  return dict;
}

/**
 * Paints 100% uniform editable skin_hex + crisp clean standard base underwear
 * ('minimal' | 'athletic' | 'none') + subtle sculpted lip & eyebrow tints
 * onto the continuous MakeHuman body mesh. Never uses unaligned 2D scan textures!
 */
function paintMakeHumanBodyVertexColors(
  geo: THREE.BufferGeometry,
  mp: MorphologyParams,
  evalState: ReturnType<typeof evaluateMakeHumanMorphology>,
  assets: MakeHumanAssetData
): void {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  const skinCol = new THREE.Color(mp.skin_hex || '#D4A582');
  const uwCol = new THREE.Color(mp.underwear_hex || '#1F2430');
  const hairCol = new THREE.Color(mp.hair_hex || '#221E28');

  // Subtle natural lip tone harmonized with the user's chosen skin tone
  const lipTintTarget = new THREE.Color('#9E4A4B');
  const lipCol = skinCol.clone().lerp(lipTintTarget, 0.34);

  // Subtle brow tint harmonized with hair color
  const browCol = skinCol.clone().lerp(hairCol, 0.62);

  const h = evalState.totalHeight;
  const hipY = evalState.hipY;
  const waistY = evalState.waistY;
  const chestY = evalState.chestY;
  const shHalfW = evalState.shoulderHalfW;
  const isFemale = evalState.isFemaleBody;
  const uwStyle = mp.underwear_style || 'minimal';

  // Compute mouth & eye landmarks in meters for subtle lip/brow definition
  const computeLandmark = (name: string): [number, number, number] => {
    const verts = assets.landmarks[name];
    if (!verts || !verts.length) return [0, 0, 0];
    let x = 0, y = 0, z = 0;
    for (const vi of verts) {
      x += evalState.positions[vi * 3];
      y += evalState.positions[vi * 3 + 1];
      z += evalState.positions[vi * 3 + 2];
    }
    return [x / verts.length, y / verts.length, z / verts.length];
  };

  const mouthPos = computeLandmark('joint-mouth');
  const eyeL = evalState.eyeLeftWorld;
  const eyeR = evalState.eyeRightWorld;
  const neckBone = assets.bones.find((b) => b.name === 'Neck');
  const neckY = neckBone ? evalState.boneWorldPositions[neckBone.index][1] : chestY + 0.24 * (h / 1.72);
  const leftUpperLeg = assets.bones.find((b) => b.name === 'LeftUpperLeg');
  const upperLegX = leftUpperLeg ? Math.abs(evalState.boneWorldPositions[leftUpperLeg.index][0]) : 0.105;

  // Underwear vertical bands scaled cleanly to the morphed skeleton
  const briefTopY = lerp(hipY, waistY, 0.62);
  const briefBottomOuterY = hipY - 0.045 * (h / 1.72);
  const briefBottomInnerY = hipY - 0.115 * (h / 1.72);

  const boxerTopY = lerp(hipY, waistY, 0.78);
  const boxerBottomY = hipY - 0.185 * (h / 1.72);

  const braBottomY = lerp(waistY, chestY, 0.56);
  const braTopY = lerp(chestY, neckY, 0.42);

  const tankBottomY = lerp(hipY, waistY, 0.72);
  const tankTopY = lerp(chestY, neckY, 0.76);

  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const absX = Math.abs(x);

    tmp.copy(skinCol);

    // 1. Standard Base Underwear Mask (strictly excluded from arms via absX guard!)
    let uwMask = 0;
    const insideTorsoArmsGuard = 1 - smoothstep(shHalfW * 0.76, shHalfW * 0.88, absX);

    if (uwStyle === 'minimal') {
      // Lower brief / panties (curved leg cutouts on sides, clean waist band)
      const sideLift = smoothstep(upperLegX * 0.35, upperLegX * 1.45, absX);
      const localBottomY = lerp(briefBottomInnerY, briefBottomOuterY, sideLift);
      const inLower =
        smoothstep(localBottomY - 0.008, localBottomY + 0.008, y) *
        (1 - smoothstep(briefTopY - 0.008, briefTopY + 0.008, y)) *
        (1 - smoothstep(upperLegX * 1.95, upperLegX * 2.25, absX));
      uwMask = Math.max(uwMask, inLower);

      // Clean sports bra bandeau + narrow shoulder straps for female / busty characters
      if (isFemale || mp.bust_volume > 0.24) {
        const inBand =
          smoothstep(braBottomY - 0.007, braBottomY + 0.007, y) *
          (1 - smoothstep(braTopY - 0.007, braTopY + 0.007, y)) *
          insideTorsoArmsGuard;

        // Clean thin vertical shoulder straps from top of bra over clavicle
        const strapCenter = shHalfW * 0.48;
        const strapHalfW = 0.015 * (h / 1.72);
        const inStrap =
          (1 - smoothstep(strapHalfW * 0.7, strapHalfW * 1.35, Math.abs(absX - strapCenter))) *
          smoothstep(braTopY - 0.015, braTopY, y) *
          (1 - smoothstep(neckY - 0.015, neckY + 0.01, y));

        uwMask = Math.max(uwMask, inBand, inStrap);
      }
    } else if (uwStyle === 'athletic') {
      // Boxer shorts (waist to upper-mid thigh)
      const inBoxer =
        smoothstep(boxerBottomY - 0.008, boxerBottomY + 0.008, y) *
        (1 - smoothstep(boxerTopY - 0.008, boxerTopY + 0.008, y)) *
        (1 - smoothstep(upperLegX * 2.05, upperLegX * 2.35, absX));

      // Athletic tank top with scoop neck & clean armhole cutout
      const scoopDepth = (1 - smoothstep(0.03, shHalfW * 0.44, absX)) * (z > 0 ? 0.068 : 0.032) * (h / 1.72);
      const localTankTop = tankTopY - scoopDepth;
      const inTank =
        smoothstep(tankBottomY - 0.008, tankBottomY + 0.008, y) *
        (1 - smoothstep(localTankTop - 0.008, localTankTop + 0.008, y)) *
        insideTorsoArmsGuard;

      uwMask = Math.max(uwMask, inBoxer, inTank);
    }

    if (uwMask > 0.001) {
      tmp.lerp(uwCol, uwMask);
    } else {
      // 2. Subtle sculpted facial landmarks (lips + clean brow arch) on skin only
      if (z > mouthPos[2] - 0.015 && Math.abs(y - mouthPos[1]) < 0.025) {
        const mDx = absX / (0.030 * (h / 1.72));
        const mDy = (y - mouthPos[1]) / (0.013 * (h / 1.72));
        const mDist = Math.hypot(mDx, mDy);
        const lipW = (1 - smoothstep(0.55, 1.05, mDist)) * smoothstep(mouthPos[2] - 0.012, mouthPos[2] + 0.005, z);
        if (lipW > 0.01) tmp.lerp(lipCol, lipW * 0.72);
      }

      // Eyebrow arch subtle graphic tint above each eye
      const browY = (eyeL[1] + eyeR[1]) * 0.5 + 0.023 * (h / 1.72);
      if (z > eyeL[2] - 0.015 && Math.abs(y - browY) < 0.016) {
        const eyeX = Math.abs(eyeL[0]);
        const bDx = (absX - eyeX * 1.04) / (0.025 * (h / 1.72));
        // Slight natural arch curve
        const archOffset = (1 - bDx * bDx) * 0.0035 * (h / 1.72);
        const bDy = (y - (browY + archOffset)) / (0.0062 * (h / 1.72));
        const bDist = Math.hypot(bDx, bDy);
        const browW = (1 - smoothstep(0.45, 1.0, bDist)) * smoothstep(eyeL[2] - 0.01, eyeL[2] + 0.005, z);
        if (browW > 0.01) tmp.lerp(browCol, browW * 0.85);
      }
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function applySavedSculptDeltas(
  part: SculptablePart,
  deltas?: Record<string, [number, number, number]>
): void {
  if (!deltas) return;
  const posAttr = part.mesh.geometry.attributes.position as THREE.BufferAttribute;
  let dirty = false;
  for (const [idxStr, d] of Object.entries(deltas)) {
    const idx = Number(idxStr);
    if (!Number.isInteger(idx) || idx < 0 || idx >= posAttr.count) continue;
    posAttr.setXYZ(
      idx,
      part.basePositions[idx * 3] + d[0],
      part.basePositions[idx * 3 + 1] + d[1],
      part.basePositions[idx * 3 + 2] + d[2]
    );
    dirty = true;
  }
  if (dirty) {
    posAttr.needsUpdate = true;
    part.mesh.geometry.computeVertexNormals();
  }
}

/**
 * Builds the REAL CC0 Sculpted MakeHuman 53-Bone Character Rig with:
 * - Single-piece continuous anatomical human mesh (26,756 tris, real face/ears/hands/feet)
 * - 61 curated CC0 MakeHuman sculpted morph targets (male/female, muscle, fat, bust, face, elf ears)
 * - Exact artist-painted smooth vertex skin weights & auto-fitted 53-bone Godot 4.8 skeleton
 * - Real sculpted eyes (iris + pupil + catchlights), eyelashes, teeth & GPU facial expressions
 * - Flush-fitted stylized hair library (26 iconic hairstyles)
 * - 100% uniform editable skin_hex + crisp standard base underwear ('minimal' | 'athletic' | 'none')
 */
export function buildParametricHuman(
  artStyle: ArtStyle,
  proportions: ScanProportionsRecord | null,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  _albedoTex: THREE.Texture | null,
  morphologyOverride?: {
    styleFamily: StyleFamily;
    params: MorphologyParams;
    expressions?: FacialExpressionWeights;
    sculptDeltas?: SculptDeltasMap;
    equippedMhAssets?: EquippedMakeHumanAsset[];
  },
  lighting: ViewportLightingConfig = DEFAULT_VIEWPORT_LIGHTING
): BuiltCharacterRig {
  const derived = morphologyOverride
    ? {
        style_family: morphologyOverride.styleFamily,
        params: clampMorphologyParams(morphologyOverride.params),
      }
    : deriveMorphologyFromProportions(artStyle, proportions);

  const styleFamily = derived.style_family;
  const mp = derived.params;
  const initialExpressions = morphologyOverride?.expressions || DEFAULT_FACIAL_EXPRESSIONS;
  const sculptDeltas = morphologyOverride?.sculptDeltas || {};

  const assets = getCachedMakeHumanAssets();
  if (!assets) {
    // Minimal clean placeholder rig only while async MakeHuman CC0 binary is fetching (< 100ms)
    const rootGroup = new THREE.Group();
    rootGroup.name = 'CharacterRootLoading';
    const rootBone = new THREE.Bone();
    rootBone.name = 'Root';
    const hipsBone = new THREE.Bone();
    hipsBone.name = 'Hips';
    hipsBone.position.set(0, 0.92, 0);
    rootBone.add(hipsBone);
    rootGroup.add(rootBone);
    return {
      rootGroup,
      skeleton: new THREE.Skeleton([rootBone, hipsBone]),
      bonesMap: { Root: rootBone, Hips: hipsBone },
      styledMeshes: [],
      outlineMeshes: [],
      sculptableParts: {},
      applyExpressions: () => {},
      totalHeight: mp.height_m,
      triangleCount: 0,
      boneCount: 2,
      resolvedMorphology: mp,
      resolvedStyleFamily: styleFamily,
      isMakeHumanRig: true,
    };
  }

  // 1. Evaluate all 61 real sculpted MakeHuman CC0 morph targets
  const evalState = evaluateMakeHumanMorphology(assets, mp, styleFamily);
  const scaleH = evalState.totalHeight / 1.666;

  // 2. Build 53-bone Godot 4.8 Humanoid Skeleton auto-fitted to the morphed joint cubes
  const rootGroup = new THREE.Group();
  rootGroup.name = 'CharacterRoot';

  const bonesList: THREE.Bone[] = [];
  const bonesMap: BonesMap = {};

  for (const bMeta of assets.bones) {
    const bone = new THREE.Bone();
    bone.name = bMeta.name;
    const wPos = evalState.boneWorldPositions[bMeta.index];
    if (bMeta.parentIndex >= 0) {
      const pPos = evalState.boneWorldPositions[bMeta.parentIndex];
      bone.position.set(wPos[0] - pPos[0], wPos[1] - pPos[1], wPos[2] - pPos[2]);
      bonesList[bMeta.parentIndex].add(bone);
    } else {
      bone.position.set(wPos[0], wPos[1], wPos[2]);
      rootGroup.add(bone);
    }
    bonesList.push(bone);
    bonesMap[bMeta.name] = bone;
  }

  // Helpful aliases for garment/accessory/animation compatibility
  if (bonesMap.Chest && !bonesMap.UpperChest) bonesMap.UpperChest = bonesMap.Chest;
  if (bonesMap.Neck && !bonesMap.NeckUpper) bonesMap.NeckUpper = bonesMap.Neck;
  if (bonesMap.LeftMiddle1 && !bonesMap.LeftFingers1) bonesMap.LeftFingers1 = bonesMap.LeftMiddle1;
  if (bonesMap.LeftMiddle2 && !bonesMap.LeftFingers2) bonesMap.LeftFingers2 = bonesMap.LeftMiddle2;
  if (bonesMap.RightMiddle1 && !bonesMap.RightFingers1) bonesMap.RightFingers1 = bonesMap.RightMiddle1;
  if (bonesMap.RightMiddle2 && !bonesMap.RightFingers2) bonesMap.RightFingers2 = bonesMap.RightMiddle2;

  rootGroup.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bonesList);

  const styledMeshes: BuiltCharacterRig['styledMeshes'] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const sculptableParts: Record<string, SculptablePart> = {};

  // Crisp subtle graphic-novel outline scaled cleanly for dense MakeHuman anatomy
  const bodyOutlineMat = createOutlineMaterial(uniforms, 0.22);
  const hairOutlineMat = createOutlineMaterial(uniforms, 0.16);

  // 3. Build continuous single-piece sculpted Body SkinnedMesh (26,756 tris!)
  // Mask out body triangles fully covered by equipped MakeHuman garments' deleteVerts
  const equippedMhAssets = morphologyOverride?.equippedMhAssets || [];
  let bodyIndices = assets.parts.body;
  if (equippedMhAssets.length > 0) {
    const deleteSet = new Set<number>();
    for (const eq of equippedMhAssets) {
      for (const dv of eq.parsed.deleteVerts) {
        deleteSet.add(dv);
      }
    }
    if (deleteSet.size > 0) {
      const kept: number[] = [];
      for (let t = 0; t + 2 < bodyIndices.length; t += 3) {
        const a = bodyIndices[t];
        const b = bodyIndices[t + 1];
        const c = bodyIndices[t + 2];
        if (deleteSet.has(a) && deleteSet.has(b) && deleteSet.has(c)) continue;
        kept.push(a, b, c);
      }
      if (kept.length > 0) {
        bodyIndices = new Uint16Array(kept);
      }
    }
  }

  const bodyPart = extractPartGeometry(assets, evalState.positions, bodyIndices, false);
  paintMakeHumanBodyVertexColors(bodyPart.geometry, mp, evalState, assets);
  const bodyMorphDict = attachMakeHumanExpressionMorphs(assets, bodyPart.geometry, bodyPart.globalToLocal, scaleH);

  const baseBodyPositions = new Float32Array(
    (bodyPart.geometry.attributes.position as THREE.BufferAttribute).array
  );
  const bodyMat = createStylizedMaterial(preset, uniforms, '#FFFFFF', null, true, lighting);
  const bodyMesh = new THREE.SkinnedMesh(bodyPart.geometry, bodyMat);
  bodyMesh.name = 'body_sculpted';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.bind(skeleton);
  bodyMesh.updateMorphTargets();
  rootGroup.add(bodyMesh);
  styledMeshes.push({ mesh: bodyMesh, baseHex: '#FFFFFF', slotTag: 'body_sculpted' });

  const bodyOutline = new THREE.SkinnedMesh(bodyPart.geometry, bodyOutlineMat);
  bodyOutline.name = 'body_outline';
  bodyOutline.visible = uniforms.outlineThickness > 0.0005;
  bodyOutline.bind(skeleton);
  bodyOutline.updateMorphTargets();
  rootGroup.add(bodyOutline);
  outlineMeshes.push(bodyOutline);

  const bodySculptPart: SculptablePart = {
    partKey: 'body',
    mesh: bodyMesh,
    basePositions: baseBodyPositions,
    mirrorPartKey: 'body',
  };
  applySavedSculptDeltas(bodySculptPart, sculptDeltas.body);
  sculptableParts.body = bodySculptPart;

  // 4. Build Real Sculpted Eyeballs (with crisp iris/pupil/catchlight texture + heterochromia support!)
  const isAnime = styleFamily === 'anime';
  for (const eyeSide of ['eye_l', 'eye_r'] as const) {
    const eyeHex = eyeSide === 'eye_l' ? mp.eye_left_hex : mp.eye_right_hex;
    const eyeTex = getProceduralEyeTexture(eyeHex, isAnime);
    const eyePart = extractPartGeometry(assets, evalState.positions, assets.parts[eyeSide], true);
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: eyeTex,
      emissive: '#FFFFFF',
      emissiveMap: eyeTex,
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.02,
    });
    const eyeMesh = new THREE.SkinnedMesh(eyePart.geometry, eyeMat);
    eyeMesh.name = eyeSide;
    eyeMesh.bind(skeleton);
    rootGroup.add(eyeMesh);
  }

  // 5. Build Real Sculpted Eyelashes (with synced blink morph target!)
  const lashPart = extractPartGeometry(assets, evalState.positions, assets.parts.lashes, false);
  const lashMorphDict = attachMakeHumanExpressionMorphs(assets, lashPart.geometry, lashPart.globalToLocal, scaleH);
  const lashMat = new THREE.MeshBasicMaterial({
    color: '#110E14',
    side: THREE.DoubleSide,
  });
  const lashMesh = new THREE.SkinnedMesh(lashPart.geometry, lashMat);
  lashMesh.name = 'eyelashes';
  lashMesh.bind(skeleton);
  lashMesh.updateMorphTargets();
  rootGroup.add(lashMesh);

  // 6. Build Real Sculpted Teeth (visible when jaw opens or smiles!)
  const teethPart = extractPartGeometry(assets, evalState.positions, assets.parts.teeth, false);
  const teethMat = new THREE.MeshStandardMaterial({
    color: '#F3EFE6',
    roughness: 0.35,
    metalness: 0.0,
  });
  const teethMesh = new THREE.SkinnedMesh(teethPart.geometry, teethMat);
  teethMesh.name = 'teeth';
  teethMesh.bind(skeleton);
  rootGroup.add(teethMesh);

  // 7. Attach Stylized Hair Library ONLY if no real MakeHuman Community hair .mhclo is equipped
  const hasEquippedMhHair = equippedMhAssets.some((a) => a.slot === 'hair');
  const headBone = bonesMap.Head;
  if (headBone && !hasEquippedMhHair) {
    const skullPivot = new THREE.Group();
    skullPivot.name = 'HairCraniumAnchor';
    // Position pivot at exact morphed cranium center relative to Head bone
    skullPivot.position.set(
      evalState.craniumCenterWorld[0] - evalState.headBoneWorld[0],
      evalState.craniumCenterWorld[1] - evalState.headBoneWorld[1],
      evalState.craniumCenterWorld[2] - evalState.headBoneWorld[2]
    );
    // Scale hair subtly to match exact X/Y/Z cranium ellipsoid of the morphed MakeHuman skull
    const baseHairR = evalState.craniumRadiusY;
    const sx = clamp(evalState.craniumRadiusX / (baseHairR * 0.78), 0.84, 1.24);
    const sz = clamp(evalState.craniumRadiusZ / (baseHairR * 0.90), 0.84, 1.24);
    skullPivot.scale.set(sx, 1.0, sz);

    const hairGroup = buildStylizedHairGroup(
      baseHairR,
      mp,
      preset,
      uniforms,
      lighting,
      hairOutlineMat,
      styledMeshes,
      outlineMeshes
    );
    skullPivot.add(hairGroup);
    headBone.add(skullPivot);
  }

  // 7b. Attach real MakeHuman Community .mhclo clothes & hairstyles fitted 1:1 to morphed mesh + 53-bone skeleton
  for (const eq of equippedMhAssets) {
    try {
      const clothMesh = buildFittedMhCloSkinnedMesh(
        eq,
        assets,
        evalState,
        skeleton,
        preset,
        uniforms,
        lighting,
        styledMeshes,
        outlineMeshes
      );
      rootGroup.add(clothMesh);
      const outMesh = clothMesh.userData.outlineMesh as THREE.Mesh | undefined;
      if (outMesh) {
        rootGroup.add(outMesh);
      }
    } catch (err) {
      console.warn(`Falha ao encaixar asset MakeHuman #${eq.nid}:`, err);
    }
  }

  // 8. Real-time GPU Facial Expression Driver (drives MakeHuman sculpted morph targets!)
  const applyExpressions = (expr: FacialExpressionWeights) => {
    const weights: Record<string, number> = {
      blink: clamp(expr.blink || 0, 0, 1),
      jaw_open: clamp(expr.jaw_open || 0, 0, 1),
      smile: clamp(expr.smile || 0, 0, 1),
      frown_anger: clamp(expr.frown_anger || 0, 0, 1),
      surprise: clamp(expr.surprise || 0, 0, 1),
      sneer: clamp(expr.sneer || 0, 0, 1),
    };

    const setInf = (mesh: THREE.SkinnedMesh, dict: Record<string, number>) => {
      const inf = mesh.morphTargetInfluences;
      if (!inf) return;
      for (const [k, val] of Object.entries(weights)) {
        const idx = dict[k];
        if (idx !== undefined && idx < inf.length) {
          inf[idx] = val;
        }
      }
    };

    setInf(bodyMesh, bodyMorphDict);
    setInf(bodyOutline, bodyMorphDict);
    setInf(lashMesh, lashMorphDict);
  };

  applyExpressions(initialExpressions);

  let triangleCount = 0;
  rootGroup.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      const idx = m.geometry.index;
      const pos = m.geometry.attributes.position;
      triangleCount += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
    }
  });

  return {
    rootGroup,
    skeleton,
    bonesMap,
    styledMeshes,
    outlineMeshes,
    sculptableParts,
    applyExpressions,
    totalHeight: evalState.totalHeight,
    triangleCount: Math.round(triangleCount),
    boneCount: bonesList.length,
    resolvedMorphology: mp,
    resolvedStyleFamily: styleFamily,
    isMakeHumanRig: true,
    sourceLicense: assets.license,
  };
}
