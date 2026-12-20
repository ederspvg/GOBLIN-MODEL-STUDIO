import * as THREE from 'three';
import type {
  MorphologyParams,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';
import {
  createStylizedMaterial,
  type ViewportLightingConfig,
} from './ShadersGLSL';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Twist-free ribbon hair lock builder using radial-outward frame stability
 * (never flips or twists into crab-claw artifacts like Frenet frames!).
 */
export function buildTwistFreeHairRibbon(
  curvePoints: THREE.Vector3[],
  widthStart: number,
  widthMid: number,
  widthTip: number,
  thickness: number,
  steps = 10,
  crossSegs = 6
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const cols = crossSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const side = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const prevSide = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent).normalize();

    // Stable outward vector pointing away from head center (0, 0, 0)
    radial.copy(pt);
    if (radial.lengthSq() < 1e-5) radial.set(0, 1, 0);
    else radial.normalize();

    // Compute side perpendicular to both tangent and radial
    side.crossVectors(tangent, radial);
    if (side.lengthSq() < 1e-4) {
      side.copy(prevSide).addScaledVector(tangent, -prevSide.dot(tangent));
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0).cross(tangent);
    }
    side.normalize();

    // Prevent sign flip along the ribbon
    if (i > 0 && side.dot(prevSide) < 0) {
      side.negate();
    }
    prevSide.copy(side);

    outward.crossVectors(side, tangent).normalize();

    // Smooth anatomical ribbon taper: anchored root -> lush body -> crisp fine tip
    const w =
      t < 0.42
        ? lerp(widthStart, widthMid, smoothstep(0, 0.42, t))
        : lerp(widthMid, widthTip, smoothstep(0.42, 1.0, t));
    const th = thickness * (1.0 - 0.78 * t * t);

    for (let j = 0; j <= crossSegs; j++) {
      const u = j / crossSegs;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Slightly crested anime/comic ribbon cross-section
      const crest = sa > 0 ? 1.15 : 0.72;
      const px = pt.x + side.x * ca * w + outward.x * sa * th * crest;
      const py = pt.y + side.y * ca * w + outward.y * sa * th * crest;
      const pz = pt.z + side.z * ca * w + outward.z * sa * th * crest;
      positions.push(px, py, pz);
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < crossSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Close tapered tip cleanly so there is never an open hollow tube
  const tipCenterIdx = positions.length / 3;
  curve.getPointAt(1, pt);
  curve.getTangentAt(1, tangent).normalize();
  positions.push(
    pt.x + tangent.x * widthTip * 0.65,
    pt.y + tangent.y * widthTip * 0.65,
    pt.z + tangent.z * widthTip * 0.65
  );
  uvs.push(0.5, 1);
  const tipBase = steps * cols;
  for (let j = 0; j < crossSegs; j++) {
    indices.push(tipCenterIdx, tipBase + j + 1, tipBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom anatomical hairline scalp cap:
 * - Sits HIGH above the forehead hairline (ny >= 0.48 in front) — NEVER drops over eyes/brows!
 * - Arches cleanly ABOVE & BEHIND the ears so ears stay 100% visible!
 * - Sweeps down naturally to cover the occipital back & nape!
 */
function buildAnatomicalHairCapGeometry(
  rx: number,
  ry: number,
  rzFront: number,
  rzBack: number,
  sideShaveSide: -1 | 0 | 1 = 0
): THREE.BufferGeometry {
  const latSegs = 14;
  const lonSegs = 28;
  const cols = lonSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= latSegs; i++) {
    const v = i / latSegs; // 0 = top crown, 1 = hairline border
    for (let j = 0; j <= lonSegs; j++) {
      const u = j / lonSegs;
      const theta = (u - 0.5) * Math.PI * 2; // 0 = front (+Z), +-PI = back (-Z)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const absSinT = Math.abs(sinT);

      // Compute exact maximum polar angle phiMax(theta) along the natural human hairline!
      // Front forehead (cosT > 0.3): high hairline (~0.33 * PI => ny ~ +0.51, well above eyebrows!)
      // Temples / over ears (absSinT > 0.7): arches cleanly above ear (~0.40 * PI => ny ~ +0.31)
      // Back occiput/nape (cosT < -0.3): drops naturally to nape (~0.66 * PI => ny ~ -0.48)
      const frontFac = smoothstep(-0.15, 0.75, cosT);
      const backFac = smoothstep(0.10, -0.75, cosT);
      const earArch = Math.exp(-Math.pow((cosT + 0.06) / 0.34, 2)) * smoothstep(0.55, 0.95, absSinT);
      const widowsPeak = Math.exp(-Math.pow(sinT / 0.24, 2)) * smoothstep(0.65, 1.0, cosT) * 0.035;

      let phiMax = lerp(0.45, 0.34, frontFac) + backFac * 0.21 - earArch * 0.08 + widowsPeak;
      if (sideShaveSide !== 0 && sinT * sideShaveSide > 0.28) {
        // High shaved undercut side for cyberpunk / editorial styles
        phiMax = Math.min(phiMax, 0.29);
      }

      const phi = v * phiMax * Math.PI;
      const ny = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      const nx = sinPhi * sinT;
      const nz = sinPhi * cosT;

      // Hug slightly outside cranium surface and tuck cleanly inward right at hairline border
      const borderTuck = 1.0 - smoothstep(0.84, 1.0, v) * 0.04;
      const lift = 1.045 * borderTuck;
      const x = nx * rx * lift;
      const y = ny * ry * (1.03 + (1 - v) * 0.03);
      const z = (nz >= 0 ? nz * rzFront : nz * rzBack) * lift - rzFront * 0.02 * (1 - frontFac);

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildStylizedHairGroup(
  headRadius: number,
  params: MorphologyParams,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  lighting: ViewportLightingConfig,
  outlineMat: THREE.ShaderMaterial,
  styledMeshes: Array<{ mesh: THREE.Mesh; baseHex: string; slotTag: string }>,
  outlineMeshes: THREE.Mesh[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'StylizedHair';
  if (params.hair_style === 'bald') return group;

  const vol = params.hair_volume;
  const rx = headRadius * 0.77 * params.face_width * (0.97 + vol * 0.04);
  const ry = headRadius * 1.13;
  const rzF = headRadius * 0.90 * (0.97 + vol * 0.04);
  const rzB = headRadius * 1.06 * (0.97 + vol * 0.04);

  const addMesh = (
    geo: THREE.BufferGeometry,
    hex: string,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ) => {
    const mat = createStylizedMaterial(preset, uniforms, hex, null, false, lighting);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.name = 'hair_strand';
    group.add(mesh);
    styledMeshes.push({ mesh, baseHex: hex, slotTag: 'body_hair' });

    const out = new THREE.Mesh(geo, outlineMat);
    out.visible = uniforms.outlineThickness > 0.0005;
    mesh.add(out);
    outlineMeshes.push(out);
  };

  const addRibbon = (
    pts: Array<[number, number, number]>,
    wStart: number,
    wMid: number,
    wTip: number,
    thick: number,
    accent = false,
    steps = 9
  ) => {
    const geo = buildTwistFreeHairRibbon(
      pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
      wStart,
      wMid,
      wTip,
      thick,
      steps
    );
    addMesh(geo, accent ? params.hair_accent_hex : params.hair_hex);
  };

  // Fitted anatomical hairline scalp cap (NEVER covers forehead/eyes or ears!)
  const shaveSide: -1 | 0 | 1 = params.hair_style === 'cyber_undercut' ? -1 : 0;
  const capGeo = buildAnatomicalHairCapGeometry(rx, ry, rzF, rzB, shaveSide);
  addMesh(capGeo, params.hair_hex);

  const style = params.hair_style;

  // Helper to add flowing back/side curtains (reused cleanly for Shiryu, Saori, Kurama, Lucrécia, etc.)
  const addCurtainLocks = (
    count: number,
    dropY: number,
    arcSpan: number,
    waveAmp: number,
    flareOut: number,
    widthMul = 1.0,
    startAng = -arcSpan,
    endAng = arcSpan
  ) => {
    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const ang = lerp(startAng, endAng, frac);
      const sx = Math.sin(ang);
      const cz = -Math.cos(ang); // -1 = back, 0 = sides, +1 = front
      const wDir = i % 2 === 0 ? 1 : -1;
      const isAcc = i % 3 === 1;
      const midY = lerp(ry * 0.25, dropY, 0.45);
      addRibbon(
        [
          [sx * rx * 0.58, ry * 0.78, cz * rzB * 0.54],
          [sx * rx * (1.06 + flareOut * 0.15) + wDir * waveAmp * 0.5, ry * 0.22, cz * rzB * 1.04],
          [sx * rx * (1.08 + flareOut * 0.35) - wDir * waveAmp, midY, cz * rzB * (1.06 + flareOut * 0.15)],
          [sx * rx * (1.02 + flareOut * 0.55) + wDir * waveAmp * 0.7, dropY, cz * rzB * (1.08 + flareOut * 0.22)],
        ],
        headRadius * 0.14 * vol * widthMul,
        headRadius * 0.18 * vol * widthMul,
        headRadius * 0.032,
        headRadius * 0.058 * vol,
        isAcc,
        11
      );
    }
  };

  // =========================================================================
  // 1. CAVALEIROS DO ZODÍACO (SAINT SEIYA)
  // =========================================================================
  if (style === 'seiya_spiky') {
    // Seiya de Pégaso: layered dramatic anime spikes framing forehead + swept temple & nape spikes
    // Front forehead framing bangs (5 crisp parted spikes)
    const bangs: Array<[number, number, number]> = [
      [-0.65, 0.42, 0.94],
      [-0.32, 0.28, 1.02],
      [0.02, 0.36, 1.04],
      [0.34, 0.26, 1.01],
      [0.68, 0.40, 0.92],
    ];
    bangs.forEach(([fx, endY, fz], idx) => {
      addRibbon(
        [
          [fx * rx * 0.45, ry * 0.88, rzF * 0.32],
          [fx * rx * 0.82, ry * 0.70, rzF * 0.92],
          [fx * rx * 0.92, ry * endY, rzF * fz],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.15 * vol,
        headRadius * 0.022,
        headRadius * 0.052 * vol,
        idx === 2
      );
    });
    // Crown & side flared anime spikes
    for (let i = 0; i < 10; i++) {
      const ang = lerp(-Math.PI * 0.86, Math.PI * 0.86, i / 9);
      const sx = Math.sin(ang);
      const cz = -Math.cos(ang);
      const upKick = Math.abs(sx) > 0.5 ? 0.14 : -0.04;
      addRibbon(
        [
          [sx * rx * 0.45, ry * 0.88, cz * rzB * 0.42],
          [sx * rx * 1.15, ry * (0.64 + upKick), cz * rzB * 1.08],
          [sx * rx * 1.44, ry * (0.28 + upKick * 1.6), cz * rzB * 1.32],
        ],
        headRadius * 0.15 * vol,
        headRadius * 0.17 * vol,
        headRadius * 0.022,
        headRadius * 0.064 * vol,
        i % 3 === 0
      );
    }
    // Lower nape flared spikes
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.62, ry * 0.10, -rzB * 0.92],
          [f * rx * 0.86, -ry * 0.36, -rzB * 1.16],
          [f * rx * 1.05, -ry * 0.68, -rzB * 1.34],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.15 * vol,
        headRadius * 0.024,
        headRadius * 0.055 * vol,
        i === 0
      );
    }
  } else if (style === 'shiryu_long') {
    // Shiryu de Dragão: ultra-long flowing straight mane cascading down past the back + clean parted front locks
    addCurtainLocks(13, -headRadius * 3.85 * vol, Math.PI * 0.72, headRadius * 0.02, 0.22, 1.05);
    // Long dramatic parted cheek/chest framing locks
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.14, ry * 0.90, rzF * 0.46],
          [s * rx * 0.84, ry * 0.54, rzF * 0.88],
          [s * rx * 1.04, -ry * 0.28, rzF * 0.56],
          [s * rx * 0.98, -ry * 1.45 * vol, rzF * 0.24],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.026,
        headRadius * 0.052 * vol,
        s > 0,
        10
      );
    }
  } else if (style === 'shun_layered') {
    // Shun de Andrômeda: soft lush layered medium-long hair with feathered temple bangs & gentle flared tips
    addCurtainLocks(11, -headRadius * 1.42 * vol, Math.PI * 0.82, headRadius * 0.04, 0.34, 1.02);
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.30, ry * 0.90, rzF * 0.36],
          [f * rx * 0.72, ry * 0.66, rzF * 0.92],
          [f * rx * 0.86, ry * (0.28 - Math.abs(f) * 0.12), rzF * (0.94 - Math.abs(f) * 0.24)],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.024,
        headRadius * 0.052 * vol,
        i === 0
      );
    }
  } else if (style === 'ikki_sharp') {
    // Ikki de Fênix: fierce layered jagged forward bangs + aggressive swept-back feathered spikes
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.38, ry * 0.92, rzF * 0.26],
          [f * rx * 0.68, ry * 0.74, rzF * 0.94],
          [f * rx * 0.76, ry * (0.22 + Math.abs(f) * 0.14), rzF * 0.98],
        ],
        headRadius * 0.12 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.018,
        headRadius * 0.05 * vol,
        i === 1
      );
    }
    // Swept phoenix tail spikes fanning sharply backward/upward
    for (let i = 0; i < 11; i++) {
      const frac = i / 10;
      const ang = lerp(-Math.PI * 0.82, Math.PI * 0.82, frac);
      const sx = Math.sin(ang);
      const cz = -Math.cos(ang);
      const tier = i % 2 === 0 ? 1 : 0;
      addRibbon(
        [
          [sx * rx * 0.42, ry * (0.84 - tier * 0.26), cz * rzB * 0.50],
          [sx * rx * 1.16, ry * (0.76 - tier * 0.38), cz * rzB * 1.18],
          [sx * rx * 1.50, ry * (0.58 - tier * 0.58), cz * rzB * 1.56],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.018,
        headRadius * 0.06 * vol,
        i % 3 === 1
      );
    }
  } else if (style === 'hyoga_bangs') {
    // Hyoga de Cisne: silky feathered layers + iconic long asymmetric sweeping bang over right eye
    addCurtainLocks(10, -headRadius * 1.32 * vol, Math.PI * 0.78, headRadius * 0.03, 0.24, 0.96);
    // Dramatic signature sweeping diagonal bang across one side of forehead/eye
    for (let i = 0; i < 4; i++) {
      const k = i / 3;
      addRibbon(
        [
          [lerp(rx * 0.35, -rx * 0.12, k), ry * 0.92, rzF * 0.36],
          [lerp(-rx * 0.05, -rx * 0.56, k), ry * (0.64 - k * 0.08), rzF * 0.98],
          [lerp(-rx * 0.32, -rx * 0.82, k), ry * (0.04 - k * 0.22), rzF * (0.98 - k * 0.14)],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.022,
        headRadius * 0.052 * vol,
        i === 1
      );
    }
    // Lighter tucked opposite side bang
    addRibbon(
      [
        [rx * 0.26, ry * 0.90, rzF * 0.38],
        [rx * 0.78, ry * 0.58, rzF * 0.86],
        [rx * 0.96, ry * 0.12, rzF * 0.62],
      ],
      headRadius * 0.14 * vol,
      headRadius * 0.15 * vol,
      headRadius * 0.026,
      headRadius * 0.05 * vol,
      false
    );
  } else if (style === 'saori_imperial') {
    // Saori Kido (Atena): regal extra-long lush wavy locks + soft straight fringe + temple ribbons
    addCurtainLocks(14, -headRadius * 3.40 * vol, Math.PI * 0.78, headRadius * 0.08, 0.24, 1.06);
    // Soft feathered bangs high across forehead
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.36, ry * 0.88, rzF * 0.42],
          [f * rx * 0.56, ry * 0.68, rzF * 0.92],
          [f * rx * 0.62, ry * 0.42, rzF * 0.96],
        ],
        headRadius * 0.12 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.028,
        headRadius * 0.046 * vol,
        i === 0
      );
    }
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.46, ry * 0.80, rzF * 0.46],
          [s * rx * 0.96, ry * 0.24, rzF * 0.68],
          [s * rx * 1.08, -ry * 0.85, rzF * 0.32],
          [s * rx * 1.02, -ry * 1.85 * vol, rzF * 0.12],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.03,
        headRadius * 0.052 * vol,
        s > 0,
        10
      );
    }
  }

  // =========================================================================
  // 2. YU YU HAKUSHO
  // =========================================================================
  else if (style === 'yusuke_slick') {
    // Yusuke Urameshi: iconic slicked-back pompadour wave + sharp nape + single loose rebellious front lock!
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      const crownLift = (1 - Math.abs(f) * 0.35) * headRadius * 0.24 * vol;
      addRibbon(
        [
          [f * rx * 0.52, ry * 0.56, rzF * 0.82],
          [f * rx * 0.58, ry * 1.02 + crownLift, rzF * 0.36],
          [f * rx * 0.56, ry * 0.96 + crownLift * 0.5, -rzB * 0.56],
          [f * rx * 0.48, ry * 0.32, -rzB * 1.04],
        ],
        headRadius * 0.16 * vol,
        headRadius * 0.18 * vol,
        headRadius * 0.06,
        headRadius * 0.075 * vol,
        i === 0,
        10
      );
    }
    // Iconic rebellious stray lock curling down center-right forehead!
    addRibbon(
      [
        [rx * 0.10, ry * 0.92, rzF * 0.68],
        [rx * 0.18, ry * 0.72, rzF * 1.04],
        [rx * 0.06, ry * 0.34, rzF * 1.02],
      ],
      headRadius * 0.075 * vol,
      headRadius * 0.082 * vol,
      headRadius * 0.018,
      headRadius * 0.042 * vol,
      true
    );
  } else if (style === 'kuwabara_pompadour') {
    // Kazuma Kuwabara: legendary tall forward-jutting regent pompadour crest + tapered sides!
    for (let i = -1; i <= 1; i++) {
      const f = i;
      const sideScale = i === 0 ? 1.0 : 0.78;
      addRibbon(
        [
          [f * rx * 0.26, ry * 0.74, -rzB * 0.76],
          [f * rx * 0.34, ry * (1.28 + 0.16 * sideScale) * vol, rzF * 0.14],
          [f * rx * 0.32, ry * (1.22 + 0.14 * sideScale) * vol, rzF * (1.38 + 0.24 * sideScale)],
          [f * rx * 0.24, ry * 0.88, rzF * (1.46 + 0.16 * sideScale)],
        ],
        headRadius * 0.22 * vol,
        headRadius * 0.26 * vol * sideScale,
        headRadius * 0.10 * vol,
        headRadius * 0.14 * vol * sideScale,
        i === 0,
        11
      );
    }
    // Clean slicked side wings framing the pompadour
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.74, ry * 0.66, rzF * 0.62],
          [s * rx * 0.96, ry * 0.68, rzF * 0.02],
          [s * rx * 0.80, ry * 0.42, -rzB * 0.94],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.15 * vol,
        headRadius * 0.05,
        headRadius * 0.065 * vol,
        false
      );
    }
  } else if (style === 'kurama_flowing') {
    // Kurama: lush layered long flowing red-style locks + sweeping feathered cheek-framing bangs
    addCurtainLocks(13, -headRadius * 2.45 * vol, Math.PI * 0.80, headRadius * 0.06, 0.32, 1.02);
    // Feathered long curtain bangs sweeping past both cheekbones
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        addRibbon(
          [
            [s * rx * (0.08 + k * 0.24), ry * 0.92, rzF * 0.44],
            [s * rx * (0.64 + k * 0.24), ry * (0.58 - k * 0.14), rzF * (0.94 - k * 0.16)],
            [s * rx * (0.92 + k * 0.16), -ry * (0.18 + k * 0.45), rzF * (0.66 - k * 0.28)],
          ],
          headRadius * 0.13 * vol,
          headRadius * 0.16 * vol,
          headRadius * 0.022,
          headRadius * 0.052 * vol,
          k === 1
        );
      }
    }
  } else if (style === 'hiei_flames') {
    // Hiei: unmistakable dramatic tall flame-shaped spikes flaring steeply UP and BACK!
    const flameRows = [
      { count: 5, zStart: 0.56, zEnd: 0.42, yTip: 1.82, spread: 0.95 },
      { count: 6, zStart: 0.06, zEnd: -0.42, yTip: 2.02, spread: 1.24 },
      { count: 5, zStart: -0.52, zEnd: -1.16, yTip: 1.62, spread: 1.32 },
    ];
    flameRows.forEach((row, rIdx) => {
      for (let i = 0; i < row.count; i++) {
        const f = row.count > 1 ? (i / (row.count - 1)) * 2 - 1 : 0;
        const heightBoost = (1 - Math.abs(f) * 0.24) * vol;
        addRibbon(
          [
            [f * rx * 0.56, ry * (0.76 - rIdx * 0.12), rzF * row.zStart],
            [f * rx * (0.95 * row.spread), ry * (1.26 * heightBoost), rzB * lerp(row.zStart, row.zEnd, 0.5)],
            [f * rx * (1.28 * row.spread), ry * (row.yTip * heightBoost), rzB * row.zEnd],
          ],
          headRadius * 0.16 * vol,
          headRadius * 0.19 * vol,
          headRadius * 0.018,
          headRadius * 0.075 * vol,
          rIdx === 0 && i === 2, // Iconic white/accent flame streak!
          9
        );
      }
    });
    // Sharp temple side spikes
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.84, ry * 0.52, rzF * 0.28],
          [s * rx * 1.18, ry * 0.56, -rzB * 0.12],
          [s * rx * 1.42, ry * 0.72, -rzB * 0.52],
        ],
        headRadius * 0.12 * vol,
        headRadius * 0.13 * vol,
        headRadius * 0.018,
        headRadius * 0.05 * vol,
        false
      );
    }
  } else if (style === 'botan_ponytail') {
    // Botan: sleek anime bangs + high dramatic side-back ponytail with sculpted tie band!
    // Front anime bangs
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.34, ry * 0.88, rzF * 0.42],
          [f * rx * 0.56, ry * 0.68, rzF * 0.94],
          [f * rx * 0.60, ry * 0.38, rzF * 0.96],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.025,
        headRadius * 0.048 * vol,
        false
      );
    }
    // Ponytail tie knot (accent color!) at upper-right-back crown
    const knotPos: [number, number, number] = [rx * 0.44, ry * 0.88, -rzB * 0.66];
    addMesh(
      new THREE.TorusGeometry(headRadius * 0.18 * vol, headRadius * 0.06, 7, 14),
      params.hair_accent_hex,
      knotPos,
      [0.6, 0.5, 0.3]
    );
    // 6 lush cascading ponytail ribbons arcing up & flowing down over back/shoulder
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const ox = Math.cos(ang) * headRadius * 0.14;
      const oz = Math.sin(ang) * headRadius * 0.14;
      addRibbon(
        [
          [knotPos[0], knotPos[1], knotPos[2]],
          [knotPos[0] + rx * 0.42 + ox, knotPos[1] + ry * 0.24, knotPos[2] - rzB * 0.38 + oz],
          [knotPos[0] + rx * 0.64 + ox * 1.4, -ry * 0.35, knotPos[2] - rzB * 0.44 + oz * 1.3],
          [knotPos[0] + rx * 0.52 + ox * 1.2, -ry * 1.55 * vol, knotPos[2] - rzB * 0.24 + oz],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.18 * vol,
        headRadius * 0.03,
        headRadius * 0.064 * vol,
        i % 3 === 0,
        10
      );
    }
  } else if (style === 'keiko_bob') {
    // Keiko Yukimura: classic neat anime chin/shoulder-length curved bob + straight tidy bangs
    addCurtainLocks(11, -headRadius * 0.92 * vol, Math.PI * 0.82, headRadius * 0.015, -0.06, 1.0);
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.38, ry * 0.88, rzF * 0.42],
          [f * rx * 0.58, ry * 0.68, rzF * 0.94],
          [f * rx * 0.62, ry * 0.44, rzF * 0.95],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.15 * vol,
        headRadius * 0.036,
        headRadius * 0.048 * vol,
        i === 0
      );
    }
  }

  // =========================================================================
  // 3. CYBERPUNK & PASSARELA (RUNWAY FASHIONISTA)
  // =========================================================================
  else if (style === 'cyber_undercut') {
    // Contemporary Cyberpunk asymmetric side-shave: shaved right temple, long dramatic cascading left locks + neon accent streak!
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      addRibbon(
        [
          [lerp(-rx * 0.15, rx * 0.38, t), ry * 0.96, lerp(rzF * 0.52, -rzB * 0.58, t)],
          [lerp(rx * 0.68, rx * 1.18, t), ry * (0.72 - t * 0.22), lerp(rzF * 0.88, -rzB * 0.46, t)],
          [lerp(rx * 1.06, rx * 1.14, t), lerp(-ry * 0.25, -ry * 1.18 * vol, 0.35 + t * 0.65), lerp(rzF * 0.54, -rzB * 0.52, t)],
        ],
        headRadius * 0.15 * vol,
        headRadius * 0.18 * vol,
        headRadius * 0.026,
        headRadius * 0.062 * vol,
        i === 1 || i === 3 || i === 5,
        10
      );
    }
  } else if (style === 'cyber_bob') {
    // Cyberpunk Edgerunner / Lucy futuristic angled asymmetric bob with razor front frame & neon highlights
    addCurtainLocks(11, -headRadius * 0.88 * vol, Math.PI * 0.80, headRadius * 0.02, 0.10, 1.0);
    // Razor-sharp diagonal front fringe + long cheek-framing side spikes
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.36, ry * 0.90, rzF * 0.44],
          [f * rx * 0.56, ry * 0.68, rzF * 0.95],
          [f * rx * 0.62, ry * (0.40 - f * 0.14), rzF * 0.96],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.15 * vol,
        headRadius * 0.022,
        headRadius * 0.048 * vol,
        i === -1 || i === 2
      );
    }
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.68, ry * 0.72, rzF * 0.58],
          [s * rx * 1.02, ry * 0.12, rzF * 0.68],
          [s * rx * 0.94, -ry * 0.78, rzF * 0.42],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.022,
        headRadius * 0.052 * vol,
        s > 0
      );
    }
  } else if (style === 'runway_sleek') {
    // Passarela High-Fashion Wet-Look Slicked-Back Editorial Silhouette
    for (let i = -3; i <= 3; i++) {
      const f = i / 3;
      addRibbon(
        [
          [f * rx * 0.68, ry * (0.60 - Math.abs(f) * 0.12), rzF * (0.76 - Math.abs(f) * 0.36)],
          [f * rx * 0.78, ry * (0.94 - Math.abs(f) * 0.18), -rzB * 0.14],
          [f * rx * 0.64, ry * 0.24, -rzB * 1.02],
          [f * rx * 0.48, -ry * 0.62 * vol, -rzB * 0.96],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.16 * vol,
        headRadius * 0.04,
        headRadius * 0.046 * vol,
        Math.abs(i) === 1,
        10
      );
    }
  } else if (style === 'runway_editorial') {
    // Passarela Editorial Avant-Garde High Architectural Chignon Bun + Sculpted S-Wave Fringe
    const bunCenter: [number, number, number] = [0, ry * 1.18, -rzB * 0.24];
    addMesh(
      new THREE.SphereGeometry(headRadius * 0.38 * vol, 14, 10),
      params.hair_hex,
      bunCenter,
      [0.15, 0, 0],
      [1.12, 0.88, 1.05]
    );
    // Metallic/accent couture hairpin ring wrapping the architectural bun
    addMesh(
      new THREE.TorusGeometry(headRadius * 0.34 * vol, headRadius * 0.045, 7, 16),
      params.hair_accent_hex,
      [0, ry * 1.00, -rzB * 0.22],
      [Math.PI * 0.48, 0, 0]
    );
    // Sweeping dramatic sculptural runway wave across one brow/temple
    addRibbon(
      [
        [-rx * 0.28, ry * 0.86, rzF * 0.56],
        [rx * 0.26, ry * 0.82, rzF * 0.98],
        [rx * 0.86, ry * 0.56, rzF * 0.74],
        [rx * 0.96, ry * 0.16, rzF * 0.08],
      ],
      headRadius * 0.17 * vol,
      headRadius * 0.20 * vol,
      headRadius * 0.04,
      headRadius * 0.068 * vol,
      true,
      10
    );
  }

  // =========================================================================
  // 4. UUH & CLÁSSICOS (Dimitri, Clara, Mamba, Samir, Lucrécia, etc.)
  // =========================================================================
  else if (style === 'short_noir' || style === 'swept_messy') {
    const isMessy = style === 'swept_messy';
    const count = isMessy ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const f = (i / Math.max(1, count - 1)) * 2 - 1;
      const sweep = isMessy ? 0.20 : 0.14;
      addRibbon(
        [
          [f * rx * 0.46, ry * 0.88, rzF * 0.06],
          [f * rx * 0.74 + sweep * headRadius, ry * 0.84 + headRadius * 0.06 * vol, rzF * 0.68],
          [f * rx * 0.84 + sweep * headRadius * 1.25, ry * (0.48 - Math.abs(f) * 0.14), rzF * (0.94 - Math.abs(f) * 0.28)],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.17 * vol,
        headRadius * 0.026,
        headRadius * 0.06 * vol,
        i === 1 || i === count - 2
      );
    }
    if (isMessy) {
      for (let i = -2; i <= 2; i++) {
        const f = i / 2;
        addRibbon(
          [
            [f * rx * 0.56, ry * 0.18, -rzB * 0.92],
            [f * rx * 0.68, -ry * 0.28, -rzB * 1.02],
            [f * rx * 0.62, -ry * 0.66, -rzB * 0.94],
          ],
          headRadius * 0.13 * vol,
          headRadius * 0.14 * vol,
          headRadius * 0.03,
          headRadius * 0.055 * vol,
          i === 0
        );
      }
    }
  } else if (style === 'spiky_brawler') {
    // Samir Vasconcelos: clean layered upward-swept short brawler spikes (twist-free!)
    for (let i = 0; i < 9; i++) {
      const row = Math.floor(i / 3);
      const col = (i % 3) - 1;
      addRibbon(
        [
          [col * rx * 0.44, ry * (0.82 - row * 0.08), rzF * (0.44 - row * 0.36)],
          [col * rx * 0.58 + 0.08 * headRadius, ry * (1.08 - row * 0.05) + headRadius * 0.08 * vol, rzF * (0.52 - row * 0.42)],
          [col * rx * 0.70 + 0.14 * headRadius, ry * (1.16 - row * 0.10) + headRadius * 0.14 * vol, rzF * (0.58 - row * 0.52)],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.024,
        headRadius * 0.068 * vol,
        i === 1 || i === 4
      );
    }
  } else if (style === 'dreads_bun') {
    // Mamba_Black: cornrow crown -> high sculpted back bun + radiating dreads & nape locs
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.54, ry * 0.64, rzF * 0.62],
          [f * rx * 0.40, ry * 1.02, rzF * 0.02],
          [f * rx * 0.20, ry * 0.84, -rzB * 0.88],
        ],
        headRadius * 0.064 * vol,
        headRadius * 0.068 * vol,
        headRadius * 0.054 * vol,
        headRadius * 0.058 * vol,
        Math.abs(i) === 1
      );
    }
    const bunPos: [number, number, number] = [0, ry * 0.74, -rzB * 0.94];
    addMesh(
      new THREE.SphereGeometry(headRadius * 0.30 * vol, 12, 8),
      params.hair_hex,
      bunPos,
      [0, 0, 0],
      [1.06, 0.94, 0.96]
    );
    const bunDirs: Array<[number, number, number]> = [
      [0.0, 0.75, -0.55],
      [0.52, 0.62, -0.45],
      [-0.52, 0.62, -0.45],
      [0.72, 0.22, -0.60],
      [-0.72, 0.22, -0.60],
      [0.42, -0.35, -0.78],
      [-0.42, -0.35, -0.78],
      [0.0, 0.38, -0.92],
    ];
    bunDirs.forEach((d, idx) => {
      addRibbon(
        [
          [bunPos[0], bunPos[1], bunPos[2]],
          [
            bunPos[0] + d[0] * headRadius * 0.42 * vol,
            bunPos[1] + d[1] * headRadius * 0.42 * vol,
            bunPos[2] + d[2] * headRadius * 0.38 * vol,
          ],
          [
            bunPos[0] + d[0] * headRadius * 0.76 * vol,
            bunPos[1] + (d[1] - 0.28) * headRadius * 0.72 * vol,
            bunPos[2] + d[2] * headRadius * 0.62 * vol,
          ],
        ],
        headRadius * 0.060 * vol,
        headRadius * 0.064 * vol,
        headRadius * 0.040 * vol,
        headRadius * 0.060 * vol,
        idx % 3 === 0
      );
    });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const zOff = k === 0 ? -rzB * 0.22 : -rzB * 0.56;
        const xMul = k === 0 ? 0.92 : 0.72;
        addRibbon(
          [
            [s * rx * xMul, ry * 0.14, zOff],
            [s * rx * (xMul + 0.06), -ry * 0.34, zOff - headRadius * 0.06],
            [s * rx * (xMul + 0.02), -ry * 0.84, zOff - headRadius * 0.10],
          ],
          headRadius * 0.054 * vol,
          headRadius * 0.058 * vol,
          headRadius * 0.038 * vol,
          headRadius * 0.054 * vol,
          k === 1
        );
      }
    }
  } else if (style === 'pixie_asymmetric') {
    // Clara Lopez: sleek asymmetric burgundy pixie-bob with diagonal cheek-framing fringe
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      addRibbon(
        [
          [lerp(-rx * 0.22, rx * 0.52, t), ry * 0.92, lerp(rzF * 0.34, -rzB * 0.26, t)],
          [lerp(rx * 0.34, rx * 1.06, t), ry * (0.68 - t * 0.22), lerp(rzF * 0.90, rzF * 0.08, t)],
          [lerp(rx * 0.66, rx * 1.02, t), lerp(ry * 0.16, -ry * 0.54, 0.5 + t * 0.5), lerp(rzF * 0.78, -rzB * 0.22, t)],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.17 * vol,
        headRadius * 0.025,
        headRadius * 0.058 * vol,
        i === 1 || i === 4
      );
    }
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      addRibbon(
        [
          [-rx * (0.28 + t * 0.42), ry * 0.86, lerp(rzF * 0.32, -rzB * 0.58, t)],
          [-rx * (0.86 + t * 0.10), ry * (0.42 - t * 0.16), lerp(rzF * 0.36, -rzB * 0.74, t)],
          [-rx * (0.82 - t * 0.14), -ry * (0.14 + t * 0.32), lerp(rzF * 0.08, -rzB * 0.84, t)],
        ],
        headRadius * 0.13 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.026,
        headRadius * 0.052 * vol,
        i === 1
      );
    }
  } else if (style === 'wavy_shoulder') {
    // Lucrécia Vasquez: volumetric wavy shoulder-length auburn locks
    addCurtainLocks(12, -headRadius * 1.40 * vol, Math.PI * 0.80, headRadius * 0.075, 0.16, 1.04);
    for (const s of [-1, 1]) {
      addRibbon(
        [
          [s * rx * 0.18, ry * 0.90, rzF * 0.48],
          [s * rx * 0.86, ry * 0.50, rzF * 0.76],
          [s * rx * 1.02, -ry * 0.26, rzF * 0.38],
          [s * rx * 1.08, -ry * 0.94, rzF * 0.10],
        ],
        headRadius * 0.14 * vol,
        headRadius * 0.18 * vol,
        headRadius * 0.036,
        headRadius * 0.060 * vol,
        s > 0
      );
    }
  } else if (style === 'long_strands' || style === 'bob_gothic') {
    const isLong = style === 'long_strands';
    addCurtainLocks(12, -headRadius * (isLong ? 2.15 : 1.06) * vol, Math.PI * 0.80, headRadius * 0.03, 0.08, 1.0);
    for (let i = -2; i <= 2; i++) {
      const f = i / 2;
      addRibbon(
        [
          [f * rx * 0.34, ry * 0.88, rzF * 0.40],
          [f * rx * 0.58, ry * 0.68, rzF * 0.90],
          [f * rx * 0.68, ry * (0.38 - Math.abs(f) * 0.16), rzF * (0.94 - Math.abs(f) * 0.20)],
        ],
        headRadius * 0.12 * vol,
        headRadius * 0.14 * vol,
        headRadius * 0.026,
        headRadius * 0.048 * vol,
        i === 0
      );
    }
  } else if (style === 'punk_locs') {
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 4);
      const col = (i % 4) - 1.5;
      addRibbon(
        [
          [col * headRadius * 0.24, ry * (0.88 - row * 0.10), rzF * (0.36 - row * 0.28)],
          [col * headRadius * 0.36, ry * (1.12 - row * 0.08), rzF * (0.04 - row * 0.46)],
          [col * headRadius * 0.44, ry * (0.72 - row * 0.22), -rzB * (0.64 + row * 0.24)],
        ],
        headRadius * 0.078 * vol,
        headRadius * 0.086 * vol,
        headRadius * 0.046 * vol,
        headRadius * 0.076 * vol,
        i % 3 === 0
      );
    }
  }

  return group;
}
