import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AnimationClipName,
  ProjectFullState,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';
import { buildParametricHuman, type BuiltCharacterRig } from '../three/ParametricHuman';
import { applyProceduralAnimationPose } from '../three/RigAndAnimations';
import { attachOutfitKitToRig } from '../three/GarmentBuilder';
import { attachAccessoriesToRig } from '../three/AccessoryBuilder';
import { updateStyledMaterialUniforms } from '../three/ShadersGLSL';
import { exportObjectToGlbBase64 } from '../three/GlbExportHelper';

export interface Viewport3DHandle {
  exportGlbBundle: () => Promise<{ riggedBase64: string; showcaseBase64: string }>;
  resetCamera: () => void;
}

interface Viewport3DProps {
  projectState: ProjectFullState;
  activeStage: number; // 4: base, 5: rig, 6: side-by-side kits, 7: accessories, 8: export
  shaderPreset: ShaderPresetRecord;
  shaderUniforms: ShaderUniformsConfig;
  activeClip: AnimationClipName;
  isPlaying: boolean;
  showSkeleton: boolean;
  selectedKitIndex: number;
  enabledAccessoryIds: Set<string>;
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
    isPlaying,
    showSkeleton,
    selectedKitIndex,
    enabledAccessoryIds,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const subjectRootRef = useRef<THREE.Group | null>(null);
  const rigsRef = useRef<Array<{ rig: BuiltCharacterRig; baseHipY: number }>>([]);
  const skeletonHelpersRef = useRef<THREE.SkeletonHelper[]>([]);
  const albedoTexRef = useRef<THREE.Texture | null>(null);

  const animStateRef = useRef({ activeClip, isPlaying, simTime: 0 });
  animStateRef.current.activeClip = activeClip;
  animStateRef.current.isPlaying = isPlaying;

  useImperativeHandle(ref, () => ({
    async exportGlbBundle() {
      const target = subjectRootRef.current;
      if (!target) return { riggedBase64: '', showcaseBase64: '' };
      const showcaseBase64 = await exportObjectToGlbBase64(target);
      const firstRig = rigsRef.current[0]?.rig.rootGroup || target;
      const riggedBase64 = await exportObjectToGlbBase64(firstRig);
      return { riggedBase64, showcaseBase64 };
    },
    resetCamera() {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const kitsCount = activeStage === 6 ? Math.max(1, projectState.outfitKits.length) : 1;
      const dist = kitsCount > 1 ? 2.4 + kitsCount * 0.9 : 2.65;
      cam.position.set(0, 1.35, dist);
      ctrl.target.set(0, 0.88, 0);
      ctrl.update();
    },
  }));

  // Initialize WebGLRenderer & Studio Rig once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 540);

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
    scene.background = new THREE.Color('#0E1117');
    scene.fog = new THREE.FogExp2('#0E1117', 0.045);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 540),
      0.1,
      100
    );
    camera.position.set(0, 1.35, 2.75);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.88, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.9;
    controls.maxDistance = 11;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.update();
    controlsRef.current = controls;

    // 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight('#B8D0EB', '#1B2028', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3E0', 1.65);
    keyLight.position.set(2.5, 4.2, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#5EEAD4', 0.95);
    rimLight.position.set(-2.5, 2.8, -2.5);
    scene.add(rimLight);

    // Studio Turntable Floor + Grid
    const grid = new THREE.GridHelper(12, 24, '#2A3342', '#191E26');
    grid.position.y = 0.002;
    scene.add(grid);

    const floorGeo = new THREE.CircleGeometry(4.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#131720',
      roughness: 0.88,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const subjectRoot = new THREE.Group();
    scene.add(subjectRoot);
    subjectRootRef.current = subjectRoot;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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

      if (animStateRef.current.isPlaying) {
        animStateRef.current.simTime += dt;
      }

      for (const entry of rigsRef.current) {
        applyProceduralAnimationPose(
          entry.rig.bonesMap,
          animStateRef.current.activeClip,
          animStateRef.current.simTime,
          entry.baseHipY
        );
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
      clearTimeout(frameId);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Load generated albedo texture if available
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
      for (const entry of rigsRef.current) {
        for (const item of entry.rig.styledMeshes) {
          if (item.mesh.material instanceof THREE.ShaderMaterial) {
            updateStyledMaterialUniforms(item.mesh.material, shaderUniforms, tex);
          }
        }
      }
    });
  }, [projectState.textures, shaderUniforms]);

  // Rebuild character / N side-by-side kits / accessories when stage, project data, or shader preset changes
  useEffect(() => {
    const scene = sceneRef.current;
    const subjectRoot = subjectRootRef.current;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!scene || !subjectRoot) return;

    // Cleanup old meshes and helpers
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

    for (let i = 0; i < instanceCount; i++) {
      const rig = buildParametricHuman(
        projectState.project.art_style,
        projectState.proportions,
        shaderPreset,
        shaderUniforms,
        albedoTexRef.current
      );

      if (isSideBySide) {
        const offsetX = (i - (instanceCount - 1) / 2) * spacing;
        rig.rootGroup.position.x = offsetX;
        attachOutfitKitToRig(rig, kits[i], shaderPreset, shaderUniforms, albedoTexRef.current);
      } else if (activeStage >= 7 && kits.length > 0) {
        const chosenKit = kits[Math.min(selectedKitIndex, kits.length - 1)];
        if (chosenKit) {
          attachOutfitKitToRig(rig, chosenKit, shaderPreset, shaderUniforms, albedoTexRef.current);
        }
      }

      if (activeStage >= 7 && projectState.accessories.length > 0) {
        attachAccessoriesToRig(
          rig,
          projectState.accessories,
          enabledAccessoryIds,
          shaderPreset,
          shaderUniforms,
          albedoTexRef.current
        );
      }

      subjectRoot.add(rig.rootGroup);
      const baseHipY = rig.bonesMap.Hips ? rig.bonesMap.Hips.position.y : 0.8;
      rigsRef.current.push({ rig, baseHipY });

      if (showSkeleton || activeStage === 5) {
        const helper = new THREE.SkeletonHelper(rig.rootGroup);
        helper.visible = showSkeleton;
        scene.add(helper);
        skeletonHelpersRef.current.push(helper);
      }
    }

    if (cam && ctrl) {
      const targetDist = isSideBySide ? Math.max(2.9, 1.8 + instanceCount * 1.05) : 2.65;
      cam.position.set(0, 1.32, targetDist);
      ctrl.target.set(0, 0.85, 0);
      ctrl.update();
    }
  }, [
    projectState.project.art_style,
    projectState.proportions,
    projectState.outfitKits,
    projectState.accessories,
    activeStage,
    shaderPreset,
    selectedKitIndex,
    enabledAccessoryIds,
    showSkeleton,
  ]);

  // Live uniform updates without rebuilding geometry
  useEffect(() => {
    for (const entry of rigsRef.current) {
      for (const item of entry.rig.styledMeshes) {
        if (item.mesh.material instanceof THREE.ShaderMaterial) {
          updateStyledMaterialUniforms(item.mesh.material, shaderUniforms, albedoTexRef.current);
        }
      }
      for (const out of entry.rig.outlineMeshes) {
        out.visible = shaderUniforms.outlineThickness > 0.0005;
        if (out.material instanceof THREE.ShaderMaterial) {
          updateStyledMaterialUniforms(out.material, shaderUniforms, null);
        }
      }
    }
  }, [shaderUniforms]);

  useEffect(() => {
    for (const h of skeletonHelpersRef.current) {
      h.visible = showSkeleton;
    }
  }, [showSkeleton]);

  return (
    <div className="relative w-full h-full min-h-[420px] bg-[#0E1117] overflow-hidden rounded-xl border border-slate-800/80">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-sm text-slate-300">
          Contexto WebGL suspenso. Restaurando viewport 3D...
        </div>
      )}
    </div>
  );
});
