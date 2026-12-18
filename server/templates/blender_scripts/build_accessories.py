import json
import bmesh
import bpy
from mathutils import Matrix


def _hex_to_rgba(hex_str: str):
    h = (hex_str or "#D4A359").lstrip("#")
    if len(h) != 6:
        return (0.83, 0.64, 0.35, 1.0)
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0, 1.0)


def build_accessories(armature_obj, accessories: list) -> list:
    acc_objects = []
    for acc in accessories:
        name = acc.get("name", "Accessory")
        bone_name = acc.get("attach_bone", "Head")
        bounds = json.loads(acc.get("views_3_bounds_json", "{}"))
        offset = json.loads(acc.get("offset_transform_json", "{}"))
        cfg = json.loads(acc.get("mesh_config_json", "{}"))

        w = float(bounds.get("front", {}).get("width", 0.2))
        h = float(bounds.get("front", {}).get("height", 0.2))
        d = float(bounds.get("side", {}).get("depth", 0.2))

        bm = bmesh.new()
        archetype = cfg.get("shape_archetype", "")
        if "hat" in archetype or acc.get("category") == "headgear":
            bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=w * 0.55, radius2=w * 0.52, depth=0.02)
            bmesh.ops.create_cone(
                bm,
                cap_ends=True,
                segments=16,
                radius1=w * 0.32,
                radius2=w * 0.28,
                depth=h * 0.85,
                matrix=Matrix.Translation((0, 0, h * 0.42)),
            )
        elif "dagger" in archetype or acc.get("category") == "weapon":
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=w * 0.35, radius2=0.005, depth=h)
        else:
            bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((w, d, h, 1.0)))

        mesh = bpy.data.meshes.new(f"AccMesh_{name}")
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(f"Acc_{name}", mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = armature_obj
        if bone_name in armature_obj.data.bones:
            obj.parent_type = "BONE"
            obj.parent_bone = bone_name

        obj.location = (float(offset.get("x", 0)), float(offset.get("z", 0)), float(offset.get("y", 0)))
        mat = bpy.data.materials.new(f"Mat_Acc_{name}")
        mat.use_nodes = True
        mat.diffuse_color = _hex_to_rgba(cfg.get("primary_hex", "#D4A359"))
        obj.data.materials.append(mat)
        acc_objects.append(obj)

    return acc_objects
