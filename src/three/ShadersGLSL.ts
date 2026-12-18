import * as THREE from 'three';
import type { ShaderPresetRecord, ShaderUniformsConfig } from '../types/character';

export function createOutlineMaterial(uniforms: ShaderUniformsConfig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: uniforms.outlineThickness },
      uOutlineColor: { value: new THREE.Color(uniforms.outlineColor) },
    },
    vertexShader: `
      uniform float uThickness;
      void main() {
        vec3 displaced = position + normalize(normal) * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uOutlineColor;
      void main() {
        gl_FragColor = vec4(uOutlineColor, 1.0);
      }
    `,
  });
}

export function createStylizedMaterial(
  preset: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig,
  baseHex: string,
  albedoTexture: THREE.Texture | null
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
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
      uKeyLightDir: { value: new THREE.Vector3(0.55, 0.75, 0.65).normalize() },
    },
    vertexShader: preset.glsl_vertex,
    fragmentShader: preset.glsl_fragment,
  });
}

export function updateStyledMaterialUniforms(
  mat: THREE.ShaderMaterial,
  uniforms: ShaderUniformsConfig,
  albedoTexture: THREE.Texture | null
): void {
  if (!mat.uniforms) return;
  if (mat.uniforms.uAlbedoMap) mat.uniforms.uAlbedoMap.value = albedoTexture;
  if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = albedoTexture ? 1.0 : 0.0;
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
}
