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

export interface MakeHumanAssetSourceUrls {
  pageUrl: string;
  mhcloUrl: string;
  objUrl: string;
  mhmatUrl: string;
  diffuseUrl: string;
  thumbUrl: string;
  renderUrl: string;
}

export interface ParsedMhCloAsset {
  nid: number;
  title: string;
  slot: MakeHumanSlot;
  rawCategory?: string;
  author?: string;
  license: string;
  sourceUrls?: MakeHumanAssetSourceUrls;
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
  if (cached) return cached;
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
 * Fits a real MakeHuman Community .mhclo + .obj clothing or hair asset onto the
 * morphed 19,158-vertex MakeHuman base mesh using MakeHuman's exact barycentric
 * attachment algorithm, interpolates exact 53-bone skin weights from the underlying
 * base vertices, and binds it directly to the character's Skeleton with our active
 * 2D Noir / Anime / HQ / Arcane shader & movable scene lamp!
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
): THREE.SkinnedMesh {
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

  // 2. Evaluate morphed cloth vertex positions + interpolated 53-bone skin weights
  const clothCount = parsed.bindingCount;
  const clothPos = new Float32Array(clothCount * 3);
  const clothSkinIdx = new Uint16Array(clothCount * 4);
  const clothSkinW = new Float32Array(clothCount * 4);

  const bArr = parsed.bindings;
  const baseSkinIdx = mhAssets.skinIndices;
  const baseSkinW = mhAssets.skinWeights;

  const weightAccum = new Map<number, number>();

  for (let i = 0; i < clothCount; i++) {
    const o = i * 9;
    const v0 = safeBaseIdx(bArr[o + 0], maxBaseV);
    const v1 = safeBaseIdx(bArr[o + 1], maxBaseV);
    const v2 = safeBaseIdx(bArr[o + 2], maxBaseV);
    const w0 = bArr[o + 3];
    const w1 = bArr[o + 4];
    const w2 = bArr[o + 5];
    const dx = bArr[o + 6] * sx;
    const dy = bArr[o + 7] * sy;
    const dz = bArr[o + 8] * sz;

    const p0 = v0 * 3;
    const p1 = v1 * 3;
    const p2 = v2 * 3;

    clothPos[i * 3 + 0] = basePos[p0] * w0 + basePos[p1] * w1 + basePos[p2] * w2 + dx;
    clothPos[i * 3 + 1] = basePos[p0 + 1] * w0 + basePos[p1 + 1] * w1 + basePos[p2 + 1] * w2 + dy;
    clothPos[i * 3 + 2] = basePos[p0 + 2] * w0 + basePos[p1 + 2] * w1 + basePos[p2 + 2] * w2 + dz;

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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.bind(skeleton);
  styledMeshes.push({ mesh, baseHex: activeHex, slotTag: `mhclo_${equipped.nid}` });

  // Clean stylized outline for garments (skip thick back-face hull on delicate alpha-card hair)
  if (!parsed.hasAlpha && equipped.slot !== 'hair') {
    const outMat = createOutlineMaterial(uniforms, 0.20);
    const out = new THREE.SkinnedMesh(geo, outMat);
    out.name = `mhclo_outline_${equipped.nid}`;
    out.visible = uniforms.outlineThickness > 0.0005;
    out.bind(skeleton);
    outlineMeshes.push(out);
    mesh.userData.outlineMesh = out;
  }

  return mesh;
}
