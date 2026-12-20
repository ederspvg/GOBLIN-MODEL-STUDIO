import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';
import type {
  AnimationClipName,
  FacialExpressionClipName,
  FacialExpressionWeights,
  MorphologyParams,
  ProjectFullState,
  SceneLightSettings,
  SculptBrushSettings,
  SculptDeltasMap,
  ShaderPresetRecord,
  ShaderUniformsConfig,
  StyleFamily,
} from '../types/character';
import { buildParametricHuman, type BuiltCharacterRig } from '../three/ParametricHuman';
import { applyProceduralAnimationPose, computeAnimatedExpressions } from '../three/RigAndAnimations';
import { attachOutfitKitToRig } from '../three/GarmentBuilder';
import { attachAccessoriesToRig, type ColorOverridePair } from '../three/AccessoryBuilder';
import {
  computeLightDirectionFromAngles,
  DEFAULT_SCENE_LIGHT,
  updateStyledMaterialUniforms,
  type ViewportLightingConfig,
} from '../three/ShadersGLSL';
import {
  bakeAnimationsToThreeClips,
  exportObjectToGlbBytes,
  exportRigToGodotGlbBytes,
  type GodotGlbExportStats,
} from '../three/GlbExportHelper';
import { applyClaySculptStroke, cloneSculptDeltas } from '../three/SculptEngine';
import { getCachedMakeHumanAssets, loadMakeHumanAssets } from '../three/MakeHumanLoader';
import {
  buildRigFromUploadedBaseMesh,
  type UploadedBaseMeshAsset,
} from '../three/CustomBaseMeshLoader';
import type { EquippedMakeHumanAsset, FittedAssetReport } from '../three/MhCloFitter';
import { applyBvhClipToRig, type ParsedBvhClip } from '../three/MakeHumanBvhRetargeter';
import { getAnimationMeta } from '../three/GameActionAnimations';
import { syncPreviewPropOnRig } from '../three/HeldPropPreview';
import {
  evaluateFacialExpressionClip,
  STERN_NEUTRAL_EXPRESSION,
} from '../three/FacialExpressionClips';

export type LightingMood = 'studio' | 'clay' | 'noir_night';

function buildViewportLightingConfig(
  mood: LightingMood,
  brightness: number,
  sceneLight: SceneLightSettings
): ViewportLightingConfig {
  const b = Math.max(0.6, Math.min(1.8, brightness));
  const keyDir = computeLightDirectionFromAngles(sceneLight.azimuthDeg, sceneLight.elevationDeg);
  const keyCol = new THREE.Color(sceneLight.color || '#FFF6EA');
  const keyInt = Math.max(0.3, Math.min(2.4, sceneLight.intensity));
  const amb = Math.max(0.12, Math.min(0.85, sceneLight.ambientIntensity));

  if (mood === 'noir_night') {
    return {
      exposure: 1.08 * b,
      ambientLift: Math.max(0.16, amb * 0.72),
      keyLightDir: keyDir,
      keyLightColor: keyCol,
      keyLightIntensity: keyInt,
      fillColor: new THREE.Color('#67E8F9'),
      fillStrength: 0.24,
      clayMode: false,
    };
  }
  if (mood === 'clay') {
    return {
      exposure: 1.12 * b,
      ambientLift: Math.max(0.32, amb),
      keyLightDir: keyDir,
      keyLightColor: keyCol,
      keyLightIntensity: keyInt,
      fillColor: new THREE.Color('#FDE6D8'),
      fillStrength: 0.28,
      clayMode: true,
    };
  }
  return {
    exposure: 1.12 * b,
    ambientLift: amb,
    keyLightDir: keyDir,
    keyLightColor: keyCol,
    keyLightIntensity: keyInt,
    fillColor: new THREE.Color('#DCE8F7'),
    fillStrength: 0.28,
    clayMode: false,
  };
}

export interface Viewport3DHandle {
  exportGlbBundle: (options?: { decimateTo15k?: boolean }) => Promise<{
    riggedBytes: Uint8Array | null;
    showcaseBytes: Uint8Array | null;
    stats?: GodotGlbExportStats | null;
  }>;
  resetCamera: () => void;
  focusFace: () => void;
  focusFullBody: () => void;
}

interface Viewport3DProps {
  projectState: ProjectFullState;
  activeStage: number; // 4: base+sculpt, 5: rig+expressions, 6: side-by-side kits, 7: accessories, 8: export
  shaderPreset: ShaderPresetRecord;
  shaderUniforms: ShaderUniformsConfig;
  activeClip: AnimationClipName;
  activeBvhClip?: ParsedBvhClip | null;
  activeFacialClip?: FacialExpressionClipName | null;
  isPlaying: boolean;
  playbackSpeed?: number;
  showPreviewProps?: boolean;
  exportAnimationIds?: AnimationClipName[];
  showSkeleton: boolean;
  selectedKitIndex: number;
  enabledAccessoryIds: Set<string>;
  styleFamily: StyleFamily;
  morphologyParams: MorphologyParams;
  facialExpressions: FacialExpressionWeights;
  sculptDeltas: SculptDeltasMap;
  sculptBrush: SculptBrushSettings;
  lightingMood: LightingMood;
  viewportBrightness?: number;
  sceneLight?: SceneLightSettings;
  customBaseMesh?: UploadedBaseMeshAsset | null;
  equippedMhAssets?: EquippedMakeHumanAsset[];
  accessoryColors?: Record<string, ColorOverridePair>;
  kitGarmentColors?: Record<string, ColorOverridePair>;
  onSculptCommit?: (nextDeltas: SculptDeltasMap) => void;
  onStatsChange?: (stats: { triangles: number; bones: number }) => void;
  onFitReportsChange?: (reports: Record<number, FittedAssetReport>) => void;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  {
    projectState,
    activeStage,
    shaderPreset,
    shaderUniforms,
    activeClip,
    activeBvhClip = null,
    activeFacialClip = null,
    isPlaying,
    playbackSpeed = 1.0,
    showPreviewProps = true,
    exportAnimationIds = [],
    showSkeleton,
    selectedKitIndex,
    enabledAccessoryIds,
    styleFamily,
    morphologyParams,
    facialExpressions,
    sculptDeltas,
    sculptBrush,
    lightingMood,
    viewportBrightness = 1.1,
    sceneLight = DEFAULT_SCENE_LIGHT,
    customBaseMesh = null,
    equippedMhAssets = [],
    accessoryColors = {},
    kitGarmentColors = {},
    onSculptCommit,
    onStatsChange,
    onFitReportsChange,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [mhAssetsReady, setMhAssetsReady] = useState(() => Boolean(getCachedMakeHumanAssets()));
  const [mhLoadError, setMhLoadError] = useState<string | null>(null);
  const [liveFitReports, setLiveFitReports] = useState<Record<number, FittedAssetReport>>({});
  const [showDistortionOverlay, setShowDistortionOverlay] = useState(true);
  const showDistortionOverlayRef = useRef(showDistortionOverlay);
  showDistortionOverlayRef.current = showDistortionOverlay;
  const onFitReportsChangeRef = useRef(onFitReportsChange);
  onFitReportsChangeRef.current = onFitReportsChange;

  useEffect(() => {
    if (mhAssetsReady) return;
    let active = true;
    loadMakeHumanAssets()
      .then(() => {
        if (active) setMhAssetsReady(true);
      })
      .catch((err) => {
        if (active) setMhLoadError(err instanceof Error ? err.message : 'Erro ao carregar malha CC0');
      });
    return () => {
      active = false;
    };
  }, [mhAssetsReady]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const subjectRootRef = useRef<THREE.Group | null>(null);
  const rigsRef = useRef<Array<{ rig: BuiltCharacterRig; baseHipY: number }>>([]);
  const skeletonHelpersRef = useRef<THREE.SkeletonHelper[]>([]);
  const albedoTexRef = useRef<THREE.Texture | null>(null);
  const brushRingRef = useRef<THREE.Mesh | null>(null);
  const lampGizmoRef = useRef<{
    group: THREE.Group;
    bulb: THREE.Mesh;
    halo: THREE.Mesh;
    ray: THREE.Line;
  } | null>(null);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    neonFill: THREE.PointLight;
  } | null>(null);

  const liveDeltasRef = useRef<SculptDeltasMap>(cloneSculptDeltas(sculptDeltas));
  useEffect(() => {
    liveDeltasRef.current = cloneSculptDeltas(sculptDeltas);
  }, [sculptDeltas]);

  const sculptBrushRef = useRef<SculptBrushSettings>(sculptBrush);
  sculptBrushRef.current = sculptBrush;

  const onSculptCommitRef = useRef(onSculptCommit);
  onSculptCommitRef.current = onSculptCommit;

  const equippedMhAssetsRef = useRef(equippedMhAssets);
  equippedMhAssetsRef.current = equippedMhAssets;

  const accessoryColorsRef = useRef(accessoryColors);
  accessoryColorsRef.current = accessoryColors;

  const kitGarmentColorsRef = useRef(kitGarmentColors);
  kitGarmentColorsRef.current = kitGarmentColors;

  const mhStructureKey = equippedMhAssets
    .map((a) => `${a.nid}:${a.useOriginalTexture ? 1 : 0}`)
    .join('|');

  const animStateRef = useRef({
    activeClip,
    activeBvhClip,
    activeFacialClip,
    isPlaying,
    playbackSpeed,
    showPreviewProps,
    exportAnimationIds,
    simTime: 0,
    facialSimTime: 0,
    expressions: facialExpressions,
    isSculptingMode: sculptBrush.mode !== 'orbit',
  });
  if (animStateRef.current.activeFacialClip !== activeFacialClip) {
    animStateRef.current.facialSimTime = 0;
  }
  animStateRef.current.activeClip = activeClip;
  animStateRef.current.activeBvhClip = activeBvhClip;
  animStateRef.current.activeFacialClip = activeFacialClip;
  animStateRef.current.isPlaying = isPlaying;
  animStateRef.current.playbackSpeed = playbackSpeed;
  animStateRef.current.showPreviewProps = showPreviewProps;
  animStateRef.current.exportAnimationIds = exportAnimationIds;
  animStateRef.current.expressions = facialExpressions;
  animStateRef.current.isSculptingMode = sculptBrush.mode !== 'orbit';

  const lastCameraContextRef = useRef<string>('');

  useImperativeHandle(ref, () => ({
    async exportGlbBundle(options?: { decimateTo15k?: boolean }) {
      const target = subjectRootRef.current;
      if (!target) return { riggedBytes: null, showcaseBytes: null, stats: null };

      // Temporarily detach test preview props & hide distortion alert wireframes so exported Godot GLB stays 100% clean
      for (const entry of rigsRef.current) {
        syncPreviewPropOnRig(entry.rig.bonesMap, 'none', false);
        for (const am of entry.rig.distortionAlertMeshes || []) {
          am.visible = false;
        }
      }

      const firstEntry = rigsRef.current[0];
      const st = animStateRef.current;
      const savedRigPoses = rigsRef.current.map((entry) => {
        const uniqueBones = Array.from(new Set(Object.values(entry.rig.bonesMap)));
        return {
          entry,
          bones: uniqueBones,
          quats: uniqueBones.map((b) => b.quaternion.clone()),
          hipPos: entry.rig.bonesMap.Hips ? entry.rig.bonesMap.Hips.position.clone() : null,
        };
      });
      try {
        const bakedClips = firstEntry
          ? bakeAnimationsToThreeClips(
              firstEntry.rig,
              firstEntry.baseHipY,
              st.exportAnimationIds,
              st.activeBvhClip,
              24
            )
          : [];

        let riggedBytes: Uint8Array | null = null;
        let stats: GodotGlbExportStats | null = null;

        if (firstEntry) {
          const exported = await exportRigToGodotGlbBytes(
            firstEntry.rig,
            firstEntry.baseHipY,
            bakedClips,
            {
              equippedMhAssets: equippedMhAssetsRef.current,
              decimateTargetTris: options?.decimateTo15k ? 15000 : null,
            }
          );
          riggedBytes = exported.bytes;
          stats = exported.stats;
        } else {
          riggedBytes = await exportObjectToGlbBytes(target, bakedClips);
        }

        // Only emit a separate multi-kit showcase GLB when multiple outfit kits are staged side-by-side
        let showcaseBytes: Uint8Array | null = null;
        if (rigsRef.current.length > 1) {
          for (const saved of savedRigPoses) {
            for (const b of saved.bones) {
              b.quaternion.identity();
              b.rotation.set(0, 0, 0);
            }
            if (saved.entry.rig.bonesMap.Hips) {
              saved.entry.rig.bonesMap.Hips.position.set(0, saved.entry.baseHipY, 0);
            }
            saved.entry.rig.rootGroup.updateMatrixWorld(true);
          }
          showcaseBytes = await exportObjectToGlbBytes(target, bakedClips);
        }

        return { riggedBytes, showcaseBytes, stats };
      } finally {
        // Restore live viewport bone transforms, preview props & alert overlays
        for (const saved of savedRigPoses) {
          saved.bones.forEach((b, idx) => b.quaternion.copy(saved.quats[idx]));
          if (saved.entry.rig.bonesMap.Hips && saved.hipPos) {
            saved.entry.rig.bonesMap.Hips.position.copy(saved.hipPos);
          }
        }
        const activeProp = st.activeBvhClip ? 'none' : getAnimationMeta(st.activeClip).prop;
        for (const entry of rigsRef.current) {
          syncPreviewPropOnRig(entry.rig.bonesMap, activeProp, st.showPreviewProps);
          for (const am of entry.rig.distortionAlertMeshes || []) {
            am.visible = showDistortionOverlayRef.current;
          }
        }
      }
    },
    resetCamera() {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const kitsCount = activeStage === 6 ? Math.max(1, projectState.outfitKits.length) : 1;
      const dist = kitsCount > 1 ? 2.4 + kitsCount * 0.9 : 2.55;
      cam.position.set(0, 1.32, dist);
      ctrl.target.set(0, 0.92, 0);
      ctrl.update();
    },
    focusFace() {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      const rig = rigsRef.current[0]?.rig;
      if (!cam || !ctrl || !rig) return;
      const headPos = new THREE.Vector3(0, rig.totalHeight * 0.87, 0);
      if (rig.bonesMap.Head) {
        rig.bonesMap.Head.getWorldPosition(headPos);
      }
      ctrl.target.copy(headPos);
      cam.position.set(headPos.x + 0.14, headPos.y + 0.03, headPos.z + 0.68);
      ctrl.update();
    },
    focusFullBody() {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      const rig = rigsRef.current[0]?.rig;
      if (!cam || !ctrl) return;
      const h = rig ? rig.totalHeight : 1.78;
      ctrl.target.set(0, h * 0.52, 0);
      cam.position.set(0.18, h * 0.62, h * 1.48);
      ctrl.update();
    },
  }));

  // Initialize WebGLRenderer, Lights, Brush Cursor & Clay Sculpt Pointer Handlers once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 540, false);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#252C38');
    scene.fog = new THREE.FogExp2('#252C38', 0.032);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 540),
      0.05,
      100
    );
    camera.position.set(0.18, 1.32, 2.55);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.94, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.32;
    controls.maxDistance = 11;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();
    controlsRef.current = controls;

    // Bright 3-Point Studio + Cyberpunk Noir Neon Fill
    const hemi = new THREE.HemisphereLight('#DCE9FA', '#333D4D', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7EB', 2.0);
    keyLight.position.set(2.2, 4.0, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7DD3FC', 1.15);
    rimLight.position.set(-2.4, 2.8, -2.2);
    scene.add(rimLight);

    const neonFill = new THREE.PointLight('#EC4899', 0.0, 6.0);
    neonFill.position.set(1.6, 1.5, -1.4);
    scene.add(neonFill);

    lightsRef.current = { hemi, key: keyLight, rim: rimLight, neonFill };

    // Studio Turntable Floor + Grid
    const grid = new THREE.GridHelper(12, 24, '#475569', '#2E3746');
    grid.position.y = 0.002;
    scene.add(grid);

    const floorGeo = new THREE.CircleGeometry(4.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#1E2430',
      roughness: 0.85,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const subjectRoot = new THREE.Group();
    scene.add(subjectRoot);
    subjectRootRef.current = subjectRoot;

    // 3D Sculpt Brush Ring Cursor
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    const brushRing = new THREE.Mesh(ringGeo, ringMat);
    brushRing.visible = false;
    brushRing.renderOrder = 999;
    scene.add(brushRing);
    brushRingRef.current = brushRing;

    // --- CLAY SCULPTING RAYCAST HANDLERS ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isDraggingClay = false;
    let activePartKey: string | null = null;
    let lastWorldHit = new THREE.Vector3();
    let dragPlane = new THREE.Plane();
    let strokeModified = false;

    const getPointerNdc = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastSculptable = (e: PointerEvent) => {
      const rig = rigsRef.current[0]?.rig;
      if (!rig) return null;
      getPointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const entries = Object.values(rig.sculptableParts);
      const meshes = entries.map((p) => p.mesh);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) return null;
      const hit = hits[0];
      const matched = entries.find((p) => p.mesh === hit.object);
      if (!matched) return null;
      return { hit, part: matched, rig };
    };

    const onPointerDown = (e: PointerEvent) => {
      const brush = sculptBrushRef.current;
      if (brush.mode === 'orbit' || e.button !== 0) return;
      const res = raycastSculptable(e);
      if (!res) return;

      e.stopPropagation();
      controls.enabled = false;
      isDraggingClay = true;
      strokeModified = false;
      activePartKey = res.part.partKey;
      lastWorldHit.copy(res.hit.point);
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), res.hit.point);

      if (brush.mode !== 'grab') {
        const localHit = res.part.mesh.worldToLocal(res.hit.point.clone());
        const faceNorm = res.hit.face?.normal ? res.hit.face.normal.clone().normalize() : new THREE.Vector3(0, 0, 1);
        const result = applyClaySculptStroke(
          res.rig.sculptableParts,
          res.part.partKey,
          localHit,
          faceNorm,
          new THREE.Vector3(),
          brush,
          liveDeltasRef.current
        );
        if (result.modified) strokeModified = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const brush = sculptBrushRef.current;
      if (brush.mode === 'orbit') {
        brushRing.visible = false;
        return;
      }

      if (isDraggingClay && activePartKey) {
        const rig = rigsRef.current[0]?.rig;
        const part = rig?.sculptableParts[activePartKey];
        if (!rig || !part) return;

        if (brush.mode === 'grab') {
          getPointerNdc(e);
          raycaster.setFromCamera(pointerNdc, camera);
          const nextWorld = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(dragPlane, nextWorld)) {
            const deltaWorld = new THREE.Vector3().subVectors(nextWorld, lastWorldHit);
            const localHit = part.mesh.worldToLocal(lastWorldHit.clone());
            const localDelta = deltaWorld.clone(); // rootGroup is identity-rotated
            const result = applyClaySculptStroke(
              rig.sculptableParts,
              activePartKey,
              localHit,
              new THREE.Vector3(0, 0, 1),
              localDelta,
              brush,
              liveDeltasRef.current
            );
            if (result.modified) strokeModified = true;
            lastWorldHit.copy(nextWorld);
            brushRing.position.copy(nextWorld);
          }
        } else {
          const res = raycastSculptable(e);
          if (res) {
            const localHit = res.part.mesh.worldToLocal(res.hit.point.clone());
            const faceNorm = res.hit.face?.normal ? res.hit.face.normal.clone().normalize() : new THREE.Vector3(0, 0, 1);
            const result = applyClaySculptStroke(
              res.rig.sculptableParts,
              res.part.partKey,
              localHit,
              faceNorm,
              new THREE.Vector3(),
              brush,
              liveDeltasRef.current
            );
            if (result.modified) strokeModified = true;
            brushRing.visible = true;
            brushRing.position.copy(res.hit.point);
            brushRing.scale.setScalar(brush.radius);
            brushRing.lookAt(res.hit.point.clone().add(faceNorm));
          }
        }
        return;
      }

      // Hover brush cursor preview
      const res = raycastSculptable(e);
      if (res) {
        const faceNorm = res.hit.face?.normal ? res.hit.face.normal.clone().normalize() : new THREE.Vector3(0, 0, 1);
        brushRing.visible = true;
        brushRing.position.copy(res.hit.point);
        brushRing.scale.setScalar(brush.radius);
        brushRing.lookAt(res.hit.point.clone().add(faceNorm));
      } else {
        brushRing.visible = false;
      }
    };

    const finishClayStroke = () => {
      if (!isDraggingClay) return;
      isDraggingClay = false;
      activePartKey = null;
      controls.enabled = true;
      if (strokeModified && onSculptCommitRef.current) {
        onSculptCommitRef.current(cloneSculptDeltas(liveDeltasRef.current));
      }
      strokeModified = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishClayStroke);

    let resizeRafId = 0;
    let lastResizeW = container.clientWidth || 0;
    let lastResizeH = container.clientHeight || 0;
    const ro = new ResizeObserver(() => {
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (!container) return;
        const w = Math.round(container.clientWidth);
        const h = Math.round(container.clientHeight);
        if (w <= 0 || h <= 0 || (w === lastResizeW && h === lastResizeH)) return;
        lastResizeW = w;
        lastResizeH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    });
    ro.observe(container);

    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = animStateRef.current;
      if (st.isPlaying && !st.isSculptingMode) {
        st.simTime += dt * st.playbackSpeed;
      }
      if (st.activeFacialClip && !st.isSculptingMode) {
        st.facialSimTime += dt * Math.max(0.5, st.playbackSpeed);
      }

      const effectiveClip: AnimationClipName = st.isSculptingMode ? 'T_Pose' : st.activeClip;

      const evaluateActiveFacialOverride = (): FacialExpressionWeights | null => {
        if (!st.activeFacialClip) return null;
        // For punctual Blink, cycle every 1.4s in live preview so repeated blinks are easy to inspect
        const evalTime =
          st.activeFacialClip === 'Blink' ? st.facialSimTime % 1.4 : st.facialSimTime;
        return evaluateFacialExpressionClip(
          st.activeFacialClip,
          evalTime,
          STERN_NEUTRAL_EXPRESSION
        );
      };

      for (const entry of rigsRef.current) {
        if (st.isSculptingMode) {
          // Rest pose (zero bone rotation) during sculpting so raycast coordinates stay 1:1 with rest vertices
          for (const bone of Object.values(entry.rig.bonesMap)) {
            bone.rotation.set(0, 0, 0);
          }
          if (entry.rig.bonesMap.Hips) {
            entry.rig.bonesMap.Hips.position.y = entry.baseHipY;
          }
          entry.rig.applyExpressions(st.expressions);
        } else if (st.activeBvhClip) {
          applyBvhClipToRig(
            entry.rig.bonesMap,
            st.activeBvhClip,
            st.simTime,
            entry.baseHipY,
            true
          );
          entry.rig.applyExpressions(evaluateActiveFacialOverride() ?? st.expressions);
        } else {
          applyProceduralAnimationPose(
            entry.rig.bonesMap,
            effectiveClip,
            st.simTime,
            entry.baseHipY,
            entry.rig.isMakeHumanRig ?? true
          );
          const facialOverride = evaluateActiveFacialOverride();
          const animExpr =
            facialOverride ??
            computeAnimatedExpressions(
              st.expressions,
              effectiveClip,
              st.simTime,
              st.isPlaying
            );
          entry.rig.applyExpressions(animExpr);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishClayStroke);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Update interactive movable scene lamp, 3D lamp bulb gizmo & live shader uniforms!
  useEffect(() => {
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    const lightingCfg = buildViewportLightingConfig(lightingMood, viewportBrightness, sceneLight);

    // Ensure 3D movable lamp bulb gizmo exists in scene
    if (scene && !lampGizmoRef.current) {
      const lampGroup = new THREE.Group();
      lampGroup.name = 'SceneLampGizmo';
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 12, 10),
        new THREE.MeshBasicMaterial({ color: sceneLight.color })
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshBasicMaterial({
          color: sceneLight.color,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        })
      );
      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -1, 0),
      ]);
      const ray = new THREE.Line(
        rayGeo,
        new THREE.LineBasicMaterial({
          color: sceneLight.color,
          transparent: true,
          opacity: 0.42,
        })
      );
      lampGroup.add(bulb);
      lampGroup.add(halo);
      scene.add(lampGroup);
      scene.add(ray);
      lampGizmoRef.current = { group: lampGroup, bulb, halo, ray };
    }

    const lampDist = 2.15;
    const targetY = 1.08;
    const lampPos = new THREE.Vector3(
      lightingCfg.keyLightDir.x * lampDist,
      Math.max(0.22, targetY + lightingCfg.keyLightDir.y * lampDist),
      lightingCfg.keyLightDir.z * lampDist
    );

    if (lampGizmoRef.current) {
      const { group, bulb, halo, ray } = lampGizmoRef.current;
      group.visible = sceneLight.showLampGizmo;
      ray.visible = sceneLight.showLampGizmo;
      group.position.copy(lampPos);
      (bulb.material as THREE.MeshBasicMaterial).color.set(sceneLight.color);
      (halo.material as THREE.MeshBasicMaterial).color.set(sceneLight.color);
      (ray.material as THREE.LineBasicMaterial).color.set(sceneLight.color);
      const rayPosAttr = ray.geometry.attributes.position as THREE.BufferAttribute;
      rayPosAttr.setXYZ(0, lampPos.x, lampPos.y, lampPos.z);
      rayPosAttr.setXYZ(1, 0, targetY, 0);
      rayPosAttr.needsUpdate = true;
    }

    if (scene && lights) {
      lights.key.position.copy(lampPos).multiplyScalar(1.55);
      lights.key.color.set(sceneLight.color);
      lights.key.intensity = 1.85 * sceneLight.intensity * viewportBrightness;

      if (lightingMood === 'noir_night') {
        scene.background = new THREE.Color('#0E131D');
        scene.fog = new THREE.FogExp2('#0E131D', 0.055);
        lights.hemi.color.set('#5EEAD4');
        lights.hemi.groundColor.set('#141A26');
        lights.hemi.intensity = 0.65 * viewportBrightness;
        lights.rim.color.set('#22D3EE');
        lights.rim.intensity = 1.4;
        lights.neonFill.intensity = 1.8;
      } else if (lightingMood === 'clay') {
        scene.background = new THREE.Color('#2A2E37');
        scene.fog = new THREE.FogExp2('#2A2E37', 0.032);
        lights.hemi.color.set('#F5EDE6');
        lights.hemi.groundColor.set('#3A3F4B');
        lights.hemi.intensity = 1.0 * viewportBrightness;
        lights.rim.color.set('#93C5FD');
        lights.rim.intensity = 0.9;
        lights.neonFill.intensity = 0.0;
      } else {
        scene.background = new THREE.Color('#232A36');
        scene.fog = new THREE.FogExp2('#232A36', 0.032);
        lights.hemi.color.set('#DCE9FA');
        lights.hemi.groundColor.set('#333D4D');
        lights.hemi.intensity = 1.05 * viewportBrightness;
        lights.rim.color.set('#7DD3FC');
        lights.rim.intensity = 0.95;
        lights.neonFill.intensity = 0.0;
      }
    }

    for (const entry of rigsRef.current) {
      for (const item of entry.rig.styledMeshes) {
        if (item.mesh.material instanceof THREE.ShaderMaterial) {
          updateStyledMaterialUniforms(
            item.mesh.material,
            shaderUniforms,
            undefined,
            lightingCfg,
            shaderPreset.id
          );
        }
      }
    }
  }, [lightingMood, viewportBrightness, sceneLight, shaderUniforms, shaderPreset.id]);

  // Keep reference texture loaded for optional outfit/garment use (NEVER overwrite clean base body skin!)
  useEffect(() => {
    const latestTex = projectState.textures[projectState.textures.length - 1];
    if (!latestTex?.albedo_path) {
      albedoTexRef.current = null;
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.load(`/api/files?path=${encodeURIComponent(latestTex.albedo_path)}`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      albedoTexRef.current = tex;
    });
  }, [projectState.textures]);

  // Rebuild MakeHuman CC0 sculpted character (or user-uploaded .glb/.obj base mesh)
  useEffect(() => {
    const scene = sceneRef.current;
    const subjectRoot = subjectRootRef.current;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!scene || !subjectRoot) return;
    if (!customBaseMesh && !mhAssetsReady) return;

    let cancelled = false;

    const rebuild = async () => {
      while (subjectRoot.children.length > 0) {
        subjectRoot.remove(subjectRoot.children[0]);
      }
      for (const helper of skeletonHelpersRef.current) {
        scene.remove(helper);
      }
      skeletonHelpersRef.current = [];
      rigsRef.current = [];

      const kits = projectState.outfitKits;
      const isSideBySide = activeStage === 6 && kits.length > 0;
      const instanceCount = isSideBySide ? kits.length : 1;
      const spacing = 1.55;
      const lightingCfg = buildViewportLightingConfig(lightingMood, viewportBrightness, sceneLight);

      for (let i = 0; i < instanceCount; i++) {
        let rig: BuiltCharacterRig;
        if (customBaseMesh) {
          rig = await buildRigFromUploadedBaseMesh(
            customBaseMesh,
            morphologyParams,
            styleFamily,
            shaderPreset,
            shaderUniforms,
            lightingCfg
          );
          if (cancelled) return;
        } else {
          const currentMhAssets = equippedMhAssetsRef.current;
          rig = buildParametricHuman(
            projectState.project.art_style,
            projectState.proportions,
            shaderPreset,
            shaderUniforms,
            null,
            {
              styleFamily,
              params: morphologyParams,
              expressions: facialExpressions,
              sculptDeltas,
              equippedMhAssets: currentMhAssets,
            },
            lightingCfg
          );
        }

        // Only attach legacy primitive outfit cylinders when no real MakeHuman .mhclo clothes are equipped
        const hasRealMhClothes = equippedMhAssetsRef.current.some(
          (a) => a.slot !== 'hair' && a.slot !== 'eyebrows' && a.slot !== 'facial_hair'
        );
        if (isSideBySide) {
          const offsetX = (i - (instanceCount - 1) / 2) * spacing;
          rig.rootGroup.position.x = offsetX;
          if (!hasRealMhClothes) {
            attachOutfitKitToRig(
              rig,
              kits[i],
              shaderPreset,
              shaderUniforms,
              null,
              kitGarmentColorsRef.current
            );
          }
        } else if (activeStage >= 7 && kits.length > 0 && !hasRealMhClothes) {
          const chosenKit = kits[Math.min(selectedKitIndex, kits.length - 1)];
          if (chosenKit) {
            attachOutfitKitToRig(
              rig,
              chosenKit,
              shaderPreset,
              shaderUniforms,
              null,
              kitGarmentColorsRef.current
            );
          }
        }

        if (activeStage >= 7 && projectState.accessories.length > 0) {
          attachAccessoriesToRig(
            rig,
            projectState.accessories,
            enabledAccessoryIds,
            shaderPreset,
            shaderUniforms,
            null,
            accessoryColorsRef.current
          );
        }

        subjectRoot.add(rig.rootGroup);
        const baseHipY = rig.bonesMap.Hips ? rig.bonesMap.Hips.position.y : 0.88;
        const propType = animStateRef.current.activeBvhClip
          ? 'none'
          : getAnimationMeta(animStateRef.current.activeClip).prop;
        syncPreviewPropOnRig(rig.bonesMap, propType, animStateRef.current.showPreviewProps);
        rigsRef.current.push({ rig, baseHipY });

        for (const am of rig.distortionAlertMeshes || []) {
          am.visible = showDistortionOverlayRef.current;
        }

        if (i === 0) {
          if (onStatsChange) {
            onStatsChange({ triangles: rig.triangleCount, bones: rig.boneCount });
          }
          const nextReports = rig.fitReports || {};
          setLiveFitReports(nextReports);
          if (onFitReportsChangeRef.current) {
            onFitReportsChangeRef.current(nextReports);
          }
        }

        if (showSkeleton || activeStage === 5) {
          const helper = new THREE.SkeletonHelper(rig.rootGroup);
          helper.visible = showSkeleton;
          scene.add(helper);
          skeletonHelpersRef.current.push(helper);
        }
      }

      const camContextKey = `${projectState.project.id}_${customBaseMesh ? customBaseMesh.fileName : 'mh_cc0'}_${isSideBySide ? `kits_${instanceCount}` : 'single'}`;
      if (cam && ctrl && lastCameraContextRef.current !== camContextKey) {
        lastCameraContextRef.current = camContextKey;
        const targetDist = isSideBySide ? Math.max(2.9, 1.8 + instanceCount * 1.05) : 2.55;
        cam.position.set(0.18, 1.32, targetDist);
        ctrl.target.set(0, 0.94, 0);
        ctrl.update();
      }
    };

    rebuild().catch((err) => {
      console.error('Failed to build 3D character rig:', err);
    });

    return () => {
      cancelled = true;
    };
  }, [
    mhAssetsReady,
    customBaseMesh,
    projectState.project.id,
    projectState.project.art_style,
    projectState.proportions,
    projectState.outfitKits,
    projectState.accessories,
    activeStage,
    shaderPreset,
    selectedKitIndex,
    enabledAccessoryIds,
    showSkeleton,
    styleFamily,
    morphologyParams,
    sculptDeltas,
    mhStructureKey,
  ]);

  // Live facial expression updates without rebuilding geometry
  useEffect(() => {
    for (const entry of rigsRef.current) {
      entry.rig.applyExpressions(facialExpressions);
    }
  }, [facialExpressions]);

  // Live shader uniform & scene lamp updates without rebuilding geometry
  useEffect(() => {
    const lightingCfg = buildViewportLightingConfig(lightingMood, viewportBrightness, sceneLight);
    for (const entry of rigsRef.current) {
      for (const item of entry.rig.styledMeshes) {
        if (item.mesh.material instanceof THREE.ShaderMaterial) {
          updateStyledMaterialUniforms(
            item.mesh.material,
            shaderUniforms,
            undefined,
            lightingCfg,
            shaderPreset.id
          );
        }
      }
      for (const out of entry.rig.outlineMeshes) {
        out.visible = shaderUniforms.outlineThickness > 0.0005;
        if (out.material instanceof THREE.ShaderMaterial) {
          updateStyledMaterialUniforms(out.material, shaderUniforms, undefined);
        }
      }
    }
  }, [shaderUniforms, shaderPreset.id, lightingMood, viewportBrightness, sceneLight]);

  useEffect(() => {
    for (const h of skeletonHelpersRef.current) {
      h.visible = showSkeleton;
    }
  }, [showSkeleton]);

  // Sync optional held-prop test previews when animation clip, BVH state, or toggle changes
  useEffect(() => {
    const propType = activeBvhClip ? 'none' : getAnimationMeta(activeClip).prop;
    for (const entry of rigsRef.current) {
      syncPreviewPropOnRig(entry.rig.bonesMap, propType, showPreviewProps);
    }
  }, [activeClip, activeBvhClip, showPreviewProps]);

  // Live 60 FPS GPU recoloring for MakeHuman clothes/hair, accessories, and outfit kit pieces
  useEffect(() => {
    const mhColorByNid = new Map<number, string>();
    for (const eq of equippedMhAssets) {
      if (!eq.useOriginalTexture) {
        mhColorByNid.set(eq.nid, eq.tintHex || eq.parsed.diffuseColorHex);
      }
    }

    for (const entry of rigsRef.current) {
      for (const item of entry.rig.styledMeshes) {
        const mat = item.mesh.material;
        if (!(mat instanceof THREE.ShaderMaterial) || !mat.uniforms?.uBaseColor) continue;

        if (item.slotTag.startsWith('mhclo_')) {
          const nid = Number(item.mesh.userData?.mhNid ?? item.slotTag.slice(6));
          const nextHex = mhColorByNid.get(nid);
          if (nextHex) {
            mat.uniforms.uBaseColor.value.set(nextHex);
            item.baseHex = nextHex;
          }
        } else if (item.slotTag.startsWith('acc_')) {
          const isPrimary = item.slotTag.endsWith('_primary');
          const isSecondary = item.slotTag.endsWith('_secondary');
          if (isPrimary || isSecondary) {
            const accId = item.slotTag.slice(4, isPrimary ? -8 : -10);
            const ov = accessoryColors[accId];
            const nextHex = isPrimary ? ov?.primary : ov?.secondary;
            if (nextHex) {
              mat.uniforms.uBaseColor.value.set(nextHex);
              item.baseHex = nextHex;
            }
          }
        } else if (item.slotTag.startsWith('kitg_')) {
          const isPrimary = item.slotTag.endsWith('_primary');
          const isSecondary = item.slotTag.endsWith('_secondary');
          if (isPrimary || isSecondary) {
            const key = item.slotTag.slice(5, isPrimary ? -8 : -10);
            const ov = kitGarmentColors[key];
            const nextHex = isPrimary ? ov?.primary : ov?.secondary;
            if (nextHex) {
              mat.uniforms.uBaseColor.value.set(nextHex);
              item.baseHex = nextHex;
            }
          }
        }
      }
    }
  }, [equippedMhAssets, accessoryColors, kitGarmentColors]);

  // Toggle alert wireframe overlay visibility on distorted MakeHuman pieces without rebuilding geometry
  useEffect(() => {
    for (const entry of rigsRef.current) {
      for (const am of entry.rig.distortionAlertMeshes || []) {
        am.visible = showDistortionOverlay;
      }
    }
  }, [showDistortionOverlay]);

  const distortedReports = Object.values(liveFitReports).filter(
    (r) => r.status === 'distorcao_visivel'
  );

  return (
    <div
      className={`relative w-full h-full min-h-[460px] bg-[#0E1117] overflow-hidden rounded-xl border border-slate-800/80 ${
        sculptBrush.mode !== 'orbit' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <div ref={mountRef} className="w-full h-full" />
      {sculptBrush.mode !== 'orbit' && (
        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/40 text-[11px] font-medium text-amber-200">
          Modo Escultura ativo ({sculptBrush.mode}) · Botão esquerdo esculpe · Botão direito gira a câmera
        </div>
      )}
      {distortedReports.length > 0 && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md rounded-lg bg-slate-950/90 backdrop-blur border border-rose-500/60 p-2.5 shadow-lg flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Distorção visível no encaixe ({distortedReports.length}{' '}
                {distortedReports.length === 1 ? 'peça' : 'peças'})
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowDistortionOverlay((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer shrink-0 ${
                showDistortionOverlay
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
              title="Mostrar ou ocultar destaque wireframe de alerta sobre as peças distorcidas"
            >
              {showDistortionOverlay ? (
                <>
                  <Eye className="w-3 h-3" />
                  <span>Destaque: ON</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>Destaque: OFF</span>
                </>
              )}
            </button>
          </div>
          <div className="flex flex-col gap-1 max-h-24 overflow-y-auto pr-1">
            {distortedReports.map((rep) => (
              <div key={rep.nid} className="text-[10px] text-slate-200 leading-snug">
                <strong className="text-rose-200">{rep.title}</strong>{' '}
                <span className="text-slate-400">(NID {rep.nid}):</span>{' '}
                <span className="text-amber-200/90">{rep.reasons.join(' · ')}</span>
              </div>
            ))}
          </div>
          <div className="text-[9px] text-slate-400">
            Inspecione no preview 3D e decida livremente se mantém ou troca a peça — o status é gravado na ficha .md.
          </div>
        </div>
      )}
      {!customBaseMesh && !mhAssetsReady && !mhLoadError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/70 text-xs text-slate-300">
          Carregando malha humana anatômica MakeHuman CC0 (53 ossos + 61 morphs)...
        </div>
      )}
      {mhLoadError && !customBaseMesh && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85 text-xs text-rose-300 px-4 text-center">
          {mhLoadError}
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-sm text-slate-300">
          Contexto WebGL suspenso. Restaurando viewport 3D...
        </div>
      )}
    </div>
  );
});
