import * as THREE from 'three';
import type {
  GarmentPiece,
  OutfitKitRecord,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';
import type { BuiltCharacterRig } from './ParametricHuman';
import { createOutlineMaterial, createStylizedMaterial } from './ShadersGLSL';

import type { ColorOverridePair } from './AccessoryBuilder';

export function attachOutfitKitToRig(
  rig: BuiltCharacterRig,
  kit: OutfitKitRecord,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  albedoTex: THREE.Texture | null,
  colorOverrides?: Record<string, ColorOverridePair>
): void {
  const garments: GarmentPiece[] = JSON.parse(kit.garments_json || '[]');
  const outlineMat = createOutlineMaterial(uniforms);

  const addGarmentPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    hex: string,
    tag: string,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ) => {
    const mat = createStylizedMaterial(preset, uniforms, hex, albedoTex);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = tag;
    parent.add(mesh);
    rig.styledMeshes.push({ mesh, baseHex: hex, slotTag: tag });

    const out = new THREE.Mesh(geo, outlineMat);
    out.visible = uniforms.outlineThickness > 0.0005;
    mesh.add(out);
    rig.outlineMeshes.push(out);
  };

  for (let gIdx = 0; gIdx < garments.length; gIdx++) {
    const g = garments[gIdx];
    const key = `${kit.id}_${gIdx}`;
    const override = colorOverrides?.[key];
    const primaryHex = override?.primary || g.primary_hex;
    const secondaryHex = override?.secondary || g.secondary_hex;
    const pTag = `kitg_${key}_primary`;
    const sTag = `kitg_${key}_secondary`;

    const fitPad =
      g.fit === 'tight' ? 0.012 : g.fit === 'oversized' ? 0.036 : g.fit === 'flared' ? 0.028 : 0.02;

    if (g.slot === 'torso' || g.slot === 'outerwear') {
      const chestBone = rig.bonesMap.Chest || rig.bonesMap.Spine;
      const torsoScale = g.slot === 'outerwear' ? 1.12 + fitPad * 4 : 1.04 + fitPad * 3;
      const jacketH = 0.34 * (g.length_ratio || 1.0);

      if (chestBone) {
        const bodyGeo = new THREE.CylinderGeometry(
          0.165 * torsoScale,
          0.145 * torsoScale * (g.fit === 'flared' ? 1.28 : 1.0),
          jacketH,
          16
        );
        addGarmentPart(
          chestBone,
          bodyGeo,
          primaryHex,
          pTag,
          [0, 0.04 - (jacketH - 0.34) * 0.45, 0],
          [0, 0, 0],
          [1.06, 1, 0.85]
        );

        // Lapel / collar accent
        if (g.collar_style && g.collar_style !== 'none') {
          const collarGeo = new THREE.TorusGeometry(0.085, 0.022, 8, 16);
          addGarmentPart(
            chestBone,
            collarGeo,
            secondaryHex,
            sTag,
            [0, 0.19, 0.01],
            [Math.PI * 0.5, 0, 0]
          );
        }
      }

      // Sleeves on UpperArm & LowerArm
      for (const side of ['Left', 'Right'] as const) {
        const ua = rig.bonesMap[`${side}UpperArm`];
        const la = rig.bonesMap[`${side}LowerArm`];
        if (ua) {
          const sleeveGeo = new THREE.CapsuleGeometry(0.056 + fitPad, 0.18, 6, 12);
          addGarmentPart(ua, sleeveGeo, primaryHex, pTag, [0, -0.13, 0]);
        }
        if (la && g.length_ratio >= 0.9) {
          const cuffGeo = new THREE.CapsuleGeometry(0.048 + fitPad, 0.16, 6, 12);
          addGarmentPart(la, cuffGeo, secondaryHex, sTag, [0, -0.11, 0]);
        }
      }
    } else if (g.slot === 'legs') {
      const hips = rig.bonesMap.Hips;
      if (hips) {
        const beltGeo = new THREE.CylinderGeometry(0.148, 0.155, 0.14, 16);
        addGarmentPart(hips, beltGeo, primaryHex, pTag, [0, 0.02, 0]);
      }
      for (const side of ['Left', 'Right'] as const) {
        const ul = rig.bonesMap[`${side}UpperLeg`];
        const ll = rig.bonesMap[`${side}LowerLeg`];
        if (ul) {
          const thighGeo = new THREE.CapsuleGeometry(0.075 + fitPad, 0.25, 6, 12);
          addGarmentPart(ul, thighGeo, primaryHex, pTag, [0, -0.18, 0]);
        }
        if (ll) {
          const shinGeo = new THREE.CapsuleGeometry(0.062 + fitPad, 0.22, 6, 12);
          addGarmentPart(ll, shinGeo, secondaryHex, sTag, [0, -0.16, 0]);
        }
      }
    } else if (g.slot === 'footwear') {
      for (const side of ['Left', 'Right'] as const) {
        const foot = rig.bonesMap[`${side}Foot`];
        if (foot) {
          const bootGeo = new THREE.BoxGeometry(0.098, 0.078, 0.22);
          addGarmentPart(foot, bootGeo, primaryHex, pTag, [0, -0.02, 0.05]);
          const cuffGeo = new THREE.CylinderGeometry(0.062, 0.058, 0.12 * (g.length_ratio || 1.0), 12);
          addGarmentPart(foot, cuffGeo, secondaryHex, sTag, [0, 0.06, -0.01]);
        }
      }
    }
  }
}
