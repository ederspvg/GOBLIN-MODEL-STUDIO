import type { ShaderPresetRecord, ShaderUniformsConfig } from '../types/character.ts';

function hexToVec3Literal(hex: string | undefined, fallback: [number, number, number]): string {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `vec3(${fallback[0].toFixed(3)}, ${fallback[1].toFixed(3)}, ${fallback[2].toFixed(3)})`;
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return `vec3(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`;
}

function hexToColorLiteral(hex: string | undefined, fallback: [number, number, number]): string {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `Color(${fallback[0].toFixed(3)}, ${fallback[1].toFixed(3)}, ${fallback[2].toFixed(3)}, 1.0)`;
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return `Color(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}, 1.0)`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
}

export interface GodotNoirUniformValues {
  bands: number;
  shadow_threshold: number;
  shadow_smoothness: number;
  shadow_color_hex: string;
  rim_color_hex: string;
  rim_intensity: number;
  rim_power: number;
  hatch_density: number;
  hatch_strength: number;
  hatch_fade_start: number;
  hatch_fade_end: number;
  outline_thickness: number;
  outline_color_hex: string;
  specular_strength: number;
  preserve_dark_blacks: number;
  black_luma_ceiling: number;
}

export function deriveGodotNoirUniforms(u: ShaderUniformsConfig): GodotNoirUniformValues {
  const bands = Math.round(clamp(u.bands ?? 3, 2, 5));
  return {
    bands,
    shadow_threshold: 0.44,
    shadow_smoothness: bands <= 2 ? 0.035 : 0.06,
    shadow_color_hex: (u.shadowTint || '#2A3A54').toUpperCase(),
    rim_color_hex: (u.rimColor || '#93C5FD').toUpperCase(),
    rim_intensity: Number(clamp(u.rimIntensity ?? 0.36, 0, 1.5).toFixed(3)),
    rim_power: 3.2,
    hatch_density: Number(clamp(u.hatchDensity ?? 20.0, 4, 48).toFixed(2)),
    hatch_strength: Number(clamp(u.hatchStrength ?? 0.32, 0, 1).toFixed(3)),
    hatch_fade_start: 2.5,
    hatch_fade_end: 9.5,
    outline_thickness: Number(clamp(u.outlineThickness ?? 0.011, 0, 0.035).toFixed(4)),
    outline_color_hex: (u.outlineColor || '#121318').toUpperCase(),
    specular_strength: Number(clamp(u.specularStrength ?? 0.25, 0, 1.5).toFixed(3)),
    preserve_dark_blacks: 1.0,
    black_luma_ceiling: 0.085,
  };
}

/**
 * Valid Godot 4.8 `gl_compatibility` spatial shader (`uuh_noir_toon.gdshader`)
 * for Noir 2D-in-3D graphic novel rendering (The Wolf Among Us / UUH style):
 * - Posterized quantized shadow bands with `shadow_threshold` & `shadow_smoothness`
 * - Colored Fresnel rim light
 * - Optional distance-faded hatching / ruled ink lines in deep shadow
 * - Optional albedo / roughness / normal maps with safe missing-texture guards
 * - Strict black/pupil preservation (`preserve_dark_blacks` so black pupils/irises never wash out)
 */
export function buildGodotNoirToonShader(u?: ShaderUniformsConfig): string {
  const vals = deriveGodotNoirUniforms(
    u || {
      bands: 3,
      outlineThickness: 0.011,
      outlineColor: '#121318',
      shadowTint: '#2A3A54',
      rimIntensity: 0.36,
      rimColor: '#93C5FD',
      hatchDensity: 20,
      hatchStrength: 0.32,
      halftoneScale: 0,
      quantizeSteps: 0,
      specularStrength: 0.25,
    }
  );
  const shadowVec = hexToVec3Literal(vals.shadow_color_hex, [0.165, 0.227, 0.329]);
  const rimVec = hexToVec3Literal(vals.rim_color_hex, [0.576, 0.773, 0.992]);

  return `shader_type spatial;
// Godot 4.8 — Compatível com renderer gl_compatibility (OpenGL 3.3 / WebGL2)
// Estilo: Noir 2D-in-3D (The Wolf Among Us / UUH) com preservação de pretos e pupilas
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_toon, specular_toon;

// --- Texturas opcionais (com guards para ausência de mapa) ---
uniform bool use_albedo_tex = true;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap, hint_default_white;
uniform vec4 albedo_tint : source_color = vec4(1.0, 1.0, 1.0, 1.0);

uniform bool use_roughness_tex = false;
uniform sampler2D roughness_tex : filter_linear_mipmap, hint_default_white;
uniform float roughness_value : hint_range(0.05, 1.0) = 0.82;

uniform bool use_normal_tex = false;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform float normal_scale : hint_range(0.0, 2.0) = 0.75;

// --- Quantização Noir (posterize) & Sombra ---
uniform float bands : hint_range(2.0, 5.0, 1.0) = ${vals.bands.toFixed(1)};
uniform float shadow_threshold : hint_range(0.05, 0.95) = ${vals.shadow_threshold.toFixed(3)};
uniform float shadow_smoothness : hint_range(0.005, 0.25) = ${vals.shadow_smoothness.toFixed(3)};
uniform vec3 shadow_color : source_color = ${shadowVec};
uniform float shadow_mix_strength : hint_range(0.0, 1.0) = 0.72;

// --- Rim Light Colorido ---
uniform vec3 rim_color : source_color = ${rimVec};
uniform float rim_intensity : hint_range(0.0, 1.5) = ${vals.rim_intensity.toFixed(3)};
uniform float rim_power : hint_range(1.2, 6.0) = ${vals.rim_power.toFixed(2)};

// --- Hachura / Linhas de Nanquim (com atenuação por distância) ---
uniform float hatch_strength : hint_range(0.0, 1.0) = ${vals.hatch_strength.toFixed(3)};
uniform float hatch_density : hint_range(4.0, 48.0) = ${vals.hatch_density.toFixed(2)};
uniform float hatch_fade_start : hint_range(0.5, 15.0) = ${vals.hatch_fade_start.toFixed(2)};
uniform float hatch_fade_end : hint_range(2.0, 30.0) = ${vals.hatch_fade_end.toFixed(2)};
uniform vec3 ink_color : source_color = vec3(0.024, 0.027, 0.039);

// --- Especular & Preservação Estrita de Pretos (Pupilas / Traços Escuros) ---
uniform float specular_strength : hint_range(0.0, 1.5) = ${vals.specular_strength.toFixed(3)};
uniform float preserve_dark_blacks : hint_range(0.0, 1.0) = ${vals.preserve_dark_blacks.toFixed(2)};
uniform float black_luma_ceiling : hint_range(0.02, 0.20) = ${vals.black_luma_ceiling.toFixed(3)};

varying float v_cam_dist;
varying float v_dark_mask;

void vertex() {
    vec4 mv = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
    v_cam_dist = length(mv.xyz);
}

void fragment() {
    vec3 base_rgb = albedo_tint.rgb;
    float base_alpha = albedo_tint.a;
    if (use_albedo_tex) {
        vec4 tex = texture(albedo_tex, UV);
        base_rgb *= tex.rgb;
        base_alpha *= tex.a;
    }

    // Detecta pixels muito escuros (pupilas #040406, delineado, preto absoluto)
    // para que rim light / shadow tint nunca "lavem" ou acinzentem o preto.
    float luma = dot(base_rgb, vec3(0.2126, 0.7152, 0.0722));
    v_dark_mask = 1.0 - smoothstep(black_luma_ceiling * 0.35, black_luma_ceiling, luma);

    ALBEDO = base_rgb;
    ALPHA = base_alpha;
    METALLIC = 0.0;
    ROUGHNESS = use_roughness_tex
        ? clamp(texture(roughness_tex, UV).g * roughness_value, 0.05, 1.0)
        : roughness_value;

    if (use_normal_tex) {
        NORMAL_MAP = texture(normal_tex, UV).rgb;
        NORMAL_MAP_DEPTH = normal_scale;
    }
}

void light() {
    float ndotl_raw = dot(NORMAL, LIGHT) * 0.5 + 0.5;
    float lit_signal = clamp(ndotl_raw * ATTENUATION, 0.0, 1.0);

    // Transição principal de sombra + bandas posterizadas quantizadas
    float primary_band = smoothstep(
        shadow_threshold - shadow_smoothness,
        shadow_threshold + shadow_smoothness,
        lit_signal
    );
    float posterized = floor(lit_signal * bands) / max(1.0, bands - 1.0);
    float band_factor = clamp(mix(primary_band, posterized, 0.55), 0.0, 1.0);

    // Sombra colorida preservando pretos profundos (não lava pupilas nem roupas pretas)
    float dark_guard = 1.0 - (v_dark_mask * preserve_dark_blacks);
    vec3 tinted_shadow = mix(ALBEDO * 0.38, ALBEDO * shadow_color * 1.45, shadow_mix_strength * dark_guard);
    vec3 lit_albedo = ALBEDO * LIGHT_COLOR;
    vec3 cel_col = mix(tinted_shadow, lit_albedo, band_factor);

    // Hachura / linhas de nanquim apenas na sombra e atenuadas pela distância da câmera
    if (hatch_strength > 0.001) {
        float dist_fade = 1.0 - smoothstep(hatch_fade_start, max(hatch_fade_start + 0.1, hatch_fade_end), v_cam_dist);
        float diag_a = sin((SCREEN_UV.x + SCREEN_UV.y) * hatch_density * 28.0);
        float diag_b = sin((SCREEN_UV.x - SCREEN_UV.y) * hatch_density * 28.0);
        float mid_shadow = 1.0 - smoothstep(shadow_threshold * 0.45, shadow_threshold + 0.08, lit_signal);
        float deep_shadow = 1.0 - smoothstep(0.05, shadow_threshold * 0.65, lit_signal);
        float hatch_lines =
            smoothstep(0.45, 0.78, diag_a) * mid_shadow * 0.65 +
            smoothstep(0.55, 0.85, diag_b) * deep_shadow * 0.85;
        float ink_factor = clamp(hatch_lines * hatch_strength * dist_fade, 0.0, 0.85);
        cel_col = mix(cel_col, ink_color, ink_factor);
    }

    // Rim light colorido na silhueta (suprimido em pixels de pupila/preto puro)
    float fresnel = pow(1.0 - max(0.0, dot(NORMAL, VIEW)), rim_power);
    float rim_cut = smoothstep(0.40, 0.62, fresnel) * smoothstep(0.15, 0.75, lit_signal + 0.25);
    vec3 rim_contrib = rim_color * rim_cut * rim_intensity * 0.50 * dark_guard;

    // Especular toon discreto (preserva brilho nítido no olho sem acinzentar a pupila)
    vec3 H = normalize(LIGHT + VIEW);
    float spec = pow(max(0.0, dot(NORMAL, H)), mix(48.0, 12.0, ROUGHNESS));
    float spec_cut = smoothstep(0.65, 0.76, spec) * specular_strength * ATTENUATION;

    DIFFUSE_LIGHT += cel_col + rim_contrib;
    SPECULAR_LIGHT += LIGHT_COLOR * spec_cut * 0.35;
}
`;
}

/**
 * Companion inverted-hull outline pass (`uuh_noir_outline.gdshader`)
 * Assign as `next_pass` on the `ShaderMaterial` using `uuh_noir_toon.gdshader`.
 */
export function buildGodotNoirOutlineShader(u?: ShaderUniformsConfig): string {
  const vals = deriveGodotNoirUniforms(
    u || {
      bands: 3,
      outlineThickness: 0.011,
      outlineColor: '#121318',
      shadowTint: '#2A3A54',
      rimIntensity: 0.36,
      rimColor: '#93C5FD',
      hatchDensity: 20,
      hatchStrength: 0.32,
      halftoneScale: 0,
      quantizeSteps: 0,
      specularStrength: 0.25,
    }
  );
  const outlineVec = hexToVec3Literal(vals.outline_color_hex, [0.071, 0.075, 0.094]);

  return `shader_type spatial;
// Godot 4.8 gl_compatibility — Pass de Contorno Noir (anexar como next_pass)
render_mode unshaded, cull_front, depth_draw_opaque;

uniform float outline_thickness : hint_range(0.0, 0.035) = ${vals.outline_thickness.toFixed(4)};
uniform vec3 outline_color : source_color = ${outlineVec};
uniform float distance_compensation : hint_range(0.0, 1.0) = 0.25;

void vertex() {
    float cam_dist = length((MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz);
    float scale_factor = mix(1.0, clamp(cam_dist * 0.45, 0.5, 2.2), distance_compensation);
    VERTEX += NORMAL * outline_thickness * scale_factor;
}

void fragment() {
    ALBEDO = outline_color;
}
`;
}

export function buildGodotInstantiationExample(
  characterSlug: string,
  u: ShaderUniformsConfig
): string {
  const vals = deriveGodotNoirUniforms(u);
  const shadowColor = hexToColorLiteral(vals.shadow_color_hex, [0.165, 0.227, 0.329]);
  const rimColor = hexToColorLiteral(vals.rim_color_hex, [0.576, 0.773, 0.992]);
  const outlineColor = hexToColorLiteral(vals.outline_color_hex, [0.071, 0.075, 0.094]);

  return `# Exemplo Godot 4.8 (GDScript) — Aplicar uuh_noir_toon.gdshader + contorno em ${characterSlug}
extends Node3D

@export var toon_shader: Shader = preload("res://shaders/uuh_noir_toon.gdshader")
@export var outline_shader: Shader = preload("res://shaders/uuh_noir_outline.gdshader")

func apply_noir_material(mesh_instance: MeshInstance3D, surface_idx: int, diffuse_tex: Texture2D, tint_rgb: Color, is_eye := false) -> void:
    var mat := ShaderMaterial.new()
    mat.shader = toon_shader

    # Textura difusa opcional (com guard seguro quando null)
    mat.set_shader_parameter("use_albedo_tex", diffuse_tex != null)
    if diffuse_tex != null:
        mat.set_shader_parameter("albedo_tex", diffuse_tex)
    mat.set_shader_parameter("albedo_tint", tint_rgb)

    # Preset Noir atual exportado pelo Goblin Model Studio
    mat.set_shader_parameter("bands", ${vals.bands.toFixed(1)})
    mat.set_shader_parameter("shadow_threshold", ${vals.shadow_threshold.toFixed(3)})
    mat.set_shader_parameter("shadow_smoothness", ${vals.shadow_smoothness.toFixed(3)})
    mat.set_shader_parameter("shadow_color", ${shadowColor})
    mat.set_shader_parameter("rim_color", ${rimColor})
    mat.set_shader_parameter("rim_intensity", ${vals.rim_intensity.toFixed(3)})
    mat.set_shader_parameter("hatch_density", ${vals.hatch_density.toFixed(2)})
    mat.set_shader_parameter("hatch_strength", 0.0 if is_eye else ${vals.hatch_strength.toFixed(3)})
    mat.set_shader_parameter("specular_strength", 0.75 if is_eye else ${vals.specular_strength.toFixed(3)})
    mat.set_shader_parameter("preserve_dark_blacks", ${vals.preserve_dark_blacks.toFixed(2)})
    mat.set_shader_parameter("black_luma_ceiling", ${vals.black_luma_ceiling.toFixed(3)})

    # Contorno invertido (next_pass) — desativado nos olhos para não borrar a esclera
    if not is_eye and ${vals.outline_thickness.toFixed(4)} > 0.0:
        var outline_mat := ShaderMaterial.new()
        outline_mat.shader = outline_shader
        outline_mat.set_shader_parameter("outline_thickness", ${vals.outline_thickness.toFixed(4)})
        outline_mat.set_shader_parameter("outline_color", ${outlineColor})
        mat.next_pass = outline_mat

    mesh_instance.set_surface_override_material(surface_idx, mat)
`;
}

export function buildGodotNoirShaderMarkdownSection(
  characterSlug: string,
  activeShader: ShaderPresetRecord,
  uniforms: ShaderUniformsConfig
): string[] {
  const vals = deriveGodotNoirUniforms(uniforms);
  const lines: string[] = [];

  lines.push('## 10. Shader Noir 2D-in-3D para Godot 4.8 (`gl_compatibility`)');
  lines.push('');
  lines.push(
    `> Preset ativo no estúdio: **${activeShader.name}** (\`${activeShader.id}\`) · Compatível com **Godot 4.8 (\`gl_compatibility\`)**, com bandas quantizadas posterizadas, rim light colorido, hachura opcional com fade de distância, guards de textura ausente e preservação estrita de pretos/pupilas (\`preserve_dark_blacks = 1.0\`).`
  );
  lines.push('');
  lines.push('### Uniforms Atuais do Preset');
  lines.push('');
  lines.push('| Uniform | Valor Atual | Papel no Pipeline |');
  lines.push('| :--- | :--- | :--- |');
  lines.push(`| \`bands\` | \`${vals.bands}\` | Quantidade de bandas posterizadas de luz/sombra |`);
  lines.push(`| \`shadow_threshold\` | \`${vals.shadow_threshold}\` | Limiar de corte entre luz e sombra |`);
  lines.push(`| \`shadow_smoothness\` | \`${vals.shadow_smoothness}\` | Suavidade da transição da borda de sombra |`);
  lines.push(`| \`shadow_color\` | \`${vals.shadow_color_hex}\` | Tint frio/noir da área sombreada |`);
  lines.push(`| \`rim_color\` / \`rim_intensity\` | \`${vals.rim_color_hex}\` · \`${vals.rim_intensity}\` | Recorte de silhueta Fresnel colorido |`);
  lines.push(`| \`hatch_strength\` / \`hatch_density\` | \`${vals.hatch_strength}\` · \`${vals.hatch_density}\` | Hachura de nanquim na sombra (com fade \`${vals.hatch_fade_start}m..${vals.hatch_fade_end}m\`) |`);
  lines.push(`| \`outline_thickness\` / \`outline_color\` | \`${vals.outline_thickness}\` · \`${vals.outline_color_hex}\` | Contorno inverted-hull no \`next_pass\` |`);
  lines.push(`| \`preserve_dark_blacks\` / \`black_luma_ceiling\` | \`${vals.preserve_dark_blacks}\` · \`${vals.black_luma_ceiling}\` | Impede que pupilas (#040406) e pretos profundos lavem ou acinzentem |`);
  lines.push('');
  lines.push('### Código-Fonte Completo — `res://shaders/uuh_noir_toon.gdshader`');
  lines.push('');
  lines.push('```gdshader');
  lines.push(buildGodotNoirToonShader(uniforms).trimEnd());
  lines.push('```');
  lines.push('');
  lines.push('### Contorno (`next_pass`) — `res://shaders/uuh_noir_outline.gdshader`');
  lines.push('');
  lines.push('```gdshader');
  lines.push(buildGodotNoirOutlineShader(uniforms).trimEnd());
  lines.push('```');
  lines.push('');
  lines.push('### Exemplo de Instanciação no Godot 4.8 (Material + Parâmetros)');
  lines.push('');
  lines.push('```gdscript');
  lines.push(buildGodotInstantiationExample(characterSlug, uniforms).trimEnd());
  lines.push('```');
  lines.push('');

  return lines;
}
