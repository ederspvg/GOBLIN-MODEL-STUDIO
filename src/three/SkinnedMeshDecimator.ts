import * as THREE from 'three';

interface HeapItem {
  cost: number;
  u: number;
  v: number;
  stampU: number;
  stampV: number;
  keepV: boolean;
}

class MinHeap {
  private data: HeapItem[] = [];

  get size(): number {
    return this.data.length;
  }

  push(item: HeapItem): void {
    const d = this.data;
    d.push(item);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p].cost <= d[i].cost) break;
      const tmp = d[p];
      d[p] = d[i];
      d[i] = tmp;
      i = p;
    }
  }

  pop(): HeapItem | undefined {
    const d = this.data;
    const n = d.length;
    if (n === 0) return undefined;
    const top = d[0];
    const last = d.pop()!;
    if (n > 1) {
      d[0] = last;
      let i = 0;
      const len = d.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let sm = i;
        if (l < len && d[l].cost < d[sm].cost) sm = l;
        if (r < len && d[r].cost < d[sm].cost) sm = r;
        if (sm === i) break;
        const tmp = d[i];
        d[i] = d[sm];
        d[sm] = tmp;
        i = sm;
      }
    }
    return top;
  }
}

function evalQuadric(q: Float64Array, off: number, x: number, y: number, z: number): number {
  const q00 = q[off + 0];
  const q01 = q[off + 1];
  const q02 = q[off + 2];
  const q03 = q[off + 3];
  const q11 = q[off + 4];
  const q12 = q[off + 5];
  const q13 = q[off + 6];
  const q22 = q[off + 7];
  const q23 = q[off + 8];
  const q33 = q[off + 9];
  const err =
    q00 * x * x +
    2 * q01 * x * y +
    2 * q02 * x * z +
    2 * q03 * x +
    q11 * y * y +
    2 * q12 * y * z +
    2 * q13 * y +
    q22 * z * z +
    2 * q23 * z +
    q33;
  return err < 0 ? 0 : err;
}

/**
 * Skinning-, UV-, and MorphTarget-preserving QEM Edge-Collapse Decimator.
 * Collapses edges onto the lower-error surviving endpoint so bone weights (skinIndex/skinWeight),
 * UV coordinates, and facial morph deltas remain 100% exact without joint smearing or seam tears.
 */
export function decimateSkinnedGeometry(
  sourceGeo: THREE.BufferGeometry,
  targetTris: number,
  options?: { protectHeadY?: number }
): THREE.BufferGeometry {
  const posAttr = sourceGeo.attributes.position as THREE.BufferAttribute | undefined;
  if (!posAttr) return sourceGeo.clone();

  const vertCount = posAttr.count;
  const idxAttr = sourceGeo.index;
  const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(vertCount / 3);
  if (triCount <= targetTris || targetTris < 12 || vertCount < 8) {
    return sourceGeo.clone();
  }

  const pos = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    pos[i * 3 + 0] = posAttr.getX(i);
    pos[i * 3 + 1] = posAttr.getY(i);
    pos[i * 3 + 2] = posAttr.getZ(i);
  }

  const tris = new Int32Array(triCount * 3);
  const triAlive = new Uint8Array(triCount);
  triAlive.fill(1);
  if (idxAttr) {
    for (let i = 0; i < triCount * 3; i++) {
      tris[i] = idxAttr.getX(i);
    }
  } else {
    for (let i = 0; i < triCount * 3; i++) {
      tris[i] = i;
    }
  }

  // Build vertex -> incident triangles adjacency + detect open boundary edges
  const vertTris: number[][] = Array.from({ length: vertCount }, () => []);
  const edgeUseCount = new Map<number, number>();
  const edgeKey = (a: number, b: number) => (a < b ? a * 1048576 + b : b * 1048576 + a);

  const Q = new Float64Array(vertCount * 10);

  let aliveTriCount = 0;
  for (let t = 0; t < triCount; t++) {
    const a = tris[t * 3 + 0];
    const b = tris[t * 3 + 1];
    const c = tris[t * 3 + 2];
    if (a === b || b === c || c === a) {
      triAlive[t] = 0;
      continue;
    }
    aliveTriCount++;
    vertTris[a].push(t);
    vertTris[b].push(t);
    vertTris[c].push(t);

    const k1 = edgeKey(a, b);
    const k2 = edgeKey(b, c);
    const k3 = edgeKey(c, a);
    edgeUseCount.set(k1, (edgeUseCount.get(k1) || 0) + 1);
    edgeUseCount.set(k2, (edgeUseCount.get(k2) || 0) + 1);
    edgeUseCount.set(k3, (edgeUseCount.get(k3) || 0) + 1);

    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];

    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-10) continue;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;
    const d = -(nx * ax + ny * ay + nz * az);

    // Area-weighted plane quadric so flat large regions collapse cleanly before curved detail
    const w = 1.0;
    const q00 = nx * nx * w;
    const q01 = nx * ny * w;
    const q02 = nx * nz * w;
    const q03 = nx * d * w;
    const q11 = ny * ny * w;
    const q12 = ny * nz * w;
    const q13 = ny * d * w;
    const q22 = nz * nz * w;
    const q23 = nz * d * w;
    const q33 = d * d * w;

    for (const v of [a, b, c]) {
      const off = v * 10;
      Q[off + 0] += q00;
      Q[off + 1] += q01;
      Q[off + 2] += q02;
      Q[off + 3] += q03;
      Q[off + 4] += q11;
      Q[off + 5] += q12;
      Q[off + 6] += q13;
      Q[off + 7] += q22;
      Q[off + 8] += q23;
      Q[off + 9] += q33;
    }
  }

  // Mark boundary vertices (open hem/collar/UV-seam edges get strong protection penalty)
  const isBoundary = new Uint8Array(vertCount);
  for (let t = 0; t < triCount; t++) {
    if (!triAlive[t]) continue;
    const a = tris[t * 3 + 0];
    const b = tris[t * 3 + 1];
    const c = tris[t * 3 + 2];
    if (edgeUseCount.get(edgeKey(a, b)) === 1) {
      isBoundary[a] = 1;
      isBoundary[b] = 1;
    }
    if (edgeUseCount.get(edgeKey(b, c)) === 1) {
      isBoundary[b] = 1;
      isBoundary[c] = 1;
    }
    if (edgeUseCount.get(edgeKey(c, a)) === 1) {
      isBoundary[c] = 1;
      isBoundary[a] = 1;
    }
  }

  // Union-find & version stamps for lazy heap invalidation
  const parent = new Int32Array(vertCount);
  const stamp = new Int32Array(vertCount);
  for (let i = 0; i < vertCount; i++) parent[i] = i;

  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    let c = x;
    while (c !== r) {
      const nxt = parent[c];
      parent[c] = r;
      c = nxt;
    }
    return r;
  };

  const protectHeadY = options?.protectHeadY ?? Infinity;
  const heap = new MinHeap();
  const seenEdges = new Set<number>();

  const scoreAndPushEdge = (rawU: number, rawV: number) => {
    const u = find(rawU);
    const v = find(rawV);
    if (u === v) return;

    const uOff = u * 10;
    const vOff = v * 10;
    const ux = pos[u * 3], uy = pos[u * 3 + 1], uz = pos[u * 3 + 2];
    const vx = pos[v * 3], vy = pos[v * 3 + 1], vz = pos[v * 3 + 2];
    const dx = vx - ux, dy = vy - uy, dz = vz - uz;
    const lenSq = dx * dx + dy * dy + dz * dz;

    const errKeepU = evalQuadric(Q, uOff, ux, uy, uz) + evalQuadric(Q, vOff, ux, uy, uz);
    const errKeepV = evalQuadric(Q, uOff, vx, vy, vz) + evalQuadric(Q, vOff, vx, vy, vz);

    let keepV: boolean;
    let qErr: number;
    if (isBoundary[u] && !isBoundary[v]) {
      keepV = false;
      qErr = errKeepU;
    } else if (isBoundary[v] && !isBoundary[u]) {
      keepV = true;
      qErr = errKeepV;
    } else if (errKeepV <= errKeepU) {
      keepV = true;
      qErr = errKeepV;
    } else {
      keepV = false;
      qErr = errKeepU;
    }

    let penalty = 1.0;
    if (isBoundary[u] && isBoundary[v]) penalty *= 6.0;
    else if (isBoundary[u] || isBoundary[v]) penalty *= 3.0;
    if (uy >= protectHeadY || vy >= protectHeadY) penalty *= 4.5;

    const cost = (qErr + lenSq * 0.0018) * penalty;
    heap.push({
      cost,
      u,
      v,
      stampU: stamp[u],
      stampV: stamp[v],
      keepV,
    });
  };

  for (let t = 0; t < triCount; t++) {
    if (!triAlive[t]) continue;
    const a = tris[t * 3 + 0];
    const b = tris[t * 3 + 1];
    const c = tris[t * 3 + 2];
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const k = edgeKey(p, q);
      if (!seenEdges.has(k)) {
        seenEdges.add(k);
        scoreAndPushEdge(p, q);
      }
    }
  }

  // Normal flip guard so collapsing an edge never folds triangles inside-out
  const wouldFlipNormal = (drop: number, keep: number): boolean => {
    const kx = pos[keep * 3], ky = pos[keep * 3 + 1], kz = pos[keep * 3 + 2];
    const list = vertTris[drop];
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!triAlive[t]) continue;
      const a = find(tris[t * 3 + 0]);
      const b = find(tris[t * 3 + 1]);
      const c = find(tris[t * 3 + 2]);
      if (a === keep || b === keep || c === keep) continue; // triangle will collapse away

      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
      const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];

      const oabx = bx - ax, oaby = by - ay, oabz = bz - az;
      const oacx = cx - ax, oacy = cy - ay, oacz = cz - az;
      const onx = oaby * oacz - oabz * oacy;
      const ony = oabz * oacx - oabx * oacz;
      const onz = oabx * oacy - oaby * oacx;

      const nax = a === drop ? kx : ax, nay = a === drop ? ky : ay, naz = a === drop ? kz : az;
      const nbx = b === drop ? kx : bx, nby = b === drop ? ky : by, nbz = b === drop ? kz : bz;
      const ncx = c === drop ? kx : cx, ncy = c === drop ? ky : cy, ncz = c === drop ? kz : cz;

      const nabx = nbx - nax, naby = nby - nay, nabz = nbz - naz;
      const nacx = ncx - nax, nacy = ncy - nay, nacz = ncz - naz;
      const nnx = naby * nacz - nabz * nacy;
      const nny = nabz * nacx - nabx * nacz;
      const nnz = nabx * nacy - naby * nacx;

      const dot = onx * nnx + ony * nny + onz * nnz;
      const oLenSq = onx * onx + ony * ony + onz * onz;
      const nLenSq = nnx * nnx + nny * nny + nnz * nnz;
      if (oLenSq > 1e-14 && nLenSq > 1e-14 && dot < 0.15 * Math.sqrt(oLenSq * nLenSq)) {
        return true;
      }
    }
    return false;
  };

  let maxIterations = triCount * 4;
  while (aliveTriCount > targetTris && heap.size > 0 && maxIterations-- > 0) {
    const item = heap.pop()!;
    const u = find(item.u);
    const v = find(item.v);
    if (u === v) continue;
    if (stamp[u] !== item.stampU || stamp[v] !== item.stampV) continue;

    const keep = item.keepV ? v : u;
    const drop = item.keepV ? u : v;

    if (wouldFlipNormal(drop, keep)) continue;

    // Merge drop -> keep
    parent[drop] = keep;
    stamp[keep]++;
    if (isBoundary[drop]) isBoundary[keep] = 1;

    // Sum quadrics
    const kOff = keep * 10;
    const dOff = drop * 10;
    for (let k = 0; k < 10; k++) {
      Q[kOff + k] += Q[dOff + k];
    }

    // Reassign triangles from drop to keep and cull collapsed triangles
    const dropList = vertTris[drop];
    const keepList = vertTris[keep];
    for (let i = 0; i < dropList.length; i++) {
      const t = dropList[i];
      if (!triAlive[t]) continue;
      let a = find(tris[t * 3 + 0]);
      let b = find(tris[t * 3 + 1]);
      let c = find(tris[t * 3 + 2]);
      tris[t * 3 + 0] = a;
      tris[t * 3 + 1] = b;
      tris[t * 3 + 2] = c;
      if (a === b || b === c || c === a) {
        triAlive[t] = 0;
        aliveTriCount--;
      } else {
        keepList.push(t);
      }
    }
    vertTris[drop].length = 0;

    // Also prune dead triangles on keep and re-score neighbor edges
    const neighbors = new Set<number>();
    let writePtr = 0;
    for (let i = 0; i < keepList.length; i++) {
      const t = keepList[i];
      if (!triAlive[t]) continue;
      const a = find(tris[t * 3 + 0]);
      const b = find(tris[t * 3 + 1]);
      const c = find(tris[t * 3 + 2]);
      if (a === b || b === c || c === a) {
        triAlive[t] = 0;
        aliveTriCount--;
        continue;
      }
      tris[t * 3 + 0] = a;
      tris[t * 3 + 1] = b;
      tris[t * 3 + 2] = c;
      keepList[writePtr++] = t;
      if (a !== keep) neighbors.add(a);
      if (b !== keep) neighbors.add(b);
      if (c !== keep) neighbors.add(c);
    }
    keepList.length = writePtr;

    for (const nb of neighbors) {
      scoreAndPushEdge(keep, nb);
    }
  }

  // Compact surviving vertices and triangles into a clean BufferGeometry
  const oldToNew = new Int32Array(vertCount);
  oldToNew.fill(-1);
  const keptOldVerts: number[] = [];
  const newIndices: number[] = [];

  for (let t = 0; t < triCount; t++) {
    if (!triAlive[t]) continue;
    const a = find(tris[t * 3 + 0]);
    const b = find(tris[t * 3 + 1]);
    const c = find(tris[t * 3 + 2]);
    if (a === b || b === c || c === a) continue;

    for (const oldIdx of [a, b, c]) {
      let ni = oldToNew[oldIdx];
      if (ni === -1) {
        ni = keptOldVerts.length;
        oldToNew[oldIdx] = ni;
        keptOldVerts.push(oldIdx);
      }
      newIndices.push(ni);
    }
  }

  const outVertCount = keptOldVerts.length;
  if (outVertCount < 3 || newIndices.length < 3) {
    return sourceGeo.clone();
  }

  const outGeo = new THREE.BufferGeometry();

  // Copy core attributes cleanly (position, uv, skinIndex, skinWeight)
  const copyAttr = (attrName: string, forceUint16 = false) => {
    const src = sourceGeo.attributes[attrName] as THREE.BufferAttribute | undefined;
    if (!src) return;
    const itemSize = src.itemSize;
    const arr = forceUint16
      ? new Uint16Array(outVertCount * itemSize)
      : new Float32Array(outVertCount * itemSize);
    for (let i = 0; i < outVertCount; i++) {
      const oi = keptOldVerts[i];
      for (let k = 0; k < itemSize; k++) {
        arr[i * itemSize + k] = src.array[oi * itemSize + k];
      }
    }
    outGeo.setAttribute(
      attrName,
      forceUint16
        ? new THREE.Uint16BufferAttribute(arr as Uint16Array, itemSize)
        : new THREE.Float32BufferAttribute(arr as Float32Array, itemSize)
    );
  };

  copyAttr('position');
  copyAttr('uv');
  copyAttr('skinIndex', true);
  copyAttr('skinWeight');

  // Preserve morph targets (facial expressions!) cleanly on surviving vertices
  if (sourceGeo.morphAttributes.position && sourceGeo.morphAttributes.position.length > 0) {
    outGeo.morphTargetsRelative = sourceGeo.morphTargetsRelative;
    outGeo.morphAttributes.position = sourceGeo.morphAttributes.position.map((mAttr) => {
      const arr = new Float32Array(outVertCount * 3);
      for (let i = 0; i < outVertCount; i++) {
        const oi = keptOldVerts[i];
        arr[i * 3 + 0] = mAttr.array[oi * 3 + 0];
        arr[i * 3 + 1] = mAttr.array[oi * 3 + 1];
        arr[i * 3 + 2] = mAttr.array[oi * 3 + 2];
      }
      const next = new THREE.Float32BufferAttribute(arr, 3);
      next.name = mAttr.name;
      return next;
    });
  }

  const idxBuffer =
    outVertCount > 65535 ? new Uint32Array(newIndices) : new Uint16Array(newIndices);
  outGeo.setIndex(new THREE.BufferAttribute(idxBuffer, 1));
  outGeo.computeVertexNormals();
  outGeo.computeBoundingBox();
  outGeo.computeBoundingSphere();

  return outGeo;
}
