import * as THREE from 'three';
import type { ShaderPresetRecord, ShaderUniformsConfig } from '../types/character';
import type { EvaluatedMakeHumanState, MakeHumanAssetData } from './MakeHumanLoader';
import {
  createOutlineMaterial,
  createStylizedMaterial,
  type ViewportLightingConfig,
} from './ShadersGLSL';

export type MakeHumanSlot =
  | 'hair'
  | 'eyebrows'
  | 'top'
  | 'outerwear'
  | 'bottom'
  | 'full_outfit'
  | 'footwear'
  | 'hat'
  | 'gloves'
  | 'facial_hair'
  | 'underwear'
  | 'accessory';

export type MakeHumanBasemesh = 'hm09' | 'hm08' | 'unknown';

export interface MakeHumanFileHashes {
  mhclo: string;
  obj: string;
  mhmat: string | null;
  diffuse: string | null;
}

export interface MakeHumanAssetSourceUrls {
  pageUrl: string;
  mhcloUrl: string;
  objUrl: string;
  mhmatUrl: string;
  diffuseUrl: string;
  thumbUrl: string;
  renderUrl: string;
}

export interface SourceMeshStats {
  vertexCount: number;
  faceCount: number;
  triCount: number;
  edgeCount: number;
  bbox: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  medianEdgeLength: number;
  maxEdgeLength: number;
  longEdgeRatioPct: number;
  maxToMedianRatio: number;
  isSuspiciousSourceMesh: boolean;
  suspiciousReasons: string[];
}

export type TargetFitStatus = 'encaixe_ok' | 'distorcao_visivel';

export interface FittedAssetReport {
  nid: number;
  title: string;
  slot: MakeHumanSlot;
  status: TargetFitStatus;
  severity: 'ok' | 'warning' | 'severe';
  reasons: string[];
  fittedBbox: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  fittedMedianEdgeM: number;
  fittedMaxEdgeM: number;
  fittedLongEdgePct: number;
  fittedMaxToMedian: number;
  penetrationPct: number;
  degenerateTriPct: number;
  outOfBoundsMeters: number;
  outOfRangeBindings: number;
  sourceSuspicious: boolean;
}

export interface ParsedMhCloAsset {
  cacheSchemaVersion?: number;
  nid: number;
  title: string;
  slot: MakeHumanSlot;
  rawCategory?: string;
  author?: string;
  license: string;
  basemesh?: MakeHumanBasemesh;
  rawBasemesh?: string;
  sourceUrls?: MakeHumanAssetSourceUrls;
  fileHashes?: MakeHumanFileHashes;
  objVertexCount?: number;
  objFaceCount?: number;
  objTriCount?: number;
  sourceMeshStats?: SourceMeshStats;
  diffuseAvgRgb?: [number, number, number];
  diffuseAvgHex?: string;
  diffuseAvgSource?: 'png_pixels' | 'mhmat_diffuse_color' | 'fallback';
  zDepth: number;
  xScale: [number, number, number];
  yScale: [number, number, number];
  zScale: [number, number, number];
  bindings: number[];
  bindingCount: number;
  faceClothVertIdx: number[];
  uvs: number[];
  indices: number[];
  deleteVerts: number[];
  diffuseColorHex: string;
  hasDiffuseTexture: boolean;
  textureProxyUrl: string | null;
  hasAlpha: boolean;
}

export interface EquippedMakeHumanAsset {
  nid: number;
  title: string;
  slot: MakeHumanSlot;
  license: string;
  thumbProxyUrl: string;
  tintHex: string;
  useOriginalTexture: boolean;
  parsed: ParsedMhCloAsset;
}

const parsedAssetCache = new Map<number, ParsedMhCloAsset>();
const textureCache = new Map<string, THREE.Texture>();

export async function fetchParsedMhCloAsset(nid: number): Promise<ParsedMhCloAsset> {
  const cached = parsedAssetCache.get(nid);
  if (cached && cached.sourceMeshStats) return cached;
  const res = await fetch(`/api/makehuman-assets/mesh/${nid}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Falha ao baixar malha MakeHuman #${nid}`);
  }
  parsedAssetCache.set(nid, data as ParsedMhCloAsset);
  return data as ParsedMhCloAsset;
}

function getOrLoadMhTexture(url: string): THREE.Texture {
  const existing = textureCache.get(url);
  if (existing) return existing;
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = THREE.RepeatWrapping;
    loaded.wrapT = THREE.RepeatWrapping;
    loaded.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(url, tex);
  return tex;
}

function safeBaseIdx(v: number, maxVerts: number): number {
  if (v < 0) return 0;
  if (v >= maxVerts) return maxVerts - 1;
  return v;
}

/**
 * Computes fast vertex normals for the active morphed MakeHuman base body
 * so we can measure whether fitted garment vertices clip inside the body.
 */
function computeBaseBodyNormals(
  basePos: Float32Array,
  bodyIndices: Uint16Array | Uint32Array,
  vertexCount: number
): Float32Array {
  const norms = new Float32Array(vertexCount * 3);
  for (let t = 0; t + 2 < bodyIndices.length; t += 3) {
    const ia = bodyIndices[t] * 3;
    const ib = bodyIndices[t + 1] * 3;
    const ic = bodyIndices[t + 2] * 3;
    const abx = basePos[ib] - basePos[ia];
    const aby = basePos[ib + 1] - basePos[ia + 1];
    const abz = basePos[ib + 2] - basePos[ia + 2];
    const acx = basePos[ic] - basePos[ia];
    const acy = basePos[ic + 1] - basePos[ia + 1];
    const acz = basePos[ic + 2] - basePos[ia + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    norms[ia] += nx;
    norms[ia + 1] += ny;
    norms[ia + 2] += nz;
    norms[ib] += nx;
    norms[ib + 1] += ny;
    norms[ib + 2] += nz;
    norms[ic] += nx;
    norms[ic + 1] += ny;
    norms[ic + 2] += nz;
  }
  for (let i = 0; i < vertexCount; i++) {
    const o = i * 3;
    const len = Math.hypot(norms[o], norms[o + 1], norms[o + 2]);
    if (len > 1e-6) {
      norms[o] /= len;
      norms[o + 1] /= len;
      norms[o + 2] /= len;
    }
  }
  return norms;
}

/**
 * Fits a real MakeHuman Community .mhclo + .obj clothing, hair, beard, or accessory asset
 * onto the active morphed 19,158-vertex MakeHuman base mesh using MakeHuman's exact barycentric
 * attachment algorithm, interpolates exact 53-bone skin weights, applies layer micro-offset,
 * evaluates real post-fit geometry diagnostics (stretch, collapse, penetration, bbox overshoot),
 * and attaches a toggleable alert wireframe highlight if visible distortion is detected.
 */
export function buildFittedMhCloSkinnedMesh(
  equipped: EquippedMakeHumanAsset,
  mhAssets: MakeHumanAssetData,
  evalState: EvaluatedMakeHumanState,
  skeleton: THREE.Skeleton,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  lighting: ViewportLightingConfig,
  styledMeshes: Array<{ mesh: THREE.Mesh; baseHex: string; slotTag: string }>,
  outlineMeshes: THREE.Mesh[]
): { mesh: THREE.SkinnedMesh; report: FittedAssetReport } {
  const parsed = equipped.parsed;
  const basePos = evalState.positions;
  const maxBaseV = mhAssets.vertexCount;

  // 1. Compute dynamic MakeHuman x/y/z scale factors on the morphed base mesh
  const measureAxisScale = (spec: [number, number, number], axis: 0 | 1 | 2): number => {
    const a = safeBaseIdx(spec[0], maxBaseV) * 3 + axis;
    const b = safeBaseIdx(spec[1], maxBaseV) * 3 + axis;
    const dist = Math.abs(basePos[b] - basePos[a]);
    const ref = Math.max(0.001, spec[2]);
    const ratio = dist / ref;
    return Number.isFinite(ratio) ? Math.max(0.45, Math.min(2.2, ratio)) : 1.0;
  };

  const sx = measureAxisScale(parsed.xScale, 0);
  const sy = measureAxisScale(parsed.yScale, 1);
  const sz = measureAxisScale(parsed.zScale, 2);

  // Compute active morphed body bbox & vertex normals for live post-fit distortion diagnostics
  let bodyMinX = Infinity;
  let bodyMinY = Infinity;
  let bodyMinZ = Infinity;
  let bodyMaxX = -Infinity;
  let bodyMaxY = -Infinity;
  let bodyMaxZ = -Infinity;
  for (let i = 0; i < mhAssets.parts.body.length; i++) {
    const vi = mhAssets.parts.body[i] * 3;
    const x = basePos[vi];
    const y = basePos[vi + 1];
    const z = basePos[vi + 2];
    if (x < bodyMinX) bodyMinX = x;
    if (x > bodyMaxX) bodyMaxX = x;
    if (y < bodyMinY) bodyMinY = y;
    if (y > bodyMaxY) bodyMaxY = y;
    if (z < bodyMinZ) bodyMinZ = z;
    if (z > bodyMaxZ) bodyMaxZ = z;
  }
  const baseNormals = computeBaseBodyNormals(basePos, mhAssets.parts.body, maxBaseV);
  const deleteVertSet = new Set<number>(parsed.deleteVerts || []);

  // 2. Evaluate morphed cloth vertex positions + interpolated 53-bone skin weights
  const clothCount = parsed.bindingCount;
  const clothPos = new Float32Array(clothCount * 3);
  const clothSkinIdx = new Uint16Array(clothCount * 4);
  const clothSkinW = new Float32Array(clothCount * 4);

  const bArr = parsed.bindings;
  const baseSkinIdx = mhAssets.skinIndices;
  const baseSkinW = mhAssets.skinWeights;

  const weightAccum = new Map<number, number>();
  let outOfRangeBindings = 0;
  let checkedPenetrationVerts = 0;
  let penetratingVerts = 0;
  const isEyebrows = equipped.slot === 'eyebrows';
  const headBoneIdx = Math.max(
    0,
    mhAssets.bones.findIndex((b) => b.name === 'Head')
  );
  const checkPenetration =
    equipped.slot !== 'hair' &&
    equipped.slot !== 'eyebrows' &&
    equipped.slot !== 'accessory' &&
    equipped.slot !== 'hat' &&
    !parsed.hasAlpha;

  for (let i = 0; i < clothCount; i++) {
    const o = i * 9;
    const rawV0 = bArr[o + 0];
    const rawV1 = bArr[o + 1];
    const rawV2 = bArr[o + 2];
    if (
      rawV0 < 0 ||
      rawV1 < 0 ||
      rawV2 < 0 ||
      rawV0 >= maxBaseV ||
      rawV1 >= maxBaseV ||
      rawV2 >= maxBaseV
    ) {
      outOfRangeBindings++;
    }
    const v0 = safeBaseIdx(rawV0, maxBaseV);
    const v1 = safeBaseIdx(rawV1, maxBaseV);
    const v2 = safeBaseIdx(rawV2, maxBaseV);
    const w0 = bArr[o + 3];
    const w1 = bArr[o + 4];
    const w2 = bArr[o + 5];
    const dx = bArr[o + 6] * sx;
    const dy = bArr[o + 7] * sy;
    const dz = bArr[o + 8] * sz;

    const p0 = v0 * 3;
    const p1 = v1 * 3;
    const p2 = v2 * 3;

    const anchorX = basePos[p0] * w0 + basePos[p1] * w1 + basePos[p2] * w2;
    const anchorY = basePos[p0 + 1] * w0 + basePos[p1 + 1] * w1 + basePos[p2 + 1] * w2;
    const anchorZ = basePos[p0 + 2] * w0 + basePos[p1 + 2] * w1 + basePos[p2 + 2] * w2;

    clothPos[i * 3 + 0] = anchorX + dx;
    clothPos[i * 3 + 1] = anchorY + dy;
    clothPos[i * 3 + 2] = anchorZ + dz;

    // Measure inward body penetration against non-masked body surface
    if (
      checkPenetration &&
      !deleteVertSet.has(v0) &&
      !deleteVertSet.has(v1) &&
      !deleteVertSet.has(v2)
    ) {
      const nx = baseNormals[p0] * w0 + baseNormals[p1] * w1 + baseNormals[p2] * w2;
      const ny = baseNormals[p0 + 1] * w0 + baseNormals[p1 + 1] * w1 + baseNormals[p2 + 1] * w2;
      const nz = baseNormals[p0 + 2] * w0 + baseNormals[p1 + 2] * w1 + baseNormals[p2 + 2] * w2;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 0.25) {
        checkedPenetrationVerts++;
        const signedDist = (dx * nx + dy * ny + dz * nz) / nLen;
        if (signedDist < -0.012) {
          penetratingVerts++;
        }
      }
    }

    if (isEyebrows) {
      // Eyebrows bind strictly to Head bone (weight 1.0) inside the same shared skeleton
      clothSkinIdx[i * 4 + 0] = headBoneIdx;
      clothSkinW[i * 4 + 0] = 1.0;
    } else {
      // Interpolate top-4 bone weights from (v0, v1, v2)
      weightAccum.clear();
      const triple: Array<[number, number]> = [
        [v0, Math.max(0.001, Math.abs(w0))],
        [v1, Math.max(0.001, Math.abs(w1))],
        [v2, Math.max(0.001, Math.abs(w2))],
      ];
      for (const [bv, bw] of triple) {
        const sOff = bv * 4;
        for (let k = 0; k < 4; k++) {
          const wByte = baseSkinW[sOff + k];
          if (wByte === 0) continue;
          const bIdx = baseSkinIdx[sOff + k];
          weightAccum.set(bIdx, (weightAccum.get(bIdx) || 0) + (wByte / 255) * bw);
        }
      }

      const sorted = [...weightAccum.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = sorted.reduce((acc, p) => acc + p[1], 0);
      if (sum > 0.0001) {
        for (let k = 0; k < sorted.length; k++) {
          clothSkinIdx[i * 4 + k] = sorted[k][0];
          clothSkinW[i * 4 + k] = sorted[k][1] / sum;
        }
      } else {
        clothSkinIdx[i * 4] = 1; // Hips fallback
        clothSkinW[i * 4] = 1;
      }
    }
  }

  // 3. Expand into UV-split render buffers
  const renderCount = parsed.faceClothVertIdx.length;
  const rPos = new Float32Array(renderCount * 3);
  const rSkinIdx = new Uint16Array(renderCount * 4);
  const rSkinW = new Float32Array(renderCount * 4);
  const rUvs = new Float32Array(parsed.uvs);

  for (let r = 0; r < renderCount; r++) {
    const ci = parsed.faceClothVertIdx[r];
    rPos[r * 3 + 0] = clothPos[ci * 3 + 0];
    rPos[r * 3 + 1] = clothPos[ci * 3 + 1];
    rPos[r * 3 + 2] = clothPos[ci * 3 + 2];
    rSkinIdx[r * 4 + 0] = clothSkinIdx[ci * 4 + 0];
    rSkinIdx[r * 4 + 1] = clothSkinIdx[ci * 4 + 1];
    rSkinIdx[r * 4 + 2] = clothSkinIdx[ci * 4 + 2];
    rSkinIdx[r * 4 + 3] = clothSkinIdx[ci * 4 + 3];
    rSkinW[r * 4 + 0] = clothSkinW[ci * 4 + 0];
    rSkinW[r * 4 + 1] = clothSkinW[ci * 4 + 1];
    rSkinW[r * 4 + 2] = clothSkinW[ci * 4 + 2];
    rSkinW[r * 4 + 3] = clothSkinW[ci * 4 + 3];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(rUvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(rSkinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(rSkinW, 4));
  const indexArr = renderCount > 65535 ? new Uint32Array(parsed.indices) : new Uint16Array(parsed.indices);
  geo.setIndex(new THREE.BufferAttribute(indexArr, 1));
  geo.computeVertexNormals();

  // 4. Subtle z-depth outward micro-offset so layered garments never poke through skin or inner shirts!
  const layerLift =
    equipped.slot === 'outerwear'
      ? 0.0038
      : equipped.slot === 'top' || equipped.slot === 'bottom' || equipped.slot === 'full_outfit'
        ? 0.0018
        : equipped.slot === 'footwear' || equipped.slot === 'gloves'
          ? 0.0016
          : equipped.slot === 'eyebrows'
            ? 0.0008
            : 0.0006;

  if (layerLift > 0) {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setXYZ(
        i,
        posAttr.getX(i) + normAttr.getX(i) * layerLift,
        posAttr.getY(i) + normAttr.getY(i) * layerLift,
        posAttr.getZ(i) + normAttr.getZ(i) * layerLift
      );
    }
    posAttr.needsUpdate = true;
  }

  // 4b. Transfer facial expression morph targets via barycentric .mhclo bindings for eyebrows & facial_hair
  // so 3D eyebrows and beards deform in exact lockstep with the forehead/jaw during expressions!
  let attachedMorphDict: Record<string, number> | null = null;
  if (equipped.slot === 'eyebrows' || equipped.slot === 'facial_hair') {
    const scaleH = evalState.totalHeight / 1.666;
    const invQuant = 1 / mhAssets.quantScale;
    const eyeCenterY = (evalState.eyeLeftWorld[1] + evalState.eyeRightWorld[1]) * 0.5;
    const basePosAttr = geo.attributes.position as THREE.BufferAttribute;

    const exprDefs: Array<{ key: string; targetKey: string; amp: number; upperFaceOnly?: boolean }> = [
      { key: 'blink', targetKey: 'expr_blink', amp: 1.05 },
      { key: 'jaw_open', targetKey: 'expr_jaw_open', amp: 1.15 },
      { key: 'smile', targetKey: 'expr_smile', amp: 1.05 },
      { key: 'frown_anger', targetKey: 'expr_frown', amp: 1.10 },
      { key: 'brow_tension', targetKey: 'expr_frown', amp: 1.30, upperFaceOnly: true },
      { key: 'surprise', targetKey: 'expr_surprise', amp: 1.05 },
      { key: 'sneer', targetKey: 'expr_sneer', amp: 1.10 },
    ];

    const morphPositions: THREE.BufferAttribute[] = [];
    const dict: Record<string, number> = {};
    const denseDelta = new Float32Array(maxBaseV * 3);

    for (let m = 0; m < exprDefs.length; m++) {
      const def = exprDefs[m];
      denseDelta.fill(0);
      const t = mhAssets.targets[def.targetKey];
      if (t) {
        const s = invQuant * scaleH * def.amp;
        for (let i = 0; i < t.count; i++) {
          const bVi = t.indices[i];
          if (bVi >= maxBaseV) continue;
          let mask = 1.0;
          if (def.upperFaceOnly) {
            const vy = basePos[bVi * 3 + 1];
            const lo = eyeCenterY - 0.004 * scaleH;
            const hi = eyeCenterY + 0.008 * scaleH;
            const u = Math.max(0, Math.min(1, (vy - lo) / Math.max(1e-5, hi - lo)));
            mask = u * u * (3 - 2 * u);
            if (mask <= 0.001) continue;
          }
          denseDelta[bVi * 3 + 0] = t.deltas[i * 3 + 0] * s * mask;
          denseDelta[bVi * 3 + 1] = t.deltas[i * 3 + 1] * s * mask;
          denseDelta[bVi * 3 + 2] = t.deltas[i * 3 + 2] * s * mask;
        }
      }

      const arr = new Float32Array(basePosAttr.array);
      for (let r = 0; r < renderCount; r++) {
        const ci = parsed.faceClothVertIdx[r];
        const o = ci * 9;
        const v0 = safeBaseIdx(bArr[o + 0], maxBaseV);
        const v1 = safeBaseIdx(bArr[o + 1], maxBaseV);
        const v2 = safeBaseIdx(bArr[o + 2], maxBaseV);
        const w0 = bArr[o + 3];
        const w1 = bArr[o + 4];
        const w2 = bArr[o + 5];
        arr[r * 3 + 0] += denseDelta[v0 * 3 + 0] * w0 + denseDelta[v1 * 3 + 0] * w1 + denseDelta[v2 * 3 + 0] * w2;
        arr[r * 3 + 1] += denseDelta[v0 * 3 + 1] * w0 + denseDelta[v1 * 3 + 1] * w1 + denseDelta[v2 * 3 + 1] * w2;
        arr[r * 3 + 2] += denseDelta[v0 * 3 + 2] * w0 + denseDelta[v1 * 3 + 2] * w1 + denseDelta[v2 * 3 + 2] * w2;
      }

      const attr = new THREE.Float32BufferAttribute(arr, 3);
      attr.name = def.key;
      morphPositions.push(attr);
      dict[def.key] = m;
    }

    geo.morphAttributes.position = morphPositions;
    geo.morphTargetsRelative = false;
    attachedMorphDict = dict;
  }

  // 5. Evaluate live post-fit geometry diagnostics on the final fitted mesh!
  const fittedPosArr = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  let fMinX = Infinity;
  let fMinY = Infinity;
  let fMinZ = Infinity;
  let fMaxX = -Infinity;
  let fMaxY = -Infinity;
  let fMaxZ = -Infinity;
  let nonFiniteVerts = 0;

  for (let i = 0; i < renderCount; i++) {
    const x = fittedPosArr[i * 3];
    const y = fittedPosArr[i * 3 + 1];
    const z = fittedPosArr[i * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      nonFiniteVerts++;
      continue;
    }
    if (x < fMinX) fMinX = x;
    if (x > fMaxX) fMaxX = x;
    if (y < fMinY) fMinY = y;
    if (y > fMaxY) fMaxY = y;
    if (z < fMinZ) fMinZ = z;
    if (z > fMaxZ) fMaxZ = z;
  }
  if (!Number.isFinite(fMinX)) {
    fMinX = fMinY = fMinZ = fMaxX = fMaxY = fMaxZ = 0;
  }

  // Measure fitted triangle edges and collapsed/degenerate triangles
  const fittedEdges: number[] = [];
  const totalTris = Math.floor(parsed.indices.length / 3);
  let degenerateTris = 0;
  for (let t = 0; t + 2 < parsed.indices.length; t += 3) {
    const ia = parsed.indices[t] * 3;
    const ib = parsed.indices[t + 1] * 3;
    const ic = parsed.indices[t + 2] * 3;
    const ax = fittedPosArr[ia];
    const ay = fittedPosArr[ia + 1];
    const az = fittedPosArr[ia + 2];
    const bx = fittedPosArr[ib];
    const by = fittedPosArr[ib + 1];
    const bz = fittedPosArr[ib + 2];
    const cx = fittedPosArr[ic];
    const cy = fittedPosArr[ic + 1];
    const cz = fittedPosArr[ic + 2];

    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const bcx = cx - bx;
    const bcy = cy - by;
    const bcz = cz - bz;
    const cax = ax - cx;
    const cay = ay - cy;
    const caz = az - cz;

    const lab = Math.hypot(abx, aby, abz);
    const lbc = Math.hypot(bcx, bcy, bcz);
    const lca = Math.hypot(cax, cay, caz);
    if (Number.isFinite(lab)) fittedEdges.push(lab);
    if (Number.isFinite(lbc)) fittedEdges.push(lbc);
    if (Number.isFinite(lca)) fittedEdges.push(lca);

    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    const crx = aby * acz - abz * acy;
    const cry = abz * acx - abx * acz;
    const crz = abx * acy - aby * acx;
    const area = 0.5 * Math.hypot(crx, cry, crz);
    if (!Number.isFinite(area) || area < 1e-8) {
      degenerateTris++;
    }
  }

  fittedEdges.sort((a, b) => a - b);
  const fittedMedianEdgeM =
    fittedEdges.length > 0 ? fittedEdges[Math.floor(fittedEdges.length / 2)] : 0;
  const fittedMaxEdgeM = fittedEdges.length > 0 ? fittedEdges[fittedEdges.length - 1] : 0;
  let fittedOver2x = 0;
  const threshold2x = fittedMedianEdgeM * 2;
  if (threshold2x > 0) {
    for (let i = 0; i < fittedEdges.length; i++) {
      if (fittedEdges[i] > threshold2x) fittedOver2x++;
    }
  }
  const fittedLongEdgePct =
    fittedEdges.length > 0 ? (fittedOver2x / fittedEdges.length) * 100 : 0;
  const fittedMaxToMedian =
    fittedMedianEdgeM > 1e-6 ? fittedMaxEdgeM / fittedMedianEdgeM : 0;
  const degenerateTriPct = totalTris > 0 ? (degenerateTris / totalTris) * 100 : 0;
  const penetrationPct =
    checkedPenetrationVerts > 0 ? (penetratingVerts / checkedPenetrationVerts) * 100 : 0;

  // Check if fitted piece shoots far outside the morphed character's bounding envelope
  const envelopeMargin =
    equipped.slot === 'outerwear' ||
    equipped.slot === 'full_outfit' ||
    equipped.slot === 'hair' ||
    equipped.slot === 'hat' ||
    equipped.slot === 'accessory'
      ? 0.24
      : 0.16;

  const overX = Math.max(0, bodyMinX - envelopeMargin - fMinX, fMaxX - (bodyMaxX + envelopeMargin));
  const overY = Math.max(0, bodyMinY - envelopeMargin - fMinY, fMaxY - (bodyMaxY + envelopeMargin));
  const overZ = Math.max(0, bodyMinZ - envelopeMargin - fMinZ, fMaxZ - (bodyMaxZ + envelopeMargin));
  const outOfBoundsMeters = Math.max(overX, overY, overZ);

  const reasons: string[] = [];
  if (nonFiniteVerts > 0) {
    reasons.push(`${nonFiniteVerts} vértices inválidos (NaN/Inf) após projeção`);
  }
  if (outOfRangeBindings > 0) {
    reasons.push(`${outOfRangeBindings} bindings .mhclo apontam fora da malha base`);
  }
  if (outOfBoundsMeters > 0.22) {
    reasons.push(`Deslocamento anômalo fora do corpo (+${Math.round(outOfBoundsMeters * 100)} cm)`);
  }
  if (fittedMaxEdgeM > 0.22 || fittedMaxToMedian > 9.0) {
    reasons.push(
      `Malha esticada no encaixe (aresta máx ${(fittedMaxEdgeM * 100).toFixed(1)} cm · ${fittedMaxToMedian.toFixed(1)}× mediana)`
    );
  }
  if (fittedLongEdgePct > 14.0) {
    reasons.push(
      `${fittedLongEdgePct.toFixed(1)}% das arestas > 2× mediana após fit (malha irregular)`
    );
  }
  if (degenerateTriPct > 5.0) {
    reasons.push(`${degenerateTriPct.toFixed(1)}% dos triângulos colapsados/degenerados`);
  }
  if (penetrationPct > 18.0) {
    reasons.push(`Peça atravessando o corpo em ${penetrationPct.toFixed(1)}% dos vértices`);
  }

  const isSevere =
    nonFiniteVerts > 0 ||
    outOfRangeBindings > 0 ||
    outOfBoundsMeters > 0.35 ||
    fittedMaxEdgeM > 0.30 ||
    fittedMaxToMedian > 12.0 ||
    penetrationPct > 30.0 ||
    degenerateTriPct > 12.0;

  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const r4 = (v: number) => Math.round(v * 10000) / 10000;
  const report: FittedAssetReport = {
    nid: equipped.nid,
    title: equipped.title,
    slot: equipped.slot,
    status: reasons.length > 0 ? 'distorcao_visivel' : 'encaixe_ok',
    severity: reasons.length === 0 ? 'ok' : isSevere ? 'severe' : 'warning',
    reasons,
    fittedBbox: {
      min: [r3(fMinX), r3(fMinY), r3(fMinZ)],
      max: [r3(fMaxX), r3(fMaxY), r3(fMaxZ)],
      size: [r3(fMaxX - fMinX), r3(fMaxY - fMinY), r3(fMaxZ - fMinZ)],
    },
    fittedMedianEdgeM: r4(fittedMedianEdgeM),
    fittedMaxEdgeM: r4(fittedMaxEdgeM),
    fittedLongEdgePct: Math.round(fittedLongEdgePct * 100) / 100,
    fittedMaxToMedian: Math.round(fittedMaxToMedian * 100) / 100,
    penetrationPct: Math.round(penetrationPct * 100) / 100,
    degenerateTriPct: Math.round(degenerateTriPct * 100) / 100,
    outOfBoundsMeters: r3(outOfBoundsMeters),
    outOfRangeBindings,
    sourceSuspicious: Boolean(parsed.sourceMeshStats?.isSuspiciousSourceMesh),
  };

  const needsTex = Boolean(parsed.hasDiffuseTexture && parsed.textureProxyUrl);
  const tex = needsTex && parsed.textureProxyUrl ? getOrLoadMhTexture(parsed.textureProxyUrl) : null;

  const useSolidRecolor = !equipped.useOriginalTexture;
  const activeHex = useSolidRecolor || !tex ? equipped.tintHex || parsed.diffuseColorHex : '#FFFFFF';
  const mat = createStylizedMaterial(preset, uniforms, activeHex, tex, false, lighting);
  if (tex && useSolidRecolor && mat.uniforms.uAlphaCutoutOnly) {
    mat.uniforms.uAlphaCutoutOnly.value = 1.0;
  }
  mat.side = THREE.DoubleSide;

  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = `mhclo_${equipped.slot}_${equipped.nid}`;
  mesh.userData.mhNid = equipped.nid;
  mesh.userData.mhUseOriginalTexture = equipped.useOriginalTexture;
  mesh.userData.fitReport = report;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const identityBindMatrix = new THREE.Matrix4().identity();
  mesh.bind(skeleton, identityBindMatrix);
  if (attachedMorphDict) {
    mesh.updateMorphTargets();
    mesh.morphTargetDictionary = { ...attachedMorphDict };
    mesh.userData.morphDict = attachedMorphDict;
  }
  styledMeshes.push({ mesh, baseHex: activeHex, slotTag: `mhclo_${equipped.nid}` });

  // Clean stylized outline for garments (skip thick back-face hull on delicate alpha-card hair & eyebrows)
  if (!parsed.hasAlpha && equipped.slot !== 'hair' && equipped.slot !== 'eyebrows') {
    const outMat = createOutlineMaterial(uniforms, 0.20);
    const out = new THREE.SkinnedMesh(geo, outMat);
    out.name = `mhclo_outline_${equipped.nid}`;
    out.visible = uniforms.outlineThickness > 0.0005;
    out.bind(skeleton, identityBindMatrix);
    outlineMeshes.push(out);
    mesh.userData.outlineMesh = out;
  }

  // Visual distortion highlight overlay in the 3D viewport when distortion is detected (toggleable, non-blocking)
  if (report.status === 'distorcao_visivel') {
    const alertMat = new THREE.MeshBasicMaterial({
      color: report.severity === 'severe' ? '#FB7185' : '#F59E0B',
      wireframe: true,
      transparent: true,
      opacity: 0.72,
      depthTest: true,
    });
    const alertMesh = new THREE.SkinnedMesh(geo, alertMat);
    alertMesh.name = `mhclo_distortion_alert_${equipped.nid}`;
    alertMesh.userData.isDistortionAlert = true;
    alertMesh.userData.mhNid = equipped.nid;
    alertMesh.renderOrder = 15;
    alertMesh.bind(skeleton, identityBindMatrix);
    mesh.userData.distortionAlertMesh = alertMesh;
  }

  return { mesh, report };
}
