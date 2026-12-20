import * as THREE from 'three';
import type {
  AccessoryBounds3Views,
  AccessoryRecord,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';
import type { BuiltCharacterRig } from './ParametricHuman';
import { createOutlineMaterial, createStylizedMaterial } from './ShadersGLSL';

export interface ColorOverridePair {
  primary?: string;
  secondary?: string;
}

export function attachAccessoriesToRig(
  rig: BuiltCharacterRig,
  accessories: AccessoryRecord[],
  enabledIds: Set<string>,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  albedoTex: THREE.Texture | null,
  colorOverrides?: Record<string, ColorOverridePair>
): void {
  const outlineMat = createOutlineMaterial(uniforms);

  for (const acc of accessories) {
    if (!enabledIds.has(acc.id)) continue;
    const bone = rig.bonesMap[acc.attach_bone] || rig.bonesMap.Head || rig.bonesMap.UpperChest;
    if (!bone) continue;

    const offset = JSON.parse(acc.offset_transform_json || '{}');
    const bounds: AccessoryBounds3Views = JSON.parse(acc.views_3_bounds_json || '{}');
    const cfg = JSON.parse(acc.mesh_config_json || '{}');

    const w = bounds.front?.width || 0.2;
    const h = bounds.front?.height || 0.2;
    const d = bounds.side?.depth || 0.2;
    const override = colorOverrides?.[acc.id];
    const primaryHex = override?.primary || cfg.primary_hex || '#D4A359';
    const secondaryHex = override?.secondary || cfg.secondary_hex || '#475569';
    const archetype = String(cfg.shape_archetype || acc.category);

    const accGroup = new THREE.Group();
    accGroup.name = `Acc_${acc.name}`;
    accGroup.position.set(offset.x || 0, offset.y || 0, offset.z || 0);
    accGroup.rotation.set(offset.rx || 0, offset.ry || 0, offset.rz || 0);
    const sc = offset.scale || 1.0;
    accGroup.scale.set(sc, sc, sc);
    bone.add(accGroup);

    const addPart = (
      geo: THREE.BufferGeometry,
      hex: string,
      role: 'primary' | 'secondary' | 'fixed',
      pos: [number, number, number] = [0, 0, 0],
      rot: [number, number, number] = [0, 0, 0]
    ) => {
      const mat = createStylizedMaterial(preset, uniforms, hex, albedoTex);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.castShadow = true;
      accGroup.add(mesh);
      rig.styledMeshes.push({ mesh, baseHex: hex, slotTag: `acc_${acc.id}_${role}` });

      const out = new THREE.Mesh(geo, outlineMat);
      out.visible = uniforms.outlineThickness > 0.0005;
      mesh.add(out);
      rig.outlineMeshes.push(out);
    };

    if (archetype.includes('hat') || archetype.includes('fedora') || acc.category === 'headgear') {
      // 3-view Fedora: brim + crown + ribbon band
      addPart(new THREE.CylinderGeometry(w * 0.52, w * 0.54, 0.015, 20), primaryHex, 'primary', [0, 0, 0]);
      addPart(new THREE.CylinderGeometry(w * 0.28, w * 0.32, h * 0.85, 16), primaryHex, 'primary', [0, h * 0.42, 0]);
      addPart(new THREE.CylinderGeometry(w * 0.325, w * 0.328, 0.028, 16), secondaryHex, 'secondary', [0, 0.03, 0]);
    } else if (archetype.includes('goggle') || acc.category === 'eyewear') {
      // 3-view Goggles: strap + 2 brass frames + 2 lenses
      addPart(new THREE.TorusGeometry(w * 0.48, 0.012, 8, 20), '#3F2E21', 'fixed', [0, 0, -d * 0.45], [Math.PI * 0.5, 0, 0]);
      for (const sx of [-0.045, 0.045]) {
        addPart(new THREE.CylinderGeometry(0.034, 0.034, 0.028, 14), primaryHex, 'primary', [sx, 0, 0.01], [Math.PI * 0.5, 0, 0]);
        addPart(new THREE.CylinderGeometry(0.026, 0.026, 0.032, 12), secondaryHex, 'secondary', [sx, 0, 0.012], [Math.PI * 0.5, 0, 0]);
      }
    } else if (archetype.includes('dagger') || acc.category === 'weapon') {
      // 3-view Dagger: blade + crossguard + grip + pommel
      addPart(new THREE.ConeGeometry(w * 0.32, h * 0.68, 4), primaryHex, 'primary', [0, h * 0.34, 0]);
      addPart(new THREE.BoxGeometry(w * 1.15, 0.02, 0.03), secondaryHex, 'secondary', [0, 0, 0]);
      addPart(new THREE.CylinderGeometry(0.018, 0.02, h * 0.28, 10), '#3B2F2F', 'fixed', [0, -h * 0.14, 0]);
      addPart(new THREE.SphereGeometry(0.026, 10, 8), secondaryHex, 'secondary', [0, -h * 0.29, 0]);
    } else if (archetype.includes('satchel') || acc.category === 'bag') {
      // 3-view Satchel: main pouch + flap + brass buckle
      addPart(new THREE.BoxGeometry(w, h, d), primaryHex, 'primary', [0, 0, 0]);
      addPart(new THREE.BoxGeometry(w * 1.04, h * 0.45, d * 1.06), primaryHex, 'primary', [0, h * 0.28, 0]);
      addPart(new THREE.BoxGeometry(w * 0.3, 0.035, 0.025), secondaryHex, 'secondary', [0, h * 0.05, d * 0.54]);
    } else {
      addPart(new THREE.BoxGeometry(w, h, d), primaryHex, 'primary', [0, 0, 0]);
    }
  }
}
