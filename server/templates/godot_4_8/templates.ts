export const OUTLINE_INVERTED_HULL_GDSHADER = `shader_type spatial;
render_mode cull_front, unshaded, depth_draw_opaque;

uniform float outline_thickness : hint_range(0.0, 0.05) = 0.015;
uniform vec4 outline_color : source_color = vec4(0.04, 0.04, 0.06, 1.0);

void vertex() {
    VERTEX += NORMAL * outline_thickness;
}

void fragment() {
    ALBEDO = outline_color.rgb;
}
`;

export const CHARACTER_RIG_CONTROLLER_GD = `extends Node3D
class_name GoblinCharacterRigController

@export var default_animation: String = "Idle_Breathing"
@export var active_kit_index: int = 1
@export var active_shader_preset: String = "noir_wolf_among_us"

@onready var anim_player: AnimationPlayer = get_node_or_null("AnimationPlayer")
@onready var skeleton: Skeleton3D = get_node_or_null("Skeleton3D")

func _ready() -> void:
\tset_outfit_kit(active_kit_index)
\tplay_animation(default_animation)

func set_outfit_kit(kit_index: int) -> void:
\tactive_kit_index = kit_index
\tfor child in get_children():
\t\tif child.name.begins_with("Kit_"):
\t\t\tvar idx_str := child.name.replace("Kit_", "")
\t\t\tchild.visible = (int(idx_str) == kit_index)

func toggle_accessory(acc_name: String, enabled: bool) -> void:
\tif skeleton == null:
\t\treturn
\tfor node in skeleton.get_children():
\t\tif node is BoneAttachment3D:
\t\t\tvar target := node.get_node_or_null(acc_name)
\t\t\tif target:
\t\t\t\ttarget.visible = enabled

func play_animation(anim_name: String) -> void:
\tif anim_player and anim_player.has_animation(anim_name):
\t\tanim_player.play(anim_name)

func set_shader_preset(shader_mat: ShaderMaterial) -> void:
\tfor mesh in find_children("*", "MeshInstance3D", true, false):
\t\tmesh.material_override = shader_mat
`;

export function buildGodotTscn(
  characterSlug: string,
  kitsCount: number,
  accessories: Array<{ name: string; attach_bone: string }>
): string {
  const safeSlug = characterSlug.replace(/[^a-zA-Z0-9_]/g, '_');
  const lines: string[] = [
    `[gd_scene load_steps=4 format=3]`,
    ``,
    `[ext_resource type="PackedScene" path="res://models/${safeSlug}_rigged.glb" id="1_glb"]`,
    `[ext_resource type="Script" path="res://scripts/character_rig_controller.gd" id="2_ctrl"]`,
    `[ext_resource type="Material" path="res://materials/${safeSlug}_active_shader.tres" id="3_mat"]`,
    ``,
    `[node name="${safeSlug}" instance=ExtResource("1_glb")]`,
    `script = ExtResource("2_ctrl")`,
    ``,
  ];

  for (let i = 1; i <= Math.max(1, kitsCount); i++) {
    const kitTag = `Kit_${String(i).padStart(2, '0')}`;
    lines.push(`[node name="${kitTag}" type="Node3D" parent="."]`);
    lines.push(`visible = ${i === 1 ? 'true' : 'false'}`);
    lines.push(``);
  }

  for (const acc of accessories) {
    const safeAcc = acc.name.replace(/[^a-zA-Z0-9_]/g, '_');
    lines.push(`[node name="Socket_${safeAcc}" type="BoneAttachment3D" parent="Skeleton3D"]`);
    lines.push(`bone_name = "${acc.attach_bone}"`);
    lines.push(``);
  }

  return lines.join('\n');
}

export function buildGodotTresMaterial(shaderId: string, albedoRelPath: string): string {
  return `[gd_resource type="ShaderMaterial" load_steps=3 format=3]

[ext_resource type="Shader" path="res://shaders/${shaderId}.gdshader" id="1_shader"]
[ext_resource type="Texture2D" path="res://${albedoRelPath}" id="2_albedo"]

[resource]
shader = ExtResource("1_shader")
shader_parameter/albedo_tex = ExtResource("2_albedo")
shader_parameter/base_tint = Color(1, 1, 1, 1)
`;
}
