import type { ShaderPresetRecord, TexturePresetRecord } from '../../src/types/character.ts';

export const BUILTIN_SHADER_PRESETS: ShaderPresetRecord[] = [
  {
    id: 'noir_wolf_among_us',
    name: '2D Noir HQ (The Wolf Among Us)',
    category: 'Stylized 2D-in-3D',
    description:
      'Animação 2D noir em 3 bandas suaves, sombra azulada estilizada, hachuras sutis de nanquim apenas na sombra profunda e rim light limpo de silhueta.',
    uniforms_json: JSON.stringify({
      bands: 3,
      outlineThickness: 0.011,
      outlineColor: '#121318',
      shadowTint: '#2A3A54',
      rimIntensity: 0.36,
      rimColor: '#93C5FD',
      hatchDensity: 20.0,
      hatchStrength: 0.32,
      halftoneScale: 0.0,
      quantizeSteps: 0,
      specularStrength: 0.25,
    }),
    glsl_vertex: `
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying vec4 vScreenPos;

void main() {
  vUv = uv;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  vScreenPos = gl_Position;
}`,
    glsl_fragment: `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform float uBands;
uniform float uRimIntensity;
uniform float uHatchDensity;
uniform float uHatchStrength;
uniform vec3 uKeyLightDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying vec4 vScreenPos;

void main() {
  vec3 albedo = uHasMap > 0.5 ? texture2D(uAlbedoMap, vUv).rgb * uBaseColor : uBaseColor;
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uKeyLightDir);
  vec3 V = normalize(vViewPos);

  float ndotl = dot(N, L) * 0.5 + 0.5;
  float stepped = floor(ndotl * max(2.0, uBands)) / max(1.0, uBands - 1.0);
  stepped = clamp(stepped, 0.0, 1.0);

  vec3 litColor = mix(albedo * uShadowTint * 1.45, albedo * 1.08, stepped);

  // Hand-inked crosshatch in shadow regions
  vec2 screenUv = (vScreenPos.xy / max(0.001, vScreenPos.w)) * 0.5 + 0.5;
  float diagA = sin((screenUv.x + screenUv.y) * uHatchDensity * 28.0);
  float diagB = sin((screenUv.x - screenUv.y) * uHatchDensity * 28.0);
  float shadowMask = 1.0 - smoothstep(0.18, 0.52, ndotl);
  float deepShadowMask = 1.0 - smoothstep(0.05, 0.28, ndotl);
  float hatchA = smoothstep(0.45, 0.75, diagA) * shadowMask;
  float hatchB = smoothstep(0.55, 0.85, diagB) * deepShadowMask;
  float inkFactor = clamp((hatchA * 0.65 + hatchB * 0.85) * uHatchStrength, 0.0, 0.88);
  litColor = mix(litColor, vec3(0.03, 0.04, 0.06), inkFactor);

  // Dramatic noir rim highlight
  float rim = pow(1.0 - max(0.0, dot(N, normalize(vec3(0.0, 0.2, 1.0)))), 3.2);
  float rimCut = smoothstep(0.42, 0.62, rim) * smoothstep(0.25, 0.8, ndotl + 0.25);
  litColor += uRimColor * rimCut * uRimIntensity * 0.55;

  gl_FragColor = vec4(litColor, 1.0);
}`,
    godot_gdshader: `shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_toon, specular_toon;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform vec4 shadow_tint : source_color = vec4(0.086, 0.141, 0.220, 1.0);
uniform vec4 rim_color : source_color = vec4(0.368, 0.917, 0.831, 1.0);
uniform float bands : hint_range(2.0, 5.0, 1.0) = 3.0;
uniform float hatch_density : hint_range(4.0, 40.0) = 18.0;
uniform float hatch_strength : hint_range(0.0, 1.0) = 0.65;
uniform float rim_intensity : hint_range(0.0, 1.5) = 0.72;

void fragment() {
    vec4 tex = texture(albedo_tex, UV);
    ALBEDO = tex.rgb * base_tint.rgb;
    ROUGHNESS = 0.85;
    METALLIC = 0.0;
}

void light() {
    float ndotl = dot(NORMAL, LIGHT) * 0.5 + 0.5;
    float quantized = floor(ndotl * bands) / max(1.0, bands - 1.0);
    quantized = clamp(quantized, 0.0, 1.0);

    vec3 shadow_col = ALBEDO * shadow_tint.rgb * 1.45;
    vec3 lit_col = ALBEDO * LIGHT_COLOR * ATTENUATION;
    vec3 result = mix(shadow_col, lit_col, quantized);

    float diag_a = sin((SCREEN_UV.x + SCREEN_UV.y) * hatch_density * 28.0);
    float diag_b = sin((SCREEN_UV.x - SCREEN_UV.y) * hatch_density * 28.0);
    float shadow_mask = 1.0 - smoothstep(0.18, 0.52, ndotl * ATTENUATION);
    float deep_mask = 1.0 - smoothstep(0.05, 0.28, ndotl * ATTENUATION);
    float ink = clamp((smoothstep(0.45, 0.75, diag_a) * shadow_mask * 0.65 +
                       smoothstep(0.55, 0.85, diag_b) * deep_mask * 0.85) * hatch_strength, 0.0, 0.88);
    result = mix(result, vec3(0.03, 0.04, 0.06), ink);

    float rim = pow(1.0 - max(0.0, dot(NORMAL, VIEW)), 3.2);
    float rim_cut = smoothstep(0.42, 0.62, rim);
    DIFFUSE_LIGHT += result + rim_color.rgb * rim_cut * rim_intensity * 0.45;
}`,
    is_builtin: 1,
  },
  {
    id: 'anime_cel_shader',
    name: 'Anime Cel 2D (Cavaleiros / Genshin)',
    category: 'Anime / Eastern',
    description:
      'Visual de animação 2D nítido com borda quente alaranjada na transição da sombra, brilho estilizado e contorno fino limpo.',
    uniforms_json: JSON.stringify({
      bands: 2,
      outlineThickness: 0.007,
      outlineColor: '#1E152A',
      shadowTint: '#7C6286',
      rimIntensity: 0.38,
      rimColor: '#FFF1D6',
      hatchDensity: 0.0,
      hatchStrength: 0.0,
      halftoneScale: 0.0,
      quantizeSteps: 0,
      specularStrength: 0.55,
    }),
    glsl_vertex: `
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}`,
    glsl_fragment: `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform float uRimIntensity;
uniform float uSpecularStrength;
uniform vec3 uKeyLightDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;

void main() {
  vec3 albedo = uHasMap > 0.5 ? texture2D(uAlbedoMap, vUv).rgb * uBaseColor : uBaseColor;
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uKeyLightDir);
  vec3 V = normalize(vViewPos);
  vec3 H = normalize(L + V);

  float ndotl = dot(N, L);
  float cel = smoothstep(0.05, 0.11, ndotl);
  float warmEdge = smoothstep(-0.04, 0.08, ndotl) * (1.0 - smoothstep(0.08, 0.22, ndotl));

  vec3 shadowCol = albedo * mix(uShadowTint, vec3(0.62, 0.55, 0.72), 0.35);
  vec3 litCol = albedo * 1.06;
  vec3 col = mix(shadowCol, litCol, cel);
  col += vec3(0.24, 0.08, 0.06) * warmEdge * 0.45;

  float spec = pow(max(0.0, dot(N, H)), 28.0);
  float specBand = smoothstep(0.55, 0.62, spec) * uSpecularStrength;
  col += vec3(1.0, 0.98, 0.92) * specBand * 0.45;

  float rim = pow(1.0 - max(0.0, dot(N, normalize(vec3(0.0, 0.1, 1.0)))), 4.0);
  col += uRimColor * smoothstep(0.5, 0.7, rim) * uRimIntensity * 0.4;

  gl_FragColor = vec4(col, 1.0);
}`,
    godot_gdshader: `shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform vec4 shadow_tint : source_color = vec4(0.486, 0.345, 0.478, 1.0);
uniform vec4 rim_color : source_color = vec4(1.0, 0.945, 0.839, 1.0);
uniform float rim_intensity : hint_range(0.0, 1.5) = 0.45;
uniform float specular_strength : hint_range(0.0, 1.0) = 0.55;

void fragment() {
    ALBEDO = texture(albedo_tex, UV).rgb * base_tint.rgb;
}

void light() {
    float ndotl = dot(NORMAL, LIGHT);
    float cel = smoothstep(0.05, 0.11, ndotl) * ATTENUATION;
    float warm_edge = smoothstep(-0.04, 0.08, ndotl) * (1.0 - smoothstep(0.08, 0.22, ndotl));
    vec3 col = mix(ALBEDO * shadow_tint.rgb, ALBEDO * LIGHT_COLOR, cel);
    col += vec3(0.24, 0.08, 0.06) * warm_edge * 0.35;

    vec3 H = normalize(LIGHT + VIEW);
    float spec = smoothstep(0.55, 0.62, pow(max(0.0, dot(NORMAL, H)), 28.0));
    DIFFUSE_LIGHT += col;
    SPECULAR_LIGHT += LIGHT_COLOR * spec * specular_strength * 0.45;
}`,
    is_builtin: 1,
  },
  {
    id: 'western_comic_ink',
    name: 'Quadrinhos HQ & Halftone (Spider-Verse)',
    category: 'Western Comic',
    description:
      'Cores vibrantes de HQ com bandas marcadas, retícula Ben-Day limpa na penumbra e contorno de nanquim responsivo à luz.',
    uniforms_json: JSON.stringify({
      bands: 3,
      outlineThickness: 0.012,
      outlineColor: '#0E1016',
      shadowTint: '#363F66',
      rimIntensity: 0.42,
      rimColor: '#FDE047',
      hatchDensity: 0.0,
      hatchStrength: 0.0,
      halftoneScale: 46.0,
      quantizeSteps: 0,
      specularStrength: 0.38,
    }),
    glsl_vertex: `
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec4 vScreenPos;

void main() {
  vUv = uv;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vScreenPos = gl_Position;
}`,
    glsl_fragment: `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform float uBands;
uniform float uRimIntensity;
uniform float uHalftoneScale;
uniform vec3 uKeyLightDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec4 vScreenPos;

void main() {
  vec3 albedo = uHasMap > 0.5 ? texture2D(uAlbedoMap, vUv).rgb * uBaseColor : uBaseColor;
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uKeyLightDir);
  float ndotl = dot(N, L) * 0.5 + 0.5;
  float band = floor(ndotl * max(2.0, uBands)) / max(1.0, uBands - 1.0);

  vec2 screenUv = (vScreenPos.xy / max(0.001, vScreenPos.w)) * 0.5 + 0.5;
  vec2 grid = fract(screenUv * vec2(uHalftoneScale * 1.4, uHalftoneScale)) - 0.5;
  float dist = length(grid);
  float dotRadius = mix(0.42, 0.05, clamp(ndotl * 1.3, 0.0, 1.0));
  float halftone = step(dist, dotRadius) * (1.0 - smoothstep(0.35, 0.65, ndotl));

  vec3 col = mix(albedo * uShadowTint * 1.35, albedo * 1.12, band);
  col = mix(col, vec3(0.04, 0.04, 0.07), halftone * 0.55);

  float rim = pow(1.0 - max(0.0, dot(N, vec3(0.0, 0.15, 1.0))), 3.5);
  col += uRimColor * smoothstep(0.48, 0.68, rim) * uRimIntensity * 0.45;

  gl_FragColor = vec4(col, 1.0);
}`,
    godot_gdshader: `shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform vec4 shadow_tint : source_color = vec4(0.145, 0.169, 0.282, 1.0);
uniform float halftone_scale : hint_range(10.0, 90.0) = 42.0;
uniform float bands : hint_range(2.0, 5.0, 1.0) = 3.0;

void fragment() {
    ALBEDO = texture(albedo_tex, UV).rgb * base_tint.rgb;
}

void light() {
    float ndotl = (dot(NORMAL, LIGHT) * 0.5 + 0.5) * ATTENUATION;
    float band = floor(ndotl * bands) / max(1.0, bands - 1.0);
    vec2 grid = fract(SCREEN_UV * vec2(halftone_scale * 1.5, halftone_scale)) - 0.5;
    float dot_r = mix(0.42, 0.05, clamp(ndotl * 1.3, 0.0, 1.0));
    float halftone = step(length(grid), dot_r) * (1.0 - smoothstep(0.35, 0.65, ndotl));
    vec3 col = mix(ALBEDO * shadow_tint.rgb * 1.35, ALBEDO * LIGHT_COLOR, band);
    DIFFUSE_LIGHT += mix(col, vec3(0.04, 0.04, 0.07), halftone * 0.55);
}`,
    is_builtin: 1,
  },
  {
    id: 'stylized_pbr',
    name: 'Arcane / Sea of Thieves (Pintado PBR)',
    category: 'Stylized Painterly / PBR',
    description:
      'Iluminação suave estilo pintura 3D (Arcane / Sea of Thieves / Realista) com transição quente-fria natural, brilho acetinado e rim limpo.',
    uniforms_json: JSON.stringify({
      bands: 6,
      outlineThickness: 0.0,
      outlineColor: '#111827',
      shadowTint: '#434E68',
      rimIntensity: 0.35,
      rimColor: '#93C5FD',
      hatchDensity: 0.0,
      hatchStrength: 0.0,
      halftoneScale: 0.0,
      quantizeSteps: 0,
      specularStrength: 0.60,
    }),
    glsl_vertex: `
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}`,
    glsl_fragment: `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform vec3 uRimColor;
uniform float uRimIntensity;
uniform float uSpecularStrength;
uniform vec3 uKeyLightDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewPos;

void main() {
  vec3 albedo = uHasMap > 0.5 ? texture2D(uAlbedoMap, vUv).rgb * uBaseColor : uBaseColor;
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uKeyLightDir);
  vec3 V = normalize(vViewPos);
  vec3 H = normalize(L + V);

  float wrap = clamp((dot(N, L) + 0.35) / 1.35, 0.0, 1.0);
  vec3 hemi = mix(uShadowTint * 0.65, vec3(1.0, 0.98, 0.95), N.y * 0.5 + 0.5);
  vec3 col = albedo * (hemi * 0.42 + vec3(1.0, 0.96, 0.90) * wrap * 0.92);

  float spec = pow(max(0.0, dot(N, H)), 24.0) * uSpecularStrength;
  col += vec3(1.0, 0.98, 0.95) * spec * 0.38;

  float rim = pow(1.0 - max(0.0, dot(N, V)), 3.0);
  col += uRimColor * rim * uRimIntensity * 0.4;

  gl_FragColor = vec4(col, 1.0);
}`,
    godot_gdshader: `shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform float roughness_val : hint_range(0.0, 1.0) = 0.58;
uniform float rim_intensity : hint_range(0.0, 1.5) = 0.42;
uniform vec4 rim_color : source_color = vec4(0.576, 0.773, 0.992, 1.0);

void fragment() {
    ALBEDO = texture(albedo_tex, UV).rgb * base_tint.rgb;
    ROUGHNESS = roughness_val;
    float rim = pow(1.0 - max(0.0, dot(NORMAL, VIEW)), 3.0);
    EMISSION = rim_color.rgb * rim * rim_intensity * 0.32;
}`,
    is_builtin: 1,
  },
  {
    id: 'retro_2d_quantized',
    name: 'Animação 2D Quantizada (Paleta Crisp)',
    category: '2D Animation / Crisp',
    description:
      'Sombreamento 2D vivo com degraus limpos e paleta quantizada de animação clássica, sempre legível sob qualquer cor de lâmpada.',
    uniforms_json: JSON.stringify({
      bands: 4,
      outlineThickness: 0.009,
      outlineColor: '#161B26',
      shadowTint: '#3B4B6B',
      rimIntensity: 0.28,
      rimColor: '#E2E8F0',
      hatchDensity: 0.0,
      hatchStrength: 0.0,
      halftoneScale: 0.0,
      quantizeSteps: 10,
      specularStrength: 0.2,
    }),
    glsl_vertex: `
varying vec2 vUv;
varying vec3 vNormalWorld;

void main() {
  vUv = uv;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    glsl_fragment: `
uniform sampler2D uAlbedoMap;
uniform float uHasMap;
uniform vec3 uBaseColor;
uniform vec3 uShadowTint;
uniform float uQuantizeSteps;
uniform vec3 uKeyLightDir;

varying vec2 vUv;
varying vec3 vNormalWorld;

void main() {
  vec2 qUv = floor(vUv * 128.0) / 128.0;
  vec3 albedo = uHasMap > 0.5 ? texture2D(uAlbedoMap, qUv).rgb * uBaseColor : uBaseColor;
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uKeyLightDir);

  float ndotl = floor((dot(N, L) * 0.5 + 0.5) * 4.0) / 3.0;
  vec3 col = mix(albedo * uShadowTint * 1.4, albedo * 1.05, ndotl);
  float steps = max(3.0, uQuantizeSteps);
  col = floor(col * steps + 0.5) / steps;

  gl_FragColor = vec4(col, 1.0);
}`,
    godot_gdshader: `shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform sampler2D albedo_tex : source_color, filter_nearest;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform float quantize_steps : hint_range(3.0, 16.0, 1.0) = 6.0;

void fragment() {
    vec3 col = texture(albedo_tex, UV).rgb * base_tint.rgb;
    ALBEDO = floor(col * quantize_steps + 0.5) / quantize_steps;
    ROUGHNESS = 0.95;
}`,
    is_builtin: 1,
  },
];

export const BUILTIN_TEXTURE_PRESETS: TexturePresetRecord[] = [
  {
    id: 'noir_wolf_among_us',
    name: 'Noir Graphic Novel (The Wolf Among Us)',
    style_tag: 'noir_comic',
    prompt_modifier:
      'Telltale The Wolf Among Us style hand-inked comic texture, bold ink crease lines, crosshatched shadows, moody teal and amber highlights, clean UV atlas',
    maps_required_json: JSON.stringify(['albedo', 'ink_line', 'roughness']),
    resolution_px: 1024,
  },
  {
    id: 'anime_cel',
    name: 'Anime / Eastern Cel-Texture',
    style_tag: 'eastern_anime',
    prompt_modifier:
      'Clean anime cel-shaded texture atlas, smooth warm skin gradients, sharp hair specular bands, flat crisp fabric tones, minimal noise',
    maps_required_json: JSON.stringify(['albedo', 'roughness']),
    resolution_px: 1024,
  },
  {
    id: 'western_handpainted',
    name: 'Western Cartoon / Hand-Painted',
    style_tag: 'western_cartoon',
    prompt_modifier:
      'Stylized hand-painted cartoon diffuse texture with visible brush strokes, baked soft ambient occlusion in creases, saturated color harmony',
    maps_required_json: JSON.stringify(['albedo', 'normal', 'roughness']),
    resolution_px: 1024,
  },
  {
    id: 'realistic_pbr',
    name: 'PBR Realista (Albedo + Normal + Roughness)',
    style_tag: 'realistic',
    prompt_modifier:
      'Neutral unlit PBR albedo texture with micro-fabric weave, skin pores, leather grain, paired with matching normal and roughness maps',
    maps_required_json: JSON.stringify(['albedo', 'normal', 'roughness']),
    resolution_px: 1024,
  },
  {
    id: 'retro_2d_crisp',
    name: '2D / Pixel-Quantized Atlas',
    style_tag: 'chibi_stylized',
    prompt_modifier:
      'Crisp reduced-palette 2D sprite atlas texture, nearest-neighbor friendly color blocks, high readability at low resolutions',
    maps_required_json: JSON.stringify(['albedo', 'ink_line']),
    resolution_px: 512,
  },
];
