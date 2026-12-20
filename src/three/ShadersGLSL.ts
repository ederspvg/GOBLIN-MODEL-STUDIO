import * as THREE from 'three';
import type {
  SceneLightSettings,
  ShaderPresetId,
  ShaderPresetRecord,
  ShaderUniformsConfig,
} from '../types/character';

export interface ViewportLightingConfig {
  exposure: number; // 0.6 .. 2.0
  ambientLift: number; // 0.15 .. 0.85
  keyLightDir: THREE.Vector3;
  keyLightColor: THREE.Color;
  keyLightIntensity: number;
  fillColor: THREE.Color;
  fillStrength: number;
  clayMode: boolean;
}

export const DEFAULT_SCENE_LIGHT: SceneLightSettings = {
  azimuthDeg: 28,
  elevationDeg: 32,
  intensity: 1.15,
  color: '#FFF6EA',
  ambientIntensity: 0.42,
  showLampGizmo: true,
};

export function computeLightDirectionFromAngles(
  azimuthDeg: number,
  elevationDeg: number
): THREE.Vector3 {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const cosEl = Math.cos(el);
  return new THREE.Vector3(cosEl * Math.sin(az), Math.sin(el), cosEl * Math.cos(az)).normalize();
}

export const DEFAULT_VIEWPORT_LIGHTING: ViewportLightingConfig = {
  exposure: 1.12,
  ambientLift: 0.42,
  keyLightDir: computeLightDirectionFromAngles(
    DEFAULT_SCENE_LIGHT.azimuthDeg,
    DEFAULT_SCENE_LIGHT.elevationDeg
  ),
  keyLightColor: new THREE.Color(DEFAULT_SCENE_LIGHT.color),
  keyLightIntensity: DEFAULT_SCENE_LIGHT.intensity,
  fillColor: new THREE.Color('#DCE8F7'),
  fillStrength: 0.28,
  clayMode: false,
};

function shaderPresetToModeIndex(presetId: ShaderPresetId | string): number {
  switch (presetId) {
    case 'noir_wolf_among_us':
      return 0;
    case 'anime_cel_shader':
      return 1;
    case 'western_comic_ink':
      return 2;
    case 'stylized_pbr':
      return 3;
    case 'retro_2d_quantized':
      return 4;
    default:
      return 0;
  }
}

const SKINNED_MORPH_VERTEX_SHADER = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDirWorld;
varying vec4 vScreenPos;
varying vec3 vVertColor;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  #ifdef USE_COLOR
    vVertColor = color.rgb;
  #else
    vVertColor = vec3(1.0);
  #endif

  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>

  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>

  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = worldPosition.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * objectNormal);
  vViewDirWorld = normalize(cameraPosition - worldPosition.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  vScreenPos = gl_Position;
}
`;

/**
 * Unified, guaranteed-compiling 2D-in-3D Stylized Master Fragment Shader.
 * Supports all 5 artistic rendering modes with true camera-space Fresnel rim,
 * dynamic movable colored scene lamp, zero GLSL compile errors, and sRGB fidelity:
 *  0 = Noir Graphic Novel (The Wolf Among Us / Telltale)
 *  1 = 2D Anime Cel (Cavaleiros / Yu Yu Hakusho / Genshin)
 *  2 = Quadrinhos HQ + Halftone (Spider-Verse / Comic Ink)
 *  3 = Painterly Stylized 3D (Arcane / Sea of Thieves / PBR)
 *  4 = Animação 2D Quantizada (Vibrant Stepped 2D Cel)
 */
const UNIFIED_STYLIZED_FRAGMENT_SHADER = `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform float uBands;
uniform float uRimIntensity;
uniform float uHatchDensity;
uniform float uHatchStrength;
uniform float uHalftoneScale;
uniform float uQuantizeSteps;
uniform float uSpecularStrength;
uniform float uShaderMode;

// Interactive movable scene lamp & studio lighting uniforms
uniform vec3 uKeyLightDir;
uniform vec3 uKeyLightColor;
uniform float uKeyLightIntensity;
uniform float uExposure;
uniform float uAmbientLift;
uniform vec3 uFillColor;
uniform float uFillStrength;
uniform float uClayMode;
uniform float uAlphaCutoutOnly;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDirWorld;
varying vec4 vScreenPos;
varying vec3 vVertColor;
varying vec3 vWorldPos;

void main() {
  vec3 albedo = uBaseColor;
  if (uHasMap > 0.5) {
    vec4 texSample = texture2D(uAlbedoMap, vUv);
    if (texSample.a < 0.35) discard;
    if (uAlphaCutoutOnly > 0.5) {
      float strandLum = dot(texSample.rgb, vec3(0.299, 0.587, 0.114));
      albedo *= mix(0.76, 1.18, strandLum);
    } else {
      albedo *= texSample.rgb;
    }
  }
  albedo *= vVertColor;

  if (uClayMode > 0.5) {
    float clayLum = dot(vVertColor, vec3(0.299, 0.587, 0.114));
    albedo = vec3(0.68, 0.55, 0.48) * mix(0.68, 1.08, clayLum);
  }

  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDirWorld);
  vec3 L = normalize(uKeyLightDir);
  vec3 H = normalize(L + V);

  float rawNdotL = dot(N, L);
  float ndotl = clamp(rawNdotL, 0.0, 1.0);
  float halfLambert = rawNdotL * 0.5 + 0.5;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);

  // True view-space Fresnel rim — ALWAYS hugs silhouette edges from ANY camera angle!
  // Modulated gently by light wrap so the back never floods solid cyan.
  float rawFresnel = pow(1.0 - ndotv, 3.6);
  float rimLightGate = smoothstep(-0.25, 0.85, halfLambert);
  float crispRim = smoothstep(0.32, 0.72, rawFresnel) * rimLightGate;
  float softRim = rawFresnel * (0.35 + 0.65 * rimLightGate);

  // Subtle hemisphere ambient + soft bounce opposite the key light so forms stay readable
  float hemi = N.y * 0.5 + 0.5;
  vec3 oppositeFillDir = normalize(vec3(-L.x * 0.75, 0.35, -L.z * 0.65 + 0.35));
  float bounceFac = max(0.0, dot(N, oppositeFillDir));
  vec3 ambientBounce = albedo * (
    uAmbientLift * (0.58 + 0.42 * hemi) +
    uFillColor * (bounceFac * uFillStrength * 0.55)
  );

  // Screen coordinates for crisp graphic-novel hatching & halftone dots
  vec2 screenCoord = (vScreenPos.xy / max(0.0001, vScreenPos.w)) * 0.5 + 0.5;

  // Shadow color blends harmoniously with albedo & user shadowTint (never pitch black!)
  vec3 deepShadowCol = mix(albedo * 0.42, albedo * (uShadowTint * 1.35 + vec3(0.10)), 0.62);
  vec3 litAlbedo = albedo * uKeyLightColor * uKeyLightIntensity;
  vec3 finalCol = litAlbedo;

  if (uShaderMode < 0.5) {
    // -----------------------------------------------------------------------
    // MODE 0: NOIR GRAPHIC NOVEL (The Wolf Among Us / Telltale 2D-in-3D)
    // Crisp 3-step comic cel ramp + subtle inked shadow hatching + sharp edge rim
    // -----------------------------------------------------------------------
    float bands = max(2.0, floor(uBands + 0.5));
    float ramp = clamp(rawNdotL * 0.62 + 0.38, 0.0, 1.0);
    float scaled = ramp * bands;
    float idx = floor(scaled);
    float frac = fract(scaled);
    // Smooth-crisp 2D animation edge (clean like painted cel, zero harsh aliasing)
    float stepBlend = smoothstep(0.44, 0.56, frac);
    float toon = clamp((idx + stepBlend) / bands, 0.0, 1.0);

    // Subtle graphic-novel hand-inked diagonal hatching STRICTLY inside deep shadow core
    float shadowCore = 1.0 - smoothstep(0.04, 0.34, ramp);
    vec2 hp = screenCoord * max(12.0, uHatchDensity) * vec2(2.6, 1.5);
    float lineA = smoothstep(0.68, 0.88, sin((hp.x + hp.y) * 3.14159));
    float lineB = smoothstep(0.76, 0.94, sin((hp.x - hp.y) * 3.14159)) * (1.0 - smoothstep(0.0, 0.16, ramp));
    float inkMask = clamp((lineA * 0.65 + lineB * 0.55) * shadowCore * uHatchStrength * 0.42, 0.0, 0.45);

    vec3 shaded = mix(deepShadowCol, litAlbedo, toon);
    shaded = mix(shaded, shaded * 0.48, inkMask);

    // Crisp comic specular highlight
    float spec = smoothstep(0.86, 0.93, pow(max(0.0, dot(N, H)), 24.0)) * uSpecularStrength * 0.48;
    vec3 rimContrib = uRimColor * crispRim * uRimIntensity * 0.52;

    finalCol = shaded + ambientBounce * 0.35 + uKeyLightColor * spec + rimContrib;

  } else if (uShaderMode < 1.5) {
    // -----------------------------------------------------------------------
    // MODE 1: 2D ANIME CEL (Cavaleiros do Zodíaco / Yu Yu Hakusho / Genshin)
    // Razor-clean cel border + warm subsurface terminator band + glossy anime glint
    // -----------------------------------------------------------------------
    float celEdge = smoothstep(0.06, 0.13, rawNdotL);
    float midStep = smoothstep(0.58, 0.66, rawNdotL);

    // Warm peach-coral subsurface band right along the shadow terminator (signature anime look!)
    float terminator = exp(-pow((rawNdotL - 0.09) / 0.075, 2.0));
    vec3 warmSSS = mix(albedo, vec3(0.96, 0.46, 0.34), 0.36) * terminator * 0.32 * uKeyLightIntensity;

    vec3 animeShadow = mix(albedo * 0.58, albedo * (uShadowTint * 1.45 + vec3(0.18)), 0.52);
    vec3 shaded = mix(animeShadow, litAlbedo * 0.96, celEdge);
    shaded = mix(shaded, litAlbedo * 1.08, midStep * 0.25);

    // Crisp stepped anime highlight
    float animeSpec = smoothstep(0.88, 0.94, pow(max(0.0, dot(N, H)), 32.0)) * uSpecularStrength * 0.65;
    vec3 rimContrib = uRimColor * crispRim * uRimIntensity * 0.45;

    finalCol = shaded + warmSSS + ambientBounce * 0.30 + uKeyLightColor * animeSpec + rimContrib;

  } else if (uShaderMode < 2.5) {
    // -----------------------------------------------------------------------
    // MODE 2: QUADRINHOS OCIDENTAIS & HALFTONE (HQ / Spider-Verse)
    // Bold stepped comic ink + crisp Ben-Day halftone dots in mid-shadow
    // -----------------------------------------------------------------------
    float bands = max(2.0, floor(uBands + 0.5));
    float ramp = clamp(rawNdotL * 0.65 + 0.35, 0.0, 1.0);
    float scaled = ramp * bands;
    float toon = clamp((floor(scaled) + smoothstep(0.45, 0.55, fract(scaled))) / bands, 0.0, 1.0);

    // Vibrant readable comic colors (NEVER black!)
    vec3 comicShadow = mix(albedo * 0.44, albedo * (uShadowTint * 1.4 + vec3(0.14)), 0.55);
    vec3 shaded = mix(comicShadow, litAlbedo * 1.04, toon);

    // Crisp Ben-Day halftone dots in shadow transition band
    float scale = max(24.0, uHalftoneScale > 1.0 ? uHalftoneScale : 46.0);
    vec2 cell = fract(screenCoord * vec2(scale * 1.65, scale)) - 0.5;
    float dist = length(cell);
    float midShadowZone = (1.0 - smoothstep(0.14, 0.56, ramp)) * smoothstep(0.02, 0.16, ramp);
    float dotRadius = midShadowZone * 0.38;
    float dotMask = (1.0 - smoothstep(dotRadius - 0.06, dotRadius + 0.04, dist)) * midShadowZone;
    shaded = mix(shaded, comicShadow * 0.55, dotMask * 0.55);

    // Bold ink specular pop
    float comicSpec = smoothstep(0.84, 0.90, pow(max(0.0, dot(N, H)), 20.0)) * uSpecularStrength * 0.55;
    vec3 rimContrib = uRimColor * crispRim * uRimIntensity * 0.55;

    finalCol = shaded + ambientBounce * 0.35 + uKeyLightColor * comicSpec + rimContrib;

  } else if (uShaderMode < 3.5) {
    // -----------------------------------------------------------------------
    // MODE 3: ARCANE / SEA OF THIEVES PAINTERLY STYLIZED PBR
    // Soft wrapped hand-painted diffuse + warm/cool color shift + satin specular
    // -----------------------------------------------------------------------
    float wrapped = clamp((rawNdotL + 0.38) / 1.38, 0.0, 1.0);
    float painterlyCurve = smoothstep(0.02, 0.96, wrapped);
    vec3 coolShadow = mix(albedo * 0.46, albedo * (uShadowTint * 1.4 + vec3(0.18)), 0.50);
    vec3 diffuse = mix(coolShadow, litAlbedo, painterlyCurve);

    // Subtle painterly warm skin bounce near shadow edge
    float subBand = pow(1.0 - abs(rawNdotL - 0.08), 4.0) * 0.18;
    vec3 warmShift = albedo * vec3(1.12, 0.86, 0.74) * subBand * uKeyLightIntensity;

    // Soft satin Blinn-Phong specular
    float spec = pow(max(0.0, dot(N, H)), 22.0) * (0.22 + uSpecularStrength * 0.55);
    vec3 rimContrib = uRimColor * softRim * uRimIntensity * 0.42;

    finalCol = diffuse + warmShift + ambientBounce * 0.42 + uKeyLightColor * spec + rimContrib;

  } else {
    // -----------------------------------------------------------------------
    // MODE 4: ANIMAÇÃO 2D QUANTIZADA (Bright Stepped 2D / Pixel Palette)
    // Vibrant stepped 2D animation with crisp palette quantization (NEVER dark blue!)
    // -----------------------------------------------------------------------
    float bands = max(3.0, floor(uBands + 0.5));
    float ramp = clamp(rawNdotL * 0.55 + 0.45, 0.0, 1.0);
    float toon = floor(ramp * bands + 0.15) / bands;
    vec3 brightShadow = mix(albedo * 0.56, albedo * (uShadowTint * 1.4 + vec3(0.22)), 0.45);
    vec3 shaded = mix(brightShadow, litAlbedo * 1.02, clamp(toon, 0.0, 1.0));

    float q = max(6.0, uQuantizeSteps > 1.0 ? uQuantizeSteps : 10.0);
    vec3 combined = shaded + ambientBounce * 0.32 + uRimColor * crispRim * uRimIntensity * 0.35;
    finalCol = floor(combined * q + 0.5) / q;
  }

  finalCol *= uExposure;
  // Gentle filmic shoulder prevents blown-out highlights while preserving vibrant colors
  finalCol = finalCol / (vec3(1.0) + finalCol * 0.18);

  gl_FragColor = vec4(finalCol, 1.0);
  #include <colorspace_fragment>
}
`;

const SKINNED_MORPH_OUTLINE_VERTEX_SHADER = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>

uniform float uThickness;
uniform float uOutlineScale;

void main() {
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>

  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>

  // Cap physical extrusion so crisp ink outlines never swallow delicate facial features
  float physicalThickness = clamp(uThickness * uOutlineScale, 0.0, 0.0046);
  vec3 displaced = transformed + normalize(objectNormal) * physicalThickness;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

export function createOutlineMaterial(
  uniforms: ShaderUniformsConfig,
  scaleFactor = 0.22
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: uniforms.outlineThickness },
      uOutlineScale: { value: scaleFactor },
      uOutlineColor: { value: new THREE.Color(uniforms.outlineColor) },
    },
    vertexShader: SKINNED_MORPH_OUTLINE_VERTEX_SHADER,
    fragmentShader: `
      uniform vec3 uOutlineColor;
      void main() {
        gl_FragColor = vec4(uOutlineColor, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createStylizedMaterial(
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  baseHex: string,
  albedoTexture: THREE.Texture | null,
  hasVertexColors = false,
  lighting: ViewportLightingConfig = DEFAULT_VIEWPORT_LIGHTING
): THREE.ShaderMaterial {
  const modeIdx = shaderPresetToModeIndex(preset.id);

  return new THREE.ShaderMaterial({
    vertexColors: hasVertexColors,
    uniforms: {
      uAlbedoMap: { value: albedoTexture },
      uHasMap: { value: albedoTexture ? 1.0 : 0.0 },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uShadowTint: { value: new THREE.Color(uniforms.shadowTint) },
      uRimColor: { value: new THREE.Color(uniforms.rimColor) },
      uBands: { value: uniforms.bands },
      uRimIntensity: { value: uniforms.rimIntensity },
      uHatchDensity: { value: uniforms.hatchDensity },
      uHatchStrength: { value: uniforms.hatchStrength },
      uHalftoneScale: { value: uniforms.halftoneScale },
      uQuantizeSteps: { value: uniforms.quantizeSteps },
      uSpecularStrength: { value: uniforms.specularStrength },
      uShaderMode: { value: modeIdx },
      uKeyLightDir: { value: lighting.keyLightDir.clone() },
      uKeyLightColor: { value: lighting.keyLightColor.clone() },
      uKeyLightIntensity: { value: lighting.keyLightIntensity },
      uExposure: { value: lighting.exposure },
      uAmbientLift: { value: lighting.ambientLift },
      uFillColor: { value: lighting.fillColor.clone() },
      uFillStrength: { value: lighting.fillStrength },
      uClayMode: { value: lighting.clayMode ? 1.0 : 0.0 },
      uAlphaCutoutOnly: { value: 0.0 },
    },
    vertexShader: SKINNED_MORPH_VERTEX_SHADER,
    fragmentShader: UNIFIED_STYLIZED_FRAGMENT_SHADER,
  });
}

export function updateStyledMaterialUniforms(
  mat: THREE.ShaderMaterial,
  uniforms: ShaderUniformsConfig,
  albedoTexture: THREE.Texture | null | undefined,
  lighting?: ViewportLightingConfig,
  shaderPresetId?: ShaderPresetId | string
): void {
  if (!mat.uniforms) return;
  if (albedoTexture !== undefined) {
    if (mat.uniforms.uAlbedoMap) mat.uniforms.uAlbedoMap.value = albedoTexture;
    if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = albedoTexture ? 1.0 : 0.0;
  }
  if (mat.uniforms.uShadowTint) mat.uniforms.uShadowTint.value.set(uniforms.shadowTint);
  if (mat.uniforms.uRimColor) mat.uniforms.uRimColor.value.set(uniforms.rimColor);
  if (mat.uniforms.uBands) mat.uniforms.uBands.value = uniforms.bands;
  if (mat.uniforms.uRimIntensity) mat.uniforms.uRimIntensity.value = uniforms.rimIntensity;
  if (mat.uniforms.uHatchDensity) mat.uniforms.uHatchDensity.value = uniforms.hatchDensity;
  if (mat.uniforms.uHatchStrength) mat.uniforms.uHatchStrength.value = uniforms.hatchStrength;
  if (mat.uniforms.uHalftoneScale) mat.uniforms.uHalftoneScale.value = uniforms.halftoneScale;
  if (mat.uniforms.uQuantizeSteps) mat.uniforms.uQuantizeSteps.value = uniforms.quantizeSteps;
  if (mat.uniforms.uSpecularStrength) mat.uniforms.uSpecularStrength.value = uniforms.specularStrength;
  if (mat.uniforms.uThickness) mat.uniforms.uThickness.value = uniforms.outlineThickness;
  if (mat.uniforms.uOutlineColor) mat.uniforms.uOutlineColor.value.set(uniforms.outlineColor);

  if (shaderPresetId && mat.uniforms.uShaderMode) {
    mat.uniforms.uShaderMode.value = shaderPresetToModeIndex(shaderPresetId);
  }

  if (lighting) {
    if (mat.uniforms.uKeyLightDir) mat.uniforms.uKeyLightDir.value.copy(lighting.keyLightDir);
    if (mat.uniforms.uKeyLightColor) mat.uniforms.uKeyLightColor.value.copy(lighting.keyLightColor);
    if (mat.uniforms.uKeyLightIntensity) mat.uniforms.uKeyLightIntensity.value = lighting.keyLightIntensity;
    if (mat.uniforms.uExposure) mat.uniforms.uExposure.value = lighting.exposure;
    if (mat.uniforms.uAmbientLift) mat.uniforms.uAmbientLift.value = lighting.ambientLift;
    if (mat.uniforms.uFillColor) mat.uniforms.uFillColor.value.copy(lighting.fillColor);
    if (mat.uniforms.uFillStrength) mat.uniforms.uFillStrength.value = lighting.fillStrength;
    if (mat.uniforms.uClayMode) mat.uniforms.uClayMode.value = lighting.clayMode ? 1.0 : 0.0;
  }
}
