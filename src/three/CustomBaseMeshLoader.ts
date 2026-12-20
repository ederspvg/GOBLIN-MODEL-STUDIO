import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import type {
  MorphologyParams,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
} from '../types/character';
import type { BonesMap, BuiltCharacterRig, SculptablePart } from './ParametricHuman';
import {
  createOutlineMaterial,
  createStylizedMaterial,
  type ViewportLightingConfig,
} from './ShadersGLSL';

export interface UploadedBaseMeshAsset {
  fileName: string;
  format: 'glb' | 'gltf' | 'obj';
  buffer: ArrayBuffer;
}

const BONE_ALIAS_PATTERNS: Array<[RegExp, string]> = [
  [/^(mixamorig[:_]?)?hips$|pelvis/i, 'Hips'],
  [/^(mixamorig[:_]?)?spine$|^spine[_]?0?1$/i, 'Spine'],
  [/^(mixamorig[:_]?)?spine1$|^spine[_]?0?2$/i, 'Spine1'],
  [/^(mixamorig[:_]?)?spine2$|^chest$|^spine[_]?0?3$/i, 'Chest'],
  [/^(mixamorig[:_]?)?neck/i, 'Neck'],
  [/^(mixamorig[:_]?)?head$/i, 'Head'],
  [/leftshoulder|clavicle[_.]?l/i, 'LeftShoulder'],
  [/rightshoulder|clavicle[_.]?r/i, 'RightShoulder'],
  [/leftarm$|leftupperarm|upperarm[_.]?l/i, 'LeftUpperArm'],
  [/rightarm$|rightupperarm|upperarm[_.]?r/i, 'RightUpperArm'],
  [/leftforearm|leftlowerarm|lowerarm[_.]?l/i, 'LeftLowerArm'],
  [/rightforearm|rightlowerarm|lowerarm[_.]?r/i, 'RightLowerArm'],
  [/lefthand$|hand[_.]?l$/i, 'LeftHand'],
  [/righthand$|hand[_.]?r$/i, 'RightHand'],
  [/leftupleg|leftupperleg|thigh[_.]?l/i, 'LeftUpperLeg'],
  [/rightupleg|rightupperleg|thigh[_.]?r/i, 'RightUpperLeg'],
  [/leftleg$|leftlowerleg|calf[_.]?l|shin[_.]?l/i, 'LeftLowerLeg'],
  [/rightleg$|rightlowerleg|calf[_.]?r|shin[_.]?r/i, 'RightLowerLeg'],
  [/leftfoot$|foot[_.]?l$/i, 'LeftFoot'],
  [/rightfoot$|foot[_.]?r$/i, 'RightFoot'],
  [/lefttoebase|ball[_.]?l/i, 'LeftToeBase'],
  [/righttoebase|ball[_.]?r/i, 'RightToeBase'],
];

function mapBoneName(rawName: string): string | null {
  for (const [rx, target] of BONE_ALIAS_PATTERNS) {
    if (rx.test(rawName)) return target;
  }
  return null;
}

/**
 * Loads a user-uploaded .glb, .gltf, or .obj human base mesh locally in the browser,
 * auto-normalizes its height to morphologyParams.height_m with feet seated at y = 0,
 * wraps meshes with the studio's active 2D/noir/anime/painterly shader + movable lamp + outlines,
 * and maps any embedded Mixamo/Godot/Unreal bones for live animation preview.
 */
export async function buildRigFromUploadedBaseMesh(
  uploaded: UploadedBaseMeshAsset,
  mp: MorphologyParams,
  styleFamily: StyleFamily,
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  lighting: ViewportLightingConfig
): Promise<BuiltCharacterRig> {
  let loadedScene: THREE.Object3D;

  if (uploaded.format === 'obj') {
    const text = new TextDecoder().decode(uploaded.buffer);
    const loader = new OBJLoader();
    loadedScene = loader.parse(text);
  } else {
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(uploaded.buffer.slice(0), '', resolve, reject);
    });
    loadedScene = gltf.scene;
  }

  const rootGroup = new THREE.Group();
  rootGroup.name = 'CharacterRootCustom';
  rootGroup.add(loadedScene);
  rootGroup.updateMatrixWorld(true);

  // Auto-normalize bounding box to mp.height_m seated cleanly at y = 0.000m
  const bbox = new THREE.Box3().setFromObject(loadedScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bbox.getSize(size);
  bbox.getCenter(center);

  const curH = Math.max(0.001, size.y);
  const scaleFactor = mp.height_m / curH;
  loadedScene.scale.multiplyScalar(scaleFactor);
  loadedScene.position.set(
    -center.x * scaleFactor,
    -bbox.min.y * scaleFactor,
    -center.z * scaleFactor
  );
  rootGroup.updateMatrixWorld(true);

  const bonesMap: BonesMap = {};
  const bonesList: THREE.Bone[] = [];
  let foundSkeleton: THREE.Skeleton | null = null;
  const styledMeshes: BuiltCharacterRig['styledMeshes'] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const sculptableParts: Record<string, SculptablePart> = {};
  const outlineMat = createOutlineMaterial(uniforms, 0.22);

  const meshesToProcess: THREE.Mesh[] = [];
  loadedScene.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      bonesList.push(b);
      bonesMap[b.name] = b;
      const mapped = mapBoneName(b.name);
      if (mapped && !bonesMap[mapped]) bonesMap[mapped] = b;
    }
    if ((obj as THREE.Mesh).isMesh) {
      meshesToProcess.push(obj as THREE.Mesh);
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh && !foundSkeleton) {
        foundSkeleton = (obj as THREE.SkinnedMesh).skeleton;
      }
    }
  });

  meshesToProcess.forEach((mesh, idx) => {
    const geo = mesh.geometry;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const hasVCol = Boolean(geo.attributes.color);
    const mat = createStylizedMaterial(preset, uniforms, mp.skin_hex, null, hasVCol, lighting);
    mesh.material = mat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const slotTag = `custom_mesh_${idx}`;
    styledMeshes.push({ mesh, baseHex: mp.skin_hex, slotTag });

    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = mesh as THREE.SkinnedMesh;
      const out = new THREE.SkinnedMesh(geo, outlineMat);
      out.visible = uniforms.outlineThickness > 0.0005;
      out.bind(sk.skeleton, sk.bindMatrix);
      sk.parent?.add(out);
      outlineMeshes.push(out);
    } else {
      const out = new THREE.Mesh(geo, outlineMat);
      out.visible = uniforms.outlineThickness > 0.0005;
      mesh.add(out);
      outlineMeshes.push(out);
    }
  });

  if (!foundSkeleton) {
    const fallbackRoot = new THREE.Bone();
    fallbackRoot.name = 'Root';
    const fallbackHips = new THREE.Bone();
    fallbackHips.name = 'Hips';
    fallbackHips.position.set(0, mp.height_m * 0.52, 0);
    fallbackRoot.add(fallbackHips);
    rootGroup.add(fallbackRoot);
    bonesMap.Root = fallbackRoot;
    bonesMap.Hips = fallbackHips;
    foundSkeleton = new THREE.Skeleton([fallbackRoot, fallbackHips]);
  }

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
    skeleton: foundSkeleton,
    bonesMap,
    styledMeshes,
    outlineMeshes,
    sculptableParts,
    applyExpressions: () => {},
    totalHeight: mp.height_m,
    triangleCount: Math.round(triangleCount),
    boneCount: Math.max(bonesList.length, foundSkeleton.bones.length),
    resolvedMorphology: mp,
    resolvedStyleFamily: styleFamily,
    isMakeHumanRig: false,
    sourceLicense: `Malha base customizada: ${uploaded.fileName}`,
  };
}
