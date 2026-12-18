#!/usr/bin/env python3
"""Headless Blender pipeline orchestrator for Goblin Model Studio / CharForge."""
import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import bpy
from build_base_human import build_base_human
from build_rig_and_anims import build_rig_and_anims
from build_outfit_kits import build_outfit_kits
from build_accessories import build_accessories
from apply_shaders_eevee import apply_shaders_eevee
from export_godot_glb import export_godot_bundle


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--shader", default=None)
    parser.add_argument("--godot", action="store_true")
    parser.add_argument("--render-preview", action="store_true")
    return parser.parse_args(argv)


def load_project_from_sqlite(db_path: Path, project_id: str) -> dict:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    project = dict(cur.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone())
    prop_row = cur.execute("SELECT * FROM scan_proportions WHERE project_id = ? LIMIT 1", (project_id,)).fetchone()
    proportions = dict(prop_row) if prop_row else {}
    kits = [dict(r) for r in cur.execute("SELECT * FROM outfit_kits WHERE project_id = ? ORDER BY kit_number ASC", (project_id,)).fetchall()]
    accessories = [dict(r) for r in cur.execute("SELECT * FROM accessories WHERE project_id = ?", (project_id,)).fetchall()]
    textures = [dict(r) for r in cur.execute("SELECT * FROM generated_textures WHERE project_id = ?", (project_id,)).fetchall()]
    anims = [dict(r) for r in cur.execute("SELECT * FROM rig_animations WHERE project_id = ?", (project_id,)).fetchall()]
    conn.close()

    return {
        "project": project,
        "proportions": proportions,
        "kits": kits,
        "accessories": accessories,
        "textures": textures,
        "animations": anims,
    }


def main():
    args = parse_args()
    manifest_path = Path(args.manifest).resolve()
    workspace_root = manifest_path.parent
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    db_path = workspace_root / manifest.get("sqlite_path", "data/charforge.sqlite")
    project_id = manifest["project_id"]
    shader_id = args.shader or manifest.get("shader_id", "noir_wolf_among_us")
    slug = manifest.get("slug", "character")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = load_project_from_sqlite(db_path, project_id)

    base_meshes = build_base_human(data["proportions"])
    armature_obj = build_rig_and_anims(base_meshes, data["proportions"], data["animations"])
    kit_groups = build_outfit_kits(base_meshes["body"], armature_obj, data["kits"])
    acc_objects = build_accessories(armature_obj, data["accessories"])

    apply_shaders_eevee(
        workspace_root,
        shader_id,
        data["textures"],
        [base_meshes["body"], base_meshes["underwear"]] + kit_groups + acc_objects,
    )

    out_dir = workspace_root / "output"
    out_dir.mkdir(parents=True, exist_ok=True)
    blend_path = out_dir / f"{slug}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

    if args.godot or manifest.get("export_godot", True):
        export_godot_bundle(workspace_root, slug, armature_obj, kit_groups, acc_objects, shader_id)

    print(f"[CharForge] Pipeline complete: {blend_path}")


if __name__ == "__main__":
    main()
