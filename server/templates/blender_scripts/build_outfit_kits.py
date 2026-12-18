import json
import bmesh
import bpy
from mathutils import Matrix


def _hex_to_rgba(hex_str: str):
    h = (hex_str or "#3B4252").lstrip("#")
    if len(h) != 6:
        return (0.25, 0.28, 0.34, 1.0)
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0, 1.0)


def build_outfit_kits(body_obj, armature_obj, kits: list) -> list:
    kit_objects = []
    for idx, kit in enumerate(kits):
        kit_num = int(kit.get("kit_number", idx + 1))
        kit_name = kit.get("kit_name", f"Kit_{kit_num:02d}")
        garments = json.loads(kit.get("garments_json", "[]"))

        bm = bmesh.new()
        for g in garments:
            slot = g.get("slot", "torso")
            fit = g.get("fit", "regular")
            inflate = 0.018 if fit == "tight" else (0.042 if fit == "oversized" else 0.028)
            if slot in ("torso", "outerwear"):
                bmesh.ops.create_cone(
                    bm,
                    cap_ends=True,
                    segments=16,
                    radius1=0.145 + inflate,
                    radius2=0.175 + inflate,
                    depth=0.42 * float(g.get("length_ratio", 1.0)),
                    matrix=Matrix.Translation((0, 0, 1.02)),
                )
            elif slot == "legs":
                for sx in (-0.095, 0.095):
                    bmesh.ops.create_cone(
                        bm,
                        cap_ends=True,
                        segments=12,
                        radius1=0.065 + inflate * 0.5,
                        radius2=0.085 + inflate * 0.5,
                        depth=0.68,
                        matrix=Matrix.Translation((sx, 0, 0.44)),
                    )
            elif slot == "footwear":
                for sx in (-0.095, 0.095):
                    bmesh.ops.create_cube(
                        bm,
                        size=0.12,
                        matrix=Matrix.Translation((sx, -0.04, 0.06)) @ Matrix.Diagonal((0.9, 1.7, 0.85, 1.0)),
                    )

        mesh = bpy.data.meshes.new(f"KitMesh_{kit_num:02d}")
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(f"Kit_{kit_num:02d}_{kit_name}", mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = armature_obj

        primary_col = garments[0].get("primary_hex", "#3B4252") if garments else "#3B4252"
        mat = bpy.data.materials.new(f"Mat_Kit_{kit_num:02d}")
        mat.use_nodes = True
        mat.diffuse_color = _hex_to_rgba(primary_col)
        obj.data.materials.append(mat)

        # Transfer armature weights via DATA_TRANSFER modifier
        mod_dt = obj.modifiers.new(name="TransferWeights", type="DATA_TRANSFER")
        mod_dt.object = body_obj
        mod_dt.use_vert_data = True
        mod_dt.data_types_verts = {"VGROUP_WEIGHTS"}

        # Side-by-side showcase offset for N kits comparison
        obj.location.x = idx * 1.6
        kit_objects.append(obj)

    return kit_objects
