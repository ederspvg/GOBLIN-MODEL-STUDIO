import * as THREE from 'three';
import type { SculptBrushSettings, SculptDeltasMap } from '../types/character';
import type { SculptablePart } from './ParametricHuman';

export interface SculptStrokeResult {
  partKey: string;
  modified: boolean;
}

function cubicFalloff(dist: number, radius: number): number {
  if (dist >= radius) return 0;
  const x = 1 - dist / Math.max(0.0001, radius);
  return x * x * (3 - 2 * x);
}

function applyBrushToSinglePart(
  part: SculptablePart,
  hitLocal: THREE.Vector3,
  hitNormalLocal: THREE.Vector3,
  dragDeltaLocal: THREE.Vector3,
  settings: SculptBrushSettings,
  deltasOut: SculptDeltasMap
): boolean {
  const geo = part.mesh.geometry;
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const count = posAttr.count;
  const r = settings.radius;
  const rSq = r * r;
  const strength = settings.strength * 0.012;

  // Gather affected vertices first (also used for Smooth brush centroid)
  const affected: Array<{ idx: number; weight: number }> = [];
  const avgPos = new THREE.Vector3();
  let weightTotal = 0;

  for (let i = 0; i < count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const dx = vx - hitLocal.x;
    const dy = vy - hitLocal.y;
    const dz = vz - hitLocal.z;
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq < rSq) {
      const w = cubicFalloff(Math.sqrt(dSq), r);
      if (w > 0.001) {
        affected.push({ idx: i, weight: w });
        avgPos.x += vx * w;
        avgPos.y += vy * w;
        avgPos.z += vz * w;
        weightTotal += w;
      }
    }
  }

  if (affected.length === 0) return false;
  if (weightTotal > 0) {
    avgPos.divideScalar(weightTotal);
  }

  if (!deltasOut[part.partKey]) {
    deltasOut[part.partKey] = {};
  }
  const partMap = deltasOut[part.partKey];

  const base = part.basePositions;
  const maxOffset = 0.095; // keep clay deformation anatomically clean without exploding mesh

  for (const { idx, weight } of affected) {
    let vx = posAttr.getX(idx);
    let vy = posAttr.getY(idx);
    let vz = posAttr.getZ(idx);

    if (settings.mode === 'grab') {
      const k = weight * Math.min(1.0, settings.strength * 1.15);
      vx += dragDeltaLocal.x * k;
      vy += dragDeltaLocal.y * k;
      vz += dragDeltaLocal.z * k;
    } else if (settings.mode === 'inflate' || settings.mode === 'carve') {
      const sign = settings.mode === 'inflate' ? 1 : -1;
      const nx = normAttr ? normAttr.getX(idx) : hitNormalLocal.x;
      const ny = normAttr ? normAttr.getY(idx) : hitNormalLocal.y;
      const nz = normAttr ? normAttr.getZ(idx) : hitNormalLocal.z;
      const step = sign * weight * strength;
      vx += nx * step;
      vy += ny * step;
      vz += nz * step;
    } else if (settings.mode === 'crease') {
      // Pinch inward toward stroke center + carve slightly along normal (great for noir wrinkles/jawlines!)
      const nx = normAttr ? normAttr.getX(idx) : hitNormalLocal.x;
      const ny = normAttr ? normAttr.getY(idx) : hitNormalLocal.y;
      const nz = normAttr ? normAttr.getZ(idx) : hitNormalLocal.z;
      const pinch = weight * settings.strength * 0.08;
      vx = vx + (hitLocal.x - vx) * pinch - nx * weight * strength * 0.75;
      vy = vy + (hitLocal.y - vy) * pinch - ny * weight * strength * 0.75;
      vz = vz + (hitLocal.z - vz) * pinch - nz * weight * strength * 0.75;
    } else if (settings.mode === 'smooth') {
      // Relax smoothly toward local centroid + slight pull back toward base surface
      const t = weight * settings.strength * 0.22;
      vx += (avgPos.x - vx) * t;
      vy += (avgPos.y - vy) * t;
      vz += (avgPos.z - vz) * t;
    }

    // Clamp delta relative to base parametric position
    let ox = vx - base[idx * 3];
    let oy = vy - base[idx * 3 + 1];
    let oz = vz - base[idx * 3 + 2];
    const len = Math.hypot(ox, oy, oz);
    if (len > maxOffset) {
      const s = maxOffset / len;
      ox *= s;
      oy *= s;
      oz *= s;
    }

    posAttr.setXYZ(idx, base[idx * 3] + ox, base[idx * 3 + 1] + oy, base[idx * 3 + 2] + oz);

    if (len > 0.00015) {
      partMap[String(idx)] = [
        Math.round(ox * 10000) / 10000,
        Math.round(oy * 10000) / 10000,
        Math.round(oz * 10000) / 10000,
      ];
    } else {
      delete partMap[String(idx)];
    }
  }

  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return true;
}

export function applyClaySculptStroke(
  sculptableParts: Record<string, SculptablePart>,
  targetPartKey: string,
  hitLocal: THREE.Vector3,
  hitNormalLocal: THREE.Vector3,
  dragDeltaLocal: THREE.Vector3,
  settings: SculptBrushSettings,
  deltasOut: SculptDeltasMap
): SculptStrokeResult {
  const part = sculptableParts[targetPartKey];
  if (!part) return { partKey: targetPartKey, modified: false };

  let modified = applyBrushToSinglePart(
    part,
    hitLocal,
    hitNormalLocal,
    dragDeltaLocal,
    settings,
    deltasOut
  );

  // Mirror across X=0 when Symmetry X is enabled
  if (settings.symmetryX) {
    const mirroredHit = new THREE.Vector3(-hitLocal.x, hitLocal.y, hitLocal.z);
    const mirroredNorm = new THREE.Vector3(-hitNormalLocal.x, hitNormalLocal.y, hitNormalLocal.z);
    const mirroredDrag = new THREE.Vector3(-dragDeltaLocal.x, dragDeltaLocal.y, dragDeltaLocal.z);

    const mirrorKey = part.mirrorPartKey || part.partKey;
    const mirrorPart = sculptableParts[mirrorKey];
    if (mirrorPart) {
      // Avoid double-applying on the exact center line for symmetric single meshes
      if (mirrorKey !== part.partKey || Math.abs(hitLocal.x) > settings.radius * 0.25) {
        const mMod = applyBrushToSinglePart(
          mirrorPart,
          mirroredHit,
          mirroredNorm,
          mirroredDrag,
          settings,
          deltasOut
        );
        modified = modified || mMod;
      }
    }
  }

  return { partKey: targetPartKey, modified };
}

export function cloneSculptDeltas(deltas: SculptDeltasMap): SculptDeltasMap {
  const out: SculptDeltasMap = {};
  for (const [pk, verts] of Object.entries(deltas)) {
    const copy: Record<string, [number, number, number]> = {};
    for (const [k, v] of Object.entries(verts)) {
      copy[k] = [v[0], v[1], v[2]];
    }
    out[pk] = copy;
  }
  return out;
}
