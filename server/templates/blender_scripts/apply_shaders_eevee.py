import bpy
from pathlib import Path


def apply_shaders_eevee(workspace_root: Path, shader_id: str, textures: list, objects: list):
    albedo_img = None
    if textures:
        rel = textures[0].get("albedo_path")
        if rel and (workspace_root / rel).exists():
            albedo_img = bpy.data.images.load(str(workspace_root / rel))

    outline_mat = bpy.data.materials.new("Mat_InvertedHull_Outline")
    outline_mat.use_nodes = True
    outline_mat.use_backface_culling = True
    nodes = outline_mat.node_tree.nodes
    nodes.clear()
    out_node = nodes.new("ShaderNodeOutputMaterial")
    em = nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.02, 0.02, 0.03, 1.0)
    outline_mat.node_tree.links.new(em.outputs["Emission"], out_node.inputs["Surface"])

    for obj in objects:
        if not obj or obj.type != "MESH":
            continue
        for mat in obj.data.materials:
            mat.use_nodes = True
            nt = mat.node_tree
            nt.nodes.clear()
            out = nt.nodes.new("ShaderNodeOutputMaterial")
            bsdf = nt.nodes.new("ShaderNodeBsdfDiffuse")
            s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
            ramp = nt.nodes.new("ShaderNodeValToRGB")
            ramp.color_ramp.interpolation = "CONSTANT"
            ramp.color_ramp.elements[0].position = 0.0
            ramp.color_ramp.elements[0].color = (0.08, 0.14, 0.22, 1.0) if "noir" in shader_id else (0.35, 0.30, 0.42, 1.0)
            ramp.color_ramp.elements[1].position = 0.48
            ramp.color_ramp.elements[1].color = mat.diffuse_color

            nt.links.new(bsdf.outputs["BSDF"], s2rgb.inputs["Shader"])
            nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
            if albedo_img:
                tex = nt.nodes.new("ShaderNodeTexImage")
                tex.image = albedo_img
                mix = nt.nodes.new("ShaderNodeMixRGB")
                mix.blend_type = "MULTIPLY"
                mix.inputs["Fac"].default_value = 0.75
                nt.links.new(ramp.outputs["Color"], mix.inputs["Color1"])
                nt.links.new(tex.outputs["Color"], mix.inputs["Color2"])
                nt.links.new(mix.outputs["Color"], out.inputs["Surface"])
            else:
                nt.links.new(ramp.outputs["Color"], out.inputs["Surface"])

        if shader_id in ("noir_wolf_among_us", "anime_cel_shader", "western_comic_ink", "retro_2d_quantized"):
            obj.data.materials.append(outline_mat)
            sol = obj.modifiers.new(name="InvertedHullOutline", type="SOLIDIFY")
            sol.thickness = -0.012 if "noir" in shader_id else -0.007
            sol.use_flip_normals = True
            sol.material_offset = len(obj.data.materials) - 1
