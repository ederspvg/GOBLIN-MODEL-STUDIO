import math
import bpy


def build_rig_and_anims(base_meshes: dict, proportions: dict, animations: list):
    total_h = float(proportions.get("total_height_m", 1.65))
    sh_ratio = float(proportions.get("shoulder_width_ratio", 1.0))
    leg_ratio = float(proportions.get("leg_length_ratio", 1.0))

    arm_data = bpy.data.armatures.new("Skeleton3D")
    arm_obj = bpy.data.objects.new("Skeleton3D", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    hip_y = total_h * 0.48 * leg_ratio
    sh_y = total_h * 0.78
    head_y = total_h * 0.91

    def add_bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        if parent:
            b.parent = parent
        return b

    root = add_bone("Root", (0, 0, 0), (0, 0, 0.12))
    hips = add_bone("Hips", (0, 0, hip_y), (0, 0, hip_y + 0.12), root)
    spine = add_bone("Spine", (0, 0, hip_y + 0.12), (0, 0, total_h * 0.65), hips)
    chest = add_bone("Chest", (0, 0, total_h * 0.65), (0, 0, sh_y), spine)
    neck = add_bone("Neck", (0, 0, sh_y), (0, 0, head_y - 0.05), chest)
    add_bone("Head", (0, 0, head_y - 0.05), (0, 0, total_h), neck)

    sh_x = 0.18 * sh_ratio
    for prefix, s in [("Left", -1.0), ("Right", 1.0)]:
        sh = add_bone(f"{prefix}Shoulder", (s * 0.05, 0, sh_y - 0.02), (s * sh_x, 0, sh_y - 0.02), chest)
        ua = add_bone(f"{prefix}UpperArm", (s * sh_x, 0, sh_y - 0.02), (s * (sh_x + 0.25), 0, sh_y - 0.03), sh)
        la = add_bone(f"{prefix}LowerArm", (s * (sh_x + 0.25), 0, sh_y - 0.03), (s * (sh_x + 0.50), 0, sh_y - 0.04), ua)
        add_bone(f"{prefix}Hand", (s * (sh_x + 0.50), 0, sh_y - 0.04), (s * (sh_x + 0.58), 0, sh_y - 0.04), la)

        ul = add_bone(f"{prefix}UpperLeg", (s * 0.095, 0, hip_y), (s * 0.095, 0, hip_y * 0.52), hips)
        ll = add_bone(f"{prefix}LowerLeg", (s * 0.095, 0, hip_y * 0.52), (s * 0.095, 0, 0.06), ul)
        ft = add_bone(f"{prefix}Foot", (s * 0.095, 0, 0.06), (s * 0.095, -0.10, 0.02), ll)
        add_bone(f"{prefix}Toes", (s * 0.095, -0.10, 0.02), (s * 0.095, -0.15, 0.02), ft)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent body and underwear with automatic weights
    for key in ("body", "underwear"):
        obj = base_meshes.get(key)
        if not obj:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        arm_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        try:
            bpy.ops.object.parent_set(type="ARMATURE_AUTO")
        except Exception:
            bpy.ops.object.parent_set(type="ARMATURE")

    # Create NLA animation tracks
    arm_obj.animation_data_create()
    clip_list = animations if animations else [
        {"clip_name": "T_Pose", "duration_sec": 1.0, "fps": 30},
        {"clip_name": "Idle_Breathing", "duration_sec": 2.4, "fps": 30},
        {"clip_name": "Walk_Cycle", "duration_sec": 1.2, "fps": 30},
        {"clip_name": "Run_Cycle", "duration_sec": 0.75, "fps": 30},
    ]

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for clip in clip_list:
        cname = clip.get("clip_name", "Idle_Breathing")
        frames = max(12, int(float(clip.get("duration_sec", 1.5)) * int(clip.get("fps", 30))))
        action = bpy.data.actions.new(name=cname)
        arm_obj.animation_data.action = action

        for pb in arm_obj.pose.bones:
            pb.rotation_mode = "XYZ"

        for f in range(0, frames + 1, max(1, frames // 4)):
            t = (f / frames) * math.pi * 2.0
            if cname == "Walk_Cycle" or cname == "Run_Cycle":
                amp = 0.45 if cname == "Walk_Cycle" else 0.75
                arm_obj.pose.bones["LeftUpperLeg"].rotation_euler.x = math.sin(t) * amp
                arm_obj.pose.bones["RightUpperLeg"].rotation_euler.x = -math.sin(t) * amp
                arm_obj.pose.bones["LeftUpperArm"].rotation_euler.x = -math.sin(t) * amp * 0.7
                arm_obj.pose.bones["RightUpperArm"].rotation_euler.x = math.sin(t) * amp * 0.7
            elif cname == "Idle_Breathing":
                arm_obj.pose.bones["Chest"].rotation_euler.x = math.sin(t) * 0.04
                arm_obj.pose.bones["Head"].rotation_euler.y = math.sin(t * 0.5) * 0.06
            elif cname == "Combat_Ready":
                arm_obj.pose.bones["LeftUpperArm"].rotation_euler.z = 0.65
                arm_obj.pose.bones["RightUpperArm"].rotation_euler.z = -0.65

            for bname in ("Chest", "Head", "LeftUpperArm", "RightUpperArm", "LeftUpperLeg", "RightUpperLeg"):
                if bname in arm_obj.pose.bones:
                    arm_obj.pose.bones[bname].keyframe_insert(data_path="rotation_euler", frame=f)

        track = arm_obj.animation_data.nla_tracks.new()
        track.name = cname
        track.strips.new(cname, 0, action)
        arm_obj.animation_data.action = None

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj
