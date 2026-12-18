import json
import bmesh
import bpy


def _hex_to_rgba(hex_str: str):
    h = (hex_str or "#6A8E58").lstrip("#")
    if len(h) != 6:
        return (0.4, 0.55, 0.35, 1.0)
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0, 1.0)


def _create_limb_segment(bm, p0, p1, r0, r1, segs=12):
    vec = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
    length = max(0.01, (vec[0] ** 2 + vec[1] ** 2 + vec[2] ** 2) ** 0.5)
    mat = bpy.context.scene.cursor.matrix.copy()
    from mathutils import Vector, Matrix
    v0 = Vector(p0)
    v1 = Vector(p1)
    mid = (v0 + v1) * 0.5
    direction = (v1 - v0).normalized()
    rot = direction.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    xform = Matrix.Translation(mid) @ rot
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=xform,
    )


def build_base_human(proportions: dict) -> dict:
    total_h = float(proportions.get("total_height_m", 1.65))
    sh_ratio = float(proportions.get("shoulder_width_ratio", 1.0))
    hip_ratio = float(proportions.get("hip_width_ratio", 0.9))
    waist_ratio = float(proportions.get("waist_width_ratio", 0.78))
    arm_ratio = float(proportions.get("arm_length_ratio", 1.0))
    leg_ratio = float(proportions.get("leg_length_ratio", 1.0))
    hand_scale = float(proportions.get("hand_scale", 1.0))
    foot_scale = float(proportions.get("foot_scale", 1.0))
    facial = json.loads(proportions.get("facial_landmarks_json", "{}"))
    underwear = json.loads(proportions.get("underwear_spec_json", "{}"))

    ear_point = float(facial.get("ear_pointiness", 0.2))
    skin_rgba = _hex_to_rgba(facial.get("skin_hex", "#6A8E58"))
    uw_rgba = _hex_to_rgba(underwear.get("primary_hex", "#2D3748"))

    # Base body mesh (clean animatable capsules/loops)
    bm = bmesh.new()
    hip_y = total_h * 0.48 * leg_ratio
    sh_y = total_h * 0.78
    head_y = total_h * 0.91

    # Torso & Hips
    _create_limb_segment(bm, (0, 0, hip_y), (0, 0, total_h * 0.62), 0.14 * hip_ratio, 0.115 * waist_ratio, 16)
    _create_limb_segment(bm, (0, 0, total_h * 0.62), (0, 0, sh_y), 0.115 * waist_ratio, 0.16 * sh_ratio, 16)
    # Neck & Head
    _create_limb_segment(bm, (0, 0, sh_y), (0, 0, head_y - 0.06), 0.055, 0.05, 12)
    from mathutils import Matrix
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.115, matrix=Matrix.Translation((0, 0, head_y)))

    # Stylized / Goblin ears
    if ear_point > 0.35:
        ear_len = 0.08 + ear_point * 0.12
        _create_limb_segment(bm, (-0.11, 0, head_y), (-0.11 - ear_len, -0.02, head_y + 0.03), 0.026, 0.005, 8)
        _create_limb_segment(bm, (0.11, 0, head_y), (0.11 + ear_len, -0.02, head_y + 0.03), 0.026, 0.005, 8)

    # Arms (T-pose along X axis)
    sh_x = 0.19 * sh_ratio
    arm_len = 0.54 * arm_ratio
    for side in (-1.0, 1.0):
        _create_limb_segment(bm, (side * sh_x, 0, sh_y - 0.02), (side * (sh_x + arm_len * 0.52), 0, sh_y - 0.03), 0.052, 0.044, 12)
        _create_limb_segment(bm, (side * (sh_x + arm_len * 0.52), 0, sh_y - 0.03), (side * (sh_x + arm_len), 0, sh_y - 0.04), 0.042, 0.032, 12)
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.042 * hand_scale, matrix=Matrix.Translation((side * (sh_x + arm_len + 0.03), 0, sh_y - 0.04)))

    # Legs
    for side in (-1.0, 1.0):
        lx = side * 0.095 * hip_ratio
        _create_limb_segment(bm, (lx, 0, hip_y), (lx, 0, hip_y * 0.52), 0.075, 0.056, 12)
        _create_limb_segment(bm, (lx, 0, hip_y * 0.52), (lx, 0, 0.06), 0.055, 0.038, 12)
        _create_limb_segment(bm, (lx, 0.02, 0.035), (lx, -0.10 * foot_scale, 0.025), 0.044 * foot_scale, 0.035 * foot_scale, 10)

    mesh = bpy.data.meshes.new("BaseHumanMesh")
    bm.to_mesh(mesh)
    bm.free()

    body_obj = bpy.data.objects.new("Character_BaseBody", mesh)
    bpy.context.collection.objects.link(body_obj)
    mat_skin = bpy.data.materials.new("Mat_BaseSkin")
    mat_skin.use_nodes = True
    mat_skin.diffuse_color = skin_rgba
    body_obj.data.materials.append(mat_skin)

    # Underwear layer (fitted cleanly over pelvis/chest)
    bm_uw = bmesh.new()
    _create_limb_segment(bm_uw, (0, 0, hip_y - 0.06), (0, 0, hip_y + 0.11), 0.148 * hip_ratio, 0.128 * waist_ratio, 16)
    uw_mesh = bpy.data.meshes.new("UnderwearMesh")
    bm_uw.to_mesh(uw_mesh)
    bm_uw.free()
    uw_obj = bpy.data.objects.new("Character_Underwear", uw_mesh)
    bpy.context.collection.objects.link(uw_obj)
    mat_uw = bpy.data.materials.new("Mat_Underwear")
    mat_uw.use_nodes = True
    mat_uw.diffuse_color = uw_rgba
    uw_obj.data.materials.append(mat_uw)

    return {"body": body_obj, "underwear": uw_obj}
