import shutil
from pathlib import Path
import bpy


def export_godot_bundle(
    workspace_root: Path,
    slug: str,
    armature_obj,
    kit_groups: list,
    acc_objects: list,
    shader_id: str,
):
    godot_dir = workspace_root / "output" / "godot_4_8_project"
    models_dir = godot_dir / "models"
    acc_dir = models_dir / "accessories"
    shaders_dir = godot_dir / "shaders"
    scripts_dir = godot_dir / "scripts"
    tex_dir = godot_dir / "textures"
    scenes_dir = godot_dir / "scenes"
    materials_dir = godot_dir / "materials"

    for d in (models_dir, acc_dir, shaders_dir, scripts_dir, tex_dir, scenes_dir, materials_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Copy Godot 4.8 shader & script templates into output/godot_4_8_project/
    tpl_root = workspace_root / "godot_4_8_templates"
    if (tpl_root / "shaders").exists():
        for f in (tpl_root / "shaders").glob("*.gdshader"):
            shutil.copy2(f, shaders_dir / f.name)
    if (tpl_root / "scripts").exists():
        for f in (tpl_root / "scripts").glob("*.gd"):
            shutil.copy2(f, scripts_dir / f.name)
    if (workspace_root / "textures").exists():
        for f in (workspace_root / "textures").glob("*.png"):
            shutil.copy2(f, tex_dir / f.name)

    # Export showcase glb (all N kits side by side)
    bpy.ops.export_scene.gltf(
        filepath=str(models_dir / f"{slug}_showcase_kits.glb"),
        export_format="GLB",
        export_animations=True,
        export_nla_strips=True,
    )

    # Center all kits at X=0 for rigged runtime model
    for obj in kit_groups:
        obj.location.x = 0.0

    bpy.ops.export_scene.gltf(
        filepath=str(models_dir / f"{slug}_rigged.glb"),
        export_format="GLB",
        export_animations=True,
        export_nla_strips=True,
    )

    print(f"[CharForge] Exported Godot 4.8 bundle to {godot_dir}")
