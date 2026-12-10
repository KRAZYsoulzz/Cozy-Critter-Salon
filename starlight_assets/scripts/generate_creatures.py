import bpy
import math
import os

EXPORT_DIR = r"c:\Users\gagee\Downloads\Lilah Games\starlight_assets\exports"
os.makedirs(EXPORT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, rough=0.55, emissive=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        if emissive > 0.0 and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = rgba
            bsdf.inputs["Emission Strength"].default_value = emissive
    return m


def add_part(kind, loc, scale, mat, rot=(0, 0, 0), subdivs=3, bone_name="Body"):
    if kind == "sphere":
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivs, radius=1.0, location=loc, rotation=rot)
    elif kind == "cyl":
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=scale[0], radius2=scale[1], depth=scale[2], location=loc, rotation=rot)
        o = bpy.context.active_object
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.materials.append(mat)
        o["target_bone"] = bone_name
        return o
    o = bpy.context.active_object
    o.scale = scale
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(mat)
    o["target_bone"] = bone_name
    return o


def rig_and_export(parts, bone_defs, filename, bounce_amp=0.08, wing_flap=False):
    # Merge meshes while keeping vertex group assignments per part
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        bname = o["target_bone"]
        vg = o.vertex_groups.new(name=bname)
        vg.add([v.index for v in o.data.vertices], 1.0, "REPLACE")
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    mesh_obj = bpy.context.active_object
    mesh_obj.name = filename.replace(".fbx", "_Mesh")

    # Create Armature
    arm_data = bpy.data.armatures.new(filename.replace(".fbx", "_Armature"))
    arm_obj = bpy.data.objects.new(filename.replace(".fbx", "_Rig"), arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    ebones = {}
    for bname, parent_name, head, tail in bone_defs:
        eb = arm_data.edit_bones.new(bname)
        eb.head = head
        eb.tail = tail
        if parent_name and parent_name in ebones:
            eb.parent = ebones[parent_name]
        ebones[bname] = eb
    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent mesh to armature with Armature modifier
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    # Bake charming looping Idle animation (frames 1..41)
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 41
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for f in (1, 11, 21, 31, 41):
        bpy.context.scene.frame_set(f)
        phase = ((f - 1) / 40.0) * math.tau
        if "Body" in arm_obj.pose.bones:
            b = arm_obj.pose.bones["Body"]
            b.location = (0, 0, bounce_amp * math.sin(phase))
            b.keyframe_insert(data_path="location", frame=f)
        if "Head" in arm_obj.pose.bones:
            h = arm_obj.pose.bones["Head"]
            h.rotation_mode = "XYZ"
            h.rotation_euler = (0.06 * math.sin(phase), 0.0, 0.08 * math.cos(phase * 0.5))
            h.keyframe_insert(data_path="rotation_euler", frame=f)
        if "Tail" in arm_obj.pose.bones:
            t = arm_obj.pose.bones["Tail"]
            t.rotation_mode = "XYZ"
            t.rotation_euler = (0.0, 0.0, 0.25 * math.sin(phase))
            t.keyframe_insert(data_path="rotation_euler", frame=f)
        if wing_flap:
            for wname, sgn in [("WingL", 1.0), ("WingR", -1.0)]:
                if wname in arm_obj.pose.bones:
                    w = arm_obj.pose.bones[wname]
                    w.rotation_mode = "XYZ"
                    w.rotation_euler = (0.0, sgn * 0.35 * math.sin(phase * 2.0), 0.0)
                    w.keyframe_insert(data_path="rotation_euler", frame=f)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    out_path = os.path.join(EXPORT_DIR, filename)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=True,
        global_scale=1.0,
        apply_unit_scale=False,
        apply_scale_options="FBX_SCALE_NONE",
        mesh_smooth_type="FACE",
        use_mesh_modifiers=True,
        add_leaf_bones=False,
        bake_anim=True,
    )
    print("Exported:", out_path)


def build_axolotl():
    reset_scene()
    pink = make_mat("Mat_AxolotlPink", (0.98, 0.72, 0.84, 1), 0.42)
    belly = make_mat("Mat_AxolotlBelly", (1.0, 0.90, 0.95, 1), 0.50)
    gill = make_mat("Mat_AxolotlGill", (0.96, 0.32, 0.54, 1), 0.45, 0.25)
    eye = make_mat("Mat_EyeDark", (0.03, 0.03, 0.05, 1), 0.10)
    shine = make_mat("Mat_EyeShine", (1.0, 1.0, 1.0, 1), 0.10, 1.2)
    cheek = make_mat("Mat_CheekBlush", (1.0, 0.48, 0.64, 1), 0.55)

    parts = [
        add_part("sphere", (0, 0, 0.38), (0.36, 0.58, 0.32), pink, bone_name="Body"),
        add_part("sphere", (0, -0.04, 0.28), (0.28, 0.45, 0.20), belly, bone_name="Body"),
        # Legs
        add_part("sphere", (-0.28, -0.25, 0.18), (0.11, 0.14, 0.10), pink, bone_name="Body"),
        add_part("sphere", (0.28, -0.25, 0.18), (0.11, 0.14, 0.10), pink, bone_name="Body"),
        add_part("sphere", (-0.28, 0.25, 0.18), (0.11, 0.14, 0.10), pink, bone_name="Body"),
        add_part("sphere", (0.28, 0.25, 0.18), (0.11, 0.14, 0.10), pink, bone_name="Body"),
        # Cute wide head + face
        add_part("sphere", (0, -0.56, 0.46), (0.44, 0.38, 0.32), pink, bone_name="Head"),
        add_part("sphere", (-0.19, -0.88, 0.50), (0.075, 0.05, 0.085), eye, bone_name="Head"),
        add_part("sphere", (0.19, -0.88, 0.50), (0.075, 0.05, 0.085), eye, bone_name="Head"),
        add_part("sphere", (-0.17, -0.92, 0.53), (0.025, 0.02, 0.025), shine, bone_name="Head"),
        add_part("sphere", (0.21, -0.92, 0.53), (0.025, 0.02, 0.025), shine, bone_name="Head"),
        add_part("sphere", (-0.27, -0.80, 0.41), (0.07, 0.04, 0.045), cheek, bone_name="Head"),
        add_part("sphere", (0.27, -0.80, 0.41), (0.07, 0.04, 0.045), cheek, bone_name="Head"),
        # Tail + fin
        add_part("sphere", (0, 0.68, 0.34), (0.18, 0.46, 0.20), pink, bone_name="Tail"),
        add_part("sphere", (0, 0.85, 0.44), (0.05, 0.42, 0.22), gill, bone_name="Tail"),
    ]
    # 6 iconic feathery gill fronds
    for sgn in (-1.0, 1.0):
        for gz, ang in [(0.62, 0.45), (0.48, 0.05), (0.34, -0.35)]:
            parts.append(add_part("sphere", (sgn*0.54, -0.50, gz), (0.22, 0.06, 0.07), gill, rot=(0, -sgn*ang, 0), bone_name="Head"))

    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.2)),
        ("Body", "Root", (0, 0, 0.35), (0, -0.3, 0.35)),
        ("Head", "Body", (0, -0.42, 0.45), (0, -0.75, 0.45)),
        ("Tail", "Body", (0, 0.42, 0.34), (0, 0.85, 0.34)),
    ]
    rig_and_export(parts, bones, "SK_Axolotl.fbx", bounce_amp=0.06)


def build_capybara():
    reset_scene()
    fur = make_mat("Mat_CapyFur", (0.62, 0.42, 0.26, 1), 0.72)
    dark = make_mat("Mat_CapyDark", (0.34, 0.22, 0.14, 1), 0.70)
    yuzu = make_mat("Mat_Yuzu", (0.98, 0.70, 0.14, 1), 0.38)
    leaf = make_mat("Mat_YuzuLeaf", (0.20, 0.70, 0.28, 1), 0.50)
    eye = make_mat("Mat_EyeDark", (0.03, 0.03, 0.05, 1), 0.15)
    parts = [
        add_part("sphere", (0, 0.05, 0.45), (0.44, 0.64, 0.40), fur, bone_name="Body"),
        # Stubby cozy legs
        add_part("sphere", (-0.24, -0.32, 0.15), (0.12, 0.13, 0.16), dark, bone_name="Body"),
        add_part("sphere", (0.24, -0.32, 0.15), (0.12, 0.13, 0.16), dark, bone_name="Body"),
        add_part("sphere", (-0.24, 0.34, 0.15), (0.12, 0.13, 0.16), dark, bone_name="Body"),
        add_part("sphere", (0.24, 0.34, 0.15), (0.12, 0.13, 0.16), dark, bone_name="Body"),
        # Iconic boxy-round Capybara head + sleepy eyes + ears
        add_part("sphere", (0, -0.58, 0.64), (0.33, 0.44, 0.31), fur, rot=(0.15, 0, 0), bone_name="Head"),
        add_part("sphere", (0, -0.96, 0.60), (0.16, 0.10, 0.12), dark, bone_name="Head"),
        add_part("sphere", (-0.25, -0.38, 0.90), (0.08, 0.07, 0.10), dark, bone_name="Head"),
        add_part("sphere", (0.25, -0.38, 0.90), (0.08, 0.07, 0.10), dark, bone_name="Head"),
        add_part("sphere", (-0.22, -0.76, 0.72), (0.06, 0.05, 0.03), eye, bone_name="Head"),
        add_part("sphere", (0.22, -0.76, 0.72), (0.06, 0.05, 0.03), eye, bone_name="Head"),
        # Yuzu fruit perched on head!
        add_part("sphere", (0, -0.56, 1.04), (0.16, 0.16, 0.15), yuzu, bone_name="Head"),
        add_part("sphere", (0.08, -0.56, 1.19), (0.09, 0.05, 0.025), leaf, rot=(0, -0.3, 0), bone_name="Head"),
    ]
    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.2)),
        ("Body", "Root", (0, 0, 0.45), (0, -0.3, 0.45)),
        ("Head", "Body", (0, -0.42, 0.62), (0, -0.85, 0.62)),
    ]
    rig_and_export(parts, bones, "SK_Capybara.fbx", bounce_amp=0.05)


def build_star_fairy():
    reset_scene()
    dress = make_mat("Mat_FairyDress", (0.32, 0.82, 0.98, 1), 0.40, 0.25)
    skin = make_mat("Mat_FairySkin", (1.0, 0.90, 0.84, 1), 0.55)
    hair = make_mat("Mat_FairyHair", (1.0, 0.84, 0.34, 1), 0.45, 0.20)
    wing = make_mat("Mat_FairyWing", (0.98, 0.68, 0.95, 1), 0.20, 0.85)
    eye = make_mat("Mat_EyeDark", (0.04, 0.04, 0.08, 1), 0.10)
    parts = [
        add_part("cyl", (0, 0, 0.68), (0.32, 0.14, 0.55), dress, bone_name="Body"),
        add_part("sphere", (0, 0, 1.18), (0.28, 0.28, 0.28), skin, bone_name="Head"),
        add_part("sphere", (0, 0.05, 1.24), (0.31, 0.31, 0.28), hair, bone_name="Head"),
        add_part("sphere", (-0.11, -0.25, 1.18), (0.05, 0.04, 0.06), eye, bone_name="Head"),
        add_part("sphere", (0.11, -0.25, 1.18), (0.05, 0.04, 0.06), eye, bone_name="Head"),
        add_part("sphere", (0, 0, 1.62), (0.12, 0.12, 0.12), hair, bone_name="Head"),
        # 4 Iridescent butterfly wings
        add_part("sphere", (-0.42, 0.18, 1.02), (0.36, 0.04, 0.24), wing, rot=(0, 0.35, -0.35), bone_name="WingL"),
        add_part("sphere", (-0.34, 0.18, 0.74), (0.26, 0.04, 0.18), wing, rot=(0, -0.25, -0.35), bone_name="WingL"),
        add_part("sphere", (0.42, 0.18, 1.02), (0.36, 0.04, 0.24), wing, rot=(0, -0.35, 0.35), bone_name="WingR"),
        add_part("sphere", (0.34, 0.18, 0.74), (0.26, 0.04, 0.18), wing, rot=(0, 0.25, 0.35), bone_name="WingR"),
    ]
    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.2)),
        ("Body", "Root", (0, 0, 0.75), (0, 0, 1.05)),
        ("Head", "Body", (0, 0, 1.08), (0, 0, 1.42)),
        ("WingL", "Body", (-0.1, 0.15, 0.95), (-0.45, 0.18, 0.95)),
        ("WingR", "Body", (0.1, 0.15, 0.95), (0.45, 0.18, 0.95)),
    ]
    rig_and_export(parts, bones, "SK_StarFairy.fbx", bounce_amp=0.14, wing_flap=True)


def build_ember_dragon():
    reset_scene()
    scales = make_mat("Mat_DragonCoral", (0.94, 0.34, 0.24, 1), 0.48)
    belly = make_mat("Mat_DragonCream", (1.0, 0.88, 0.62, 1), 0.58)
    horn = make_mat("Mat_DragonGold", (0.98, 0.78, 0.26, 1), 0.30, 0.25)
    flame = make_mat("Mat_DragonFlame", (1.0, 0.62, 0.12, 1), 0.20, 2.2)
    eye = make_mat("Mat_EyeDark", (0.04, 0.03, 0.05, 1), 0.10)
    shine = make_mat("Mat_EyeShine", (1.0, 0.95, 0.7, 1), 0.10, 1.5)
    parts = [
        add_part("sphere", (0, 0, 0.52), (0.42, 0.54, 0.40), scales, bone_name="Body"),
        add_part("sphere", (0, -0.10, 0.44), (0.30, 0.38, 0.32), belly, bone_name="Body"),
        # Stubby feet
        add_part("sphere", (-0.25, -0.22, 0.16), (0.13, 0.15, 0.14), scales, bone_name="Body"),
        add_part("sphere", (0.25, -0.22, 0.16), (0.13, 0.15, 0.14), scales, bone_name="Body"),
        add_part("sphere", (-0.25, 0.24, 0.16), (0.13, 0.15, 0.14), scales, bone_name="Body"),
        add_part("sphere", (0.25, 0.24, 0.16), (0.13, 0.15, 0.14), scales, bone_name="Body"),
        # Big expressive dragon head + horns + eyes
        add_part("sphere", (0, -0.45, 0.92), (0.38, 0.44, 0.34), scales, bone_name="Head"),
        add_part("sphere", (-0.17, -0.82, 0.98), (0.075, 0.05, 0.085), eye, bone_name="Head"),
        add_part("sphere", (0.17, -0.82, 0.98), (0.075, 0.05, 0.085), eye, bone_name="Head"),
        add_part("sphere", (-0.15, -0.86, 1.01), (0.025, 0.02, 0.025), shine, bone_name="Head"),
        add_part("sphere", (0.19, -0.86, 1.01), (0.025, 0.02, 0.025), shine, bone_name="Head"),
        add_part("cyl", (-0.18, -0.38, 1.32), (0.09, 0.02, 0.34), horn, rot=(0.25, -0.25, 0), bone_name="Head"),
        add_part("cyl", (0.18, -0.38, 1.32), (0.09, 0.02, 0.34), horn, rot=(0.25, 0.25, 0), bone_name="Head"),
        # Cute wings
        add_part("sphere", (-0.55, 0.15, 0.78), (0.42, 0.06, 0.26), horn, rot=(0, 0.45, -0.35), bone_name="WingL"),
        add_part("sphere", (0.55, 0.15, 0.78), (0.42, 0.06, 0.26), horn, rot=(0, -0.45, 0.35), bone_name="WingR"),
        # Tail + flame tip
        add_part("sphere", (0, 0.68, 0.42), (0.18, 0.44, 0.18), scales, bone_name="Tail"),
        add_part("sphere", (0, 1.12, 0.56), (0.16, 0.18, 0.24), flame, bone_name="Tail"),
    ]
    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.2)),
        ("Body", "Root", (0, 0, 0.50), (0, -0.25, 0.50)),
        ("Head", "Body", (0, -0.35, 0.82), (0, -0.75, 0.92)),
        ("WingL", "Body", (-0.2, 0.12, 0.72), (-0.65, 0.15, 0.80)),
        ("WingR", "Body", (0.2, 0.12, 0.72), (0.65, 0.15, 0.80)),
        ("Tail", "Body", (0, 0.42, 0.42), (0, 1.05, 0.50)),
    ]
    rig_and_export(parts, bones, "SK_EmberDragon.fbx", bounce_amp=0.07, wing_flap=True)


if __name__ == "__main__":
    build_axolotl()
    build_capybara()
    build_star_fairy()
    build_ember_dragon()
