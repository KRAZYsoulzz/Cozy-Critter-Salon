import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

EXPORT_DIR = r"c:\Users\gagee\Downloads\Lilah Games\starlight_assets\exports"
os.makedirs(EXPORT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, rough=0.52, metal=0.0, emissive=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metal
        if emissive > 0.0 and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = rgba
            bsdf.inputs["Emission Strength"].default_value = emissive
    return m


def apply_smooth_and_mat(obj, mat, bone_name=None):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True
        if len(obj.data.materials) == 0:
            obj.data.materials.append(mat)
        else:
            obj.data.materials[0] = mat
    if bone_name:
        obj["target_bone"] = bone_name
    return obj


def convert_modifiers(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if obj.modifiers:
        bpy.ops.object.convert(target="MESH")
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_sphere(loc, scale, mat, subdivs=3, rot=(0, 0, 0), bone_name=None):
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=subdivs, radius=1.0, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.scale = scale
    return apply_smooth_and_mat(o, mat, bone_name)


def add_uv_sphere(loc, scale, mat, segs=20, rings=12, rot=(0, 0, 0), bone_name=None):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.scale = scale
    return apply_smooth_and_mat(o, mat, bone_name)


def add_cyl(loc, r1, r2, depth, mat, verts=16, rot=(0, 0, 0), bevel=0.0, bone_name=None):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    if bevel > 0.0:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
        convert_modifiers(o)
    return apply_smooth_and_mat(o, mat, bone_name)


def add_box(loc, scale, mat, rot=(0, 0, 0), bevel=0.04, subsurf=0, bone_name=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    if bevel > 0.0:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
    if subsurf > 0:
        s = o.modifiers.new("Subsurf", "SUBSURF")
        s.levels = subsurf
        s.render_levels = subsurf
    if bevel > 0.0 or subsurf > 0:
        convert_modifiers(o)
    return apply_smooth_and_mat(o, mat, bone_name)


def add_torus(loc, maj_r, min_r, mat, maj_seg=28, min_seg=12, rot=(0, 0, 0), bone_name=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=maj_r,
        minor_radius=min_r,
        major_segments=maj_seg,
        minor_segments=min_seg,
        location=loc,
        rotation=rot,
    )
    o = bpy.context.active_object
    return apply_smooth_and_mat(o, mat, bone_name)


def add_tapered_limb(p0, p1, r0, r1, mat, segs=12, bone_name=None):
    """Create a smooth tapered capsule/limb segment from p0 to p1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    mid = (v0 + v1) * 0.5
    diff = v1 - v0
    length = diff.length
    if length < 1e-4:
        return add_sphere(p0, (r0, r0, r0), mat, subdivs=2, bone_name=bone_name)
    quat = diff.normalized().to_track_quat("Z", "Y")
    bpy.ops.mesh.primitive_cone_add(
        vertices=segs, radius1=r0, radius2=r1, depth=length, location=mid
    )
    o = bpy.context.active_object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = quat
    o.rotation_mode = "XYZ"
    return apply_smooth_and_mat(o, mat, bone_name)


def join_and_export_static(objs, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = filename.replace(".fbx", "")
    for p in merged.data.polygons:
        p.use_smooth = True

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
    )
    print("Exported StaticMesh:", out_path)


def rig_and_export_skeletal(parts, bone_defs, filename, anim_fn):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        convert_modifiers(o)
        bname = o["target_bone"]
        vg = o.vertex_groups.new(name=bname)
        vg.add([v.index for v in o.data.vertices], 1.0, "REPLACE")

    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    mesh_obj = bpy.context.active_object
    mesh_obj.name = filename.replace(".fbx", "_Mesh")
    for p in mesh_obj.data.polygons:
        p.use_smooth = True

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

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 41
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    anim_fn(arm_obj)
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
    print("Exported SkeletalMesh:", out_path)


# ---------------------------------------------------------------------------
# 1. SM_StarLantern.fbx — Stylized carved stone & gold path lantern
# ---------------------------------------------------------------------------
def build_star_lantern():
    reset_scene()
    stone = make_mat("Mat_ShrineStone", (0.68, 0.72, 0.76, 1.0), rough=0.68)
    gold = make_mat("Mat_ShrineGold", (0.98, 0.78, 0.24, 1.0), rough=0.28, metal=0.65)
    core = make_mat("Mat_RuneLitGold", (1.0, 0.88, 0.36, 1.0), rough=0.20, emissive=2.4)
    cyan = make_mat("Mat_CrystalCyan", (0.32, 0.92, 1.0, 1.0), rough=0.18, emissive=1.8)

    objs = []
    # Stepped octagonal carved plinth base
    objs.append(add_cyl((0, 0, 0.10), 0.56, 0.50, 0.20, stone, verts=8, bevel=0.02))
    objs.append(add_cyl((0, 0, 0.27), 0.42, 0.34, 0.16, stone, verts=8, bevel=0.015))
    objs.append(add_torus((0, 0, 0.36), 0.30, 0.045, gold, maj_seg=24))
    # Carved column shaft with gold collar bands
    objs.append(add_cyl((0, 0, 0.90), 0.22, 0.18, 1.05, stone, verts=8, bevel=0.015))
    objs.append(add_torus((0, 0, 0.90), 0.22, 0.035, gold, maj_seg=24))
    # Flared lantern bowl cup
    objs.append(add_cyl((0, 0, 1.50), 0.20, 0.42, 0.24, stone, verts=8, bevel=0.015))
    objs.append(add_torus((0, 0, 1.63), 0.40, 0.045, gold, maj_seg=24))
    # 4 corner gold cage struts framing the glowing core
    for i in range(4):
        ang = i * (math.pi * 0.5) + (math.pi * 0.25)
        sx, sy = 0.32 * math.cos(ang), 0.32 * math.sin(ang)
        objs.append(add_cyl((sx, sy, 1.94), 0.038, 0.032, 0.62, gold, verts=8))
        objs.append(add_sphere((sx, sy, 1.66), (0.05, 0.05, 0.05), gold, subdivs=2))
    # Floating glowing starlight crystal core (double-pointed diamond + inner halo)
    objs.append(add_sphere((0, 0, 1.94), (0.16, 0.16, 0.16), core, subdivs=3))
    objs.append(add_cyl((0, 0, 2.04), 0.12, 0.01, 0.24, cyan, verts=6))
    objs.append(add_cyl((0, 0, 1.84), 0.01, 0.12, 0.24, cyan, verts=6))
    # Pagoda-inspired stone roof with gold rim & star spire
    objs.append(add_torus((0, 0, 2.25), 0.38, 0.04, gold, maj_seg=24))
    objs.append(add_cyl((0, 0, 2.38), 0.56, 0.22, 0.22, stone, verts=8, bevel=0.02))
    objs.append(add_cyl((0, 0, 2.54), 0.22, 0.05, 0.14, stone, verts=8, bevel=0.01))
    objs.append(add_sphere((0, 0, 2.66), (0.08, 0.08, 0.10), gold, subdivs=2))
    objs.append(add_cyl((0, 0, 2.78), 0.05, 0.008, 0.16, gold, verts=8))

    join_and_export_static(objs, "SM_StarLantern.fbx")


# ---------------------------------------------------------------------------
# 2. SM_Signpost.fbx — Cozy wooden fantasy direction signpost
# ---------------------------------------------------------------------------
def build_signpost():
    reset_scene()
    timber = make_mat("Mat_CottageTimber", (0.44, 0.26, 0.15, 1.0), rough=0.72)
    plank = make_mat("Mat_WoodPlank", (0.64, 0.42, 0.24, 1.0), rough=0.65)
    gold = make_mat("Mat_ShrineGold", (0.96, 0.76, 0.24, 1.0), rough=0.30, metal=0.60)
    stone = make_mat("Mat_ShrineStone", (0.66, 0.70, 0.74, 1.0), rough=0.72)
    cyan = make_mat("Mat_CrystalCyan", (0.30, 0.90, 1.0, 1.0), rough=0.22, emissive=1.4)

    objs = []
    # Stone collar + moss-free carved base
    objs.append(add_cyl((0, 0, 0.12), 0.30, 0.24, 0.24, stone, verts=10, bevel=0.02))
    # Sturdy timber post
    objs.append(add_cyl((0, 0, 1.05), 0.11, 0.095, 1.90, timber, verts=10, bevel=0.015))
    # Decorative gold finial ring & star cap on top of post
    objs.append(add_torus((0, 0, 1.98), 0.11, 0.025, gold, maj_seg=20))
    objs.append(add_sphere((0, 0, 2.10), (0.11, 0.11, 0.11), gold, subdivs=2))

    # Helper for pointed wooden directional board
    def add_arrow_board(z_pos, yaw, direction_sign):
        # Main plank body
        b = add_box((direction_sign * 0.26, 0.0, z_pos), (0.86, 0.07, 0.28), plank, rot=(0, 0, yaw), bevel=0.018)
        objs.append(b)
        # Arrowhead tip (cone/pyramid rotated along X)
        tip_x = direction_sign * 0.74
        rx = tip_x * math.cos(yaw)
        ry = tip_x * math.sin(yaw)
        tip_rot = (0, direction_sign * (math.pi * 0.5), yaw)
        objs.append(add_cyl((rx, ry, z_pos), 0.16, 0.01, 0.24, plank, verts=4, rot=tip_rot))
        # Metal bracket band around post
        objs.append(add_torus((0, 0, z_pos), 0.115, 0.02, gold, maj_seg=18))
        # Tiny glowing cyan wayfinder gem near arrow tip
        gx = direction_sign * 0.56 * math.cos(yaw)
        gy = direction_sign * 0.56 * math.sin(yaw)
        objs.append(add_sphere((gx, gy - 0.04, z_pos), (0.045, 0.025, 0.045), cyan, subdivs=2))

    add_arrow_board(1.66, 0.18, 1.0)
    add_arrow_board(1.26, -0.22, -1.0)

    join_and_export_static(objs, "SM_Signpost.fbx")


# ---------------------------------------------------------------------------
# 3. SM_WoodBridge.fbx — Charming arched wooden footbridge
# ---------------------------------------------------------------------------
def build_wood_bridge():
    reset_scene()
    timber = make_mat("Mat_CottageTimber", (0.42, 0.25, 0.14, 1.0), rough=0.72)
    plank = make_mat("Mat_WoodPlank", (0.68, 0.46, 0.26, 1.0), rough=0.64)
    stone = make_mat("Mat_ShrineStone", (0.66, 0.70, 0.74, 1.0), rough=0.70)
    gold = make_mat("Mat_ShrineGold", (0.96, 0.78, 0.24, 1.0), rough=0.30, metal=0.60)

    objs = []
    half_len = 3.0
    arch_h = 0.58
    width = 2.1

    def arch_z(x):
        t = x / half_len
        return arch_h * max(0.0, 1.0 - t * t)

    def arch_slope(x):
        # dz/dx = -2 * arch_h * x / (half_len^2)
        dzdx = -2.0 * arch_h * x / (half_len * half_len)
        return math.atan(dzdx)

    # Stone abutments at both ends
    for sx in (-3.05, 3.05):
        objs.append(add_box((sx, 0, 0.12), (0.55, width + 0.35, 0.36), stone, bevel=0.04))

    # Curved deck planks (19 closely-spaced beveled planks for smooth walking!)
    n_planks = 19
    for i in range(n_planks):
        t = -1.0 + 2.0 * (i / (n_planks - 1))
        x = t * (half_len - 0.12)
        z = arch_z(x) + 0.12
        pitch = -arch_slope(x)
        objs.append(add_box((x, 0, z), (0.28, width, 0.08), plank, rot=(0, pitch, 0), bevel=0.015))

    # Side curved stringer beams + handrails (segmented smoothly)
    n_seg = 12
    for sy in (-width * 0.48, width * 0.48):
        for i in range(n_seg):
            x0 = -half_len + (2.0 * half_len) * (i / n_seg)
            x1 = -half_len + (2.0 * half_len) * ((i + 1) / n_seg)
            z0 = arch_z(x0) + 0.05
            z1 = arch_z(x1) + 0.05
            # Lower arch beam
            objs.append(add_tapered_limb((x0, sy, z0), (x1, sy, z1), 0.10, 0.10, timber, segs=8))
            # Top handrail
            objs.append(add_tapered_limb((x0, sy, z0 + 0.88), (x1, sy, z1 + 0.88), 0.065, 0.065, timber, segs=8))
            # Mid rail
            objs.append(add_tapered_limb((x0, sy, z0 + 0.46), (x1, sy, z1 + 0.46), 0.04, 0.04, plank, segs=8))

        # 4 upright posts per side with gold caps
        for px in (-2.85, -1.0, 1.0, 2.85):
            pz = arch_z(px)
            objs.append(add_cyl((px, sy, pz + 0.50), 0.09, 0.08, 1.05, timber, verts=10, bevel=0.01))
            objs.append(add_sphere((px, sy, pz + 1.05), (0.095, 0.095, 0.08), gold, subdivs=2))

    join_and_export_static(objs, "SM_WoodBridge.fbx")


# ---------------------------------------------------------------------------
# 4. SM_RuneConduit.fbx — Glowing inlaid stone rune strip (Pedestal -> TideGate)
# ---------------------------------------------------------------------------
def build_rune_conduit():
    reset_scene()
    stone = make_mat("Mat_ShrineStone", (0.62, 0.66, 0.72, 1.0), rough=0.68)
    gold = make_mat("Mat_ShrineGold", (0.96, 0.78, 0.24, 1.0), rough=0.28, metal=0.65)
    rune = make_mat("Mat_RuneLitCyan", (0.28, 0.92, 1.0, 1.0), rough=0.18, emissive=2.6)
    crystal = make_mat("Mat_CrystalCyan", (0.45, 0.96, 1.0, 1.0), rough=0.15, emissive=3.2)

    objs = []
    # Main low-profile beveled stone slab (4.0m long, 0.76m wide, 0.10m tall)
    objs.append(add_box((0, 0, 0.045), (4.0, 0.76, 0.09), stone, bevel=0.025))
    # End carved stone brackets
    for sx in (-1.92, 1.92):
        objs.append(add_box((sx, 0, 0.065), (0.24, 0.84, 0.13), stone, bevel=0.02))
    # Flanking gold inlay rails
    for sy in (-0.22, 0.22):
        objs.append(add_box((0, sy, 0.092), (3.82, 0.055, 0.03), gold, bevel=0.008))
    # Central glowing cyan rune energy channel
    objs.append(add_box((0, 0, 0.094), (3.85, 0.16, 0.028), rune, bevel=0.006))
    # 3 directional diamond/chevron rune nodes along +X
    for nx in (-1.2, 0.0, 1.2):
        objs.append(add_box((nx, 0, 0.11), (0.24, 0.24, 0.035), gold, rot=(0, 0, math.pi * 0.25), bevel=0.008))
        objs.append(add_box((nx, 0, 0.122), (0.14, 0.14, 0.035), crystal, rot=(0, 0, math.pi * 0.25), bevel=0.005))

    join_and_export_static(objs, "SM_RuneConduit.fbx")


# ---------------------------------------------------------------------------
# 5. SM_WaterfallSplash.fbx — Stylized Zelda-like foam/mist ring for East Waterfall
# ---------------------------------------------------------------------------
def build_waterfall_splash():
    reset_scene()
    foam = make_mat("Mat_WaterfallFoam", (0.94, 0.98, 1.0, 1.0), rough=0.30, emissive=0.45)
    mist = make_mat("Mat_WaterfallMist", (0.76, 0.95, 1.0, 1.0), rough=0.35, emissive=0.35)
    aqua = make_mat("Mat_CrystalCyan", (0.34, 0.88, 0.98, 1.0), rough=0.20, emissive=0.55)

    objs = []
    # Inner & outer sculpted scalloped foam rings at Z=0.04..0.08
    objs.append(add_torus((0, 0, 0.05), 1.9, 0.24, aqua, maj_seg=36, min_seg=12))
    objs.append(add_torus((0, 0, 0.07), 2.9, 0.18, foam, maj_seg=40, min_seg=12))

    # Billowing stylized cloud-mist puffs around impact ring
    n_puffs = 18
    for i in range(n_puffs):
        ang = i * (math.tau / n_puffs)
        rad = 2.0 + 0.35 * math.sin(i * 2.3)
        px = rad * math.cos(ang)
        py = rad * math.sin(ang)
        sc = 0.52 + 0.18 * math.cos(i * 1.7)
        pz = 0.28 + 0.14 * abs(math.sin(i * 1.9))
        mat = foam if i % 2 == 0 else mist
        objs.append(add_sphere((px, py, pz), (sc, sc, sc * 0.72), mat, subdivs=2))

    # Outer scattered foam scallops & leaping splash crown plumes
    n_outer = 14
    for i in range(n_outer):
        ang = i * (math.tau / n_outer) + 0.22
        rad = 3.15 + 0.25 * math.cos(i * 3.1)
        px = rad * math.cos(ang)
        py = rad * math.sin(ang)
        objs.append(add_sphere((px, py, 0.06), (0.45, 0.32, 0.14), foam, subdivs=2, rot=(0, 0, ang)))

    # Upward stylized splash plumes in the center impact zone
    for i in range(8):
        ang = i * (math.tau / 8.0)
        px = 1.15 * math.cos(ang)
        py = 1.15 * math.sin(ang)
        objs.append(add_cyl((px, py, 0.55), 0.24, 0.06, 0.95, mist, verts=10, rot=(0.35 * math.sin(ang), -0.35 * math.cos(ang), ang)))
        objs.append(add_sphere((px * 1.15, py * 1.15, 1.05), (0.18, 0.18, 0.22), foam, subdivs=2))

    join_and_export_static(objs, "SM_WaterfallSplash.fbx")


# ---------------------------------------------------------------------------
# 6. SK_MeadowFox.fbx — Rigged & animated golden-orange Meadow Fox
# ---------------------------------------------------------------------------
def build_meadow_fox():
    reset_scene()
    fur = make_mat("Mat_FoxOrange", (0.95, 0.44, 0.12, 1.0), rough=0.58)
    cream = make_mat("Mat_FoxCream", (1.0, 0.94, 0.80, 1.0), rough=0.55)
    paw = make_mat("Mat_FoxPaw", (0.20, 0.13, 0.11, 1.0), rough=0.62)
    eye = make_mat("Mat_EyeDark", (0.03, 0.03, 0.05, 1.0), rough=0.06)
    shine = make_mat("Mat_EyeShine", (1.0, 1.0, 1.0, 1.0), rough=0.05, emissive=1.4)
    nose = make_mat("Mat_FoxNose", (0.08, 0.05, 0.06, 1.0), rough=0.18)
    cheek = make_mat("Mat_CheekBlush", (1.0, 0.56, 0.52, 1.0), rough=0.55)

    parts = [
        # Torso + fluffy cream chest ruff
        add_uv_sphere((0, 0.06, 0.44), (0.26, 0.44, 0.24), fur, bone_name="Body"),
        add_uv_sphere((0, -0.24, 0.44), (0.24, 0.22, 0.25), cream, bone_name="Body"),
        add_sphere((0, -0.32, 0.34), (0.16, 0.14, 0.16), cream, subdivs=2, bone_name="Body"),
        # 4 graceful legs + dark socks/paws
        add_tapered_limb((-0.15, -0.22, 0.36), (-0.16, -0.24, 0.12), 0.085, 0.058, fur, bone_name="Body"),
        add_tapered_limb((0.15, -0.22, 0.36), (0.16, -0.24, 0.12), 0.085, 0.058, fur, bone_name="Body"),
        add_tapered_limb((-0.16, 0.28, 0.38), (-0.17, 0.30, 0.12), 0.10, 0.06, fur, bone_name="Body"),
        add_tapered_limb((0.16, 0.28, 0.38), (0.17, 0.30, 0.12), 0.10, 0.06, fur, bone_name="Body"),
        add_sphere((-0.16, -0.25, 0.07), (0.065, 0.085, 0.06), paw, subdivs=2, bone_name="Body"),
        add_sphere((0.16, -0.25, 0.07), (0.065, 0.085, 0.06), paw, subdivs=2, bone_name="Body"),
        add_sphere((-0.17, 0.30, 0.07), (0.065, 0.085, 0.06), paw, subdivs=2, bone_name="Body"),
        add_sphere((0.17, 0.30, 0.07), (0.065, 0.085, 0.06), paw, subdivs=2, bone_name="Body"),
        # Expressive stylized head + cheek tufts + tapered snout
        add_uv_sphere((0, -0.44, 0.68), (0.25, 0.24, 0.22), fur, bone_name="Head"),
        add_sphere((-0.18, -0.42, 0.62), (0.14, 0.12, 0.11), cream, subdivs=2, rot=(0, 0.3, 0.2), bone_name="Head"),
        add_sphere((0.18, -0.42, 0.62), (0.14, 0.12, 0.11), cream, subdivs=2, rot=(0, -0.3, -0.2), bone_name="Head"),
        add_tapered_limb((0, -0.58, 0.64), (0, -0.82, 0.61), 0.13, 0.055, fur, bone_name="Head"),
        add_sphere((0, -0.68, 0.59), (0.095, 0.12, 0.06), cream, subdivs=2, bone_name="Head"),
        add_sphere((0, -0.83, 0.62), (0.045, 0.04, 0.038), nose, subdivs=2, bone_name="Head"),
        # Cute dark glossy eyes + sparkles + rosy cheeks
        add_sphere((-0.13, -0.64, 0.72), (0.055, 0.04, 0.065), eye, subdivs=3, bone_name="Head"),
        add_sphere((0.13, -0.64, 0.72), (0.055, 0.04, 0.065), eye, subdivs=3, bone_name="Head"),
        add_sphere((-0.115, -0.675, 0.745), (0.020, 0.015, 0.022), shine, subdivs=2, bone_name="Head"),
        add_sphere((0.145, -0.675, 0.745), (0.020, 0.015, 0.022), shine, subdivs=2, bone_name="Head"),
        add_sphere((-0.18, -0.58, 0.64), (0.045, 0.03, 0.03), cheek, subdivs=2, bone_name="Head"),
        add_sphere((0.18, -0.58, 0.64), (0.045, 0.03, 0.03), cheek, subdivs=2, bone_name="Head"),
        # Large perky fox ears (outer orange, inner cream, dark tip)
        add_cyl((-0.15, -0.40, 0.94), 0.10, 0.015, 0.30, fur, verts=10, rot=(0.15, -0.25, 0), bone_name="EarL"),
        add_cyl((-0.15, -0.43, 0.93), 0.06, 0.01, 0.22, cream, verts=8, rot=(0.15, -0.25, 0), bone_name="EarL"),
        add_cyl((-0.19, -0.39, 1.04), 0.038, 0.01, 0.10, paw, verts=8, rot=(0.15, -0.25, 0), bone_name="EarL"),
        add_cyl((0.15, -0.40, 0.94), 0.10, 0.015, 0.30, fur, verts=10, rot=(0.15, 0.25, 0), bone_name="EarR"),
        add_cyl((0.15, -0.43, 0.93), 0.06, 0.01, 0.22, cream, verts=8, rot=(0.15, 0.25, 0), bone_name="EarR"),
        add_cyl((0.19, -0.39, 1.04), 0.038, 0.01, 0.10, paw, verts=8, rot=(0.15, 0.25, 0), bone_name="EarR"),
        # Big fluffy curved tail with cream tip!
        add_uv_sphere((0, 0.60, 0.48), (0.18, 0.28, 0.18), fur, rot=(-0.25, 0, 0), bone_name="Tail"),
        add_uv_sphere((0, 0.86, 0.60), (0.21, 0.26, 0.21), fur, rot=(-0.45, 0, 0), bone_name="TailTip"),
        add_uv_sphere((0, 1.08, 0.74), (0.16, 0.22, 0.16), cream, rot=(-0.55, 0, 0), bone_name="TailTip"),
    ]

    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.18)),
        ("Body", "Root", (0, 0.05, 0.42), (0, -0.28, 0.48)),
        ("Head", "Body", (0, -0.34, 0.56), (0, -0.56, 0.72)),
        ("EarL", "Head", (-0.13, -0.40, 0.80), (-0.18, -0.40, 1.04)),
        ("EarR", "Head", (0.13, -0.40, 0.80), (0.18, -0.40, 1.04)),
        ("Tail", "Body", (0, 0.42, 0.44), (0, 0.76, 0.55)),
        ("TailTip", "Tail", (0, 0.76, 0.55), (0, 1.12, 0.76)),
    ]

    def anim_fox(arm_obj):
        for f in (1, 11, 21, 31, 41):
            bpy.context.scene.frame_set(f)
            phase = ((f - 1) / 40.0) * math.tau
            b = arm_obj.pose.bones["Body"]
            b.location = (0, 0, 0.04 * math.sin(phase))
            b.keyframe_insert(data_path="location", frame=f)

            h = arm_obj.pose.bones["Head"]
            h.rotation_mode = "XYZ"
            h.rotation_euler = (0.07 * math.sin(phase), 0.06 * math.sin(phase * 0.5), 0.10 * math.cos(phase * 0.5))
            h.keyframe_insert(data_path="rotation_euler", frame=f)

            for ename, sgn in [("EarL", 1.0), ("EarR", -1.0)]:
                e = arm_obj.pose.bones[ename]
                e.rotation_mode = "XYZ"
                e.rotation_euler = (0.08 * math.sin(phase * 2.0), sgn * 0.06 * math.cos(phase), 0)
                e.keyframe_insert(data_path="rotation_euler", frame=f)

            t = arm_obj.pose.bones["Tail"]
            t.rotation_mode = "XYZ"
            t.rotation_euler = (0.08 * math.sin(phase), 0, 0.28 * math.sin(phase))
            t.keyframe_insert(data_path="rotation_euler", frame=f)

            tt = arm_obj.pose.bones["TailTip"]
            tt.rotation_mode = "XYZ"
            tt.rotation_euler = (0.08 * math.cos(phase), 0, 0.30 * math.sin(phase - 0.5))
            tt.keyframe_insert(data_path="rotation_euler", frame=f)

    rig_and_export_skeletal(parts, bones, "SK_MeadowFox.fbx", anim_fox)


# ---------------------------------------------------------------------------
# 7. SK_PrismUnicorn.fbx — Rigged & animated pastel-pearl Unicorn
# ---------------------------------------------------------------------------
def build_prism_unicorn():
    reset_scene()
    pearl = make_mat("Mat_UnicornPearl", (0.98, 0.95, 1.0, 1.0), rough=0.34)
    gold = make_mat("Mat_UnicornGold", (1.0, 0.82, 0.28, 1.0), rough=0.22, metal=0.65, emissive=0.25)
    mane_pink = make_mat("Mat_ManeRose", (0.98, 0.56, 0.84, 1.0), rough=0.40, emissive=0.18)
    mane_mint = make_mat("Mat_ManeMint", (0.42, 0.94, 0.86, 1.0), rough=0.40, emissive=0.18)
    mane_lav = make_mat("Mat_ManeLavender", (0.72, 0.58, 0.98, 1.0), rough=0.40, emissive=0.18)
    eye = make_mat("Mat_EyeDark", (0.04, 0.03, 0.08, 1.0), rough=0.06)
    shine = make_mat("Mat_EyeShine", (1.0, 1.0, 1.0, 1.0), rough=0.05, emissive=1.5)
    blush = make_mat("Mat_UnicornBlush", (1.0, 0.72, 0.82, 1.0), rough=0.50)

    parts = [
        # Graceful equine torso
        add_uv_sphere((0, 0.08, 0.78), (0.34, 0.62, 0.34), pearl, bone_name="Body"),
        add_uv_sphere((0, -0.24, 0.82), (0.32, 0.30, 0.34), pearl, bone_name="Body"),
        # 4 slender legs + golden hooves
        add_tapered_limb((-0.20, -0.34, 0.66), (-0.20, -0.36, 0.14), 0.095, 0.062, pearl, bone_name="Body"),
        add_tapered_limb((0.20, -0.34, 0.66), (0.20, -0.36, 0.14), 0.095, 0.062, pearl, bone_name="Body"),
        add_tapered_limb((-0.21, 0.42, 0.68), (-0.22, 0.44, 0.14), 0.115, 0.065, pearl, bone_name="Body"),
        add_tapered_limb((0.21, 0.42, 0.68), (0.22, 0.44, 0.14), 0.115, 0.065, pearl, bone_name="Body"),
        add_cyl((-0.20, -0.36, 0.07), 0.075, 0.062, 0.14, gold, verts=12, bone_name="Body"),
        add_cyl((0.20, -0.36, 0.07), 0.075, 0.062, 0.14, gold, verts=12, bone_name="Body"),
        add_cyl((-0.22, 0.44, 0.07), 0.078, 0.064, 0.14, gold, verts=12, bone_name="Body"),
        add_cyl((0.22, 0.44, 0.07), 0.078, 0.064, 0.14, gold, verts=12, bone_name="Body"),
        # Arched neck + cascading rainbow mane locks
        add_tapered_limb((0, -0.36, 0.92), (0, -0.56, 1.38), 0.22, 0.15, pearl, bone_name="Neck"),
        add_sphere((0.04, -0.24, 1.18), (0.12, 0.16, 0.24), mane_pink, subdivs=2, rot=(0.45, 0, 0.2), bone_name="Neck"),
        add_sphere((-0.04, -0.18, 1.02), (0.12, 0.16, 0.22), mane_lav, subdivs=2, rot=(0.55, 0, -0.2), bone_name="Neck"),
        add_sphere((0.02, -0.12, 0.88), (0.11, 0.15, 0.20), mane_mint, subdivs=2, rot=(0.65, 0, 0.15), bone_name="Neck"),
        # Cute noble head + soft muzzle + glossy eyes + pointed ears
        add_uv_sphere((0, -0.62, 1.44), (0.21, 0.24, 0.21), pearl, bone_name="Head"),
        add_tapered_limb((0, -0.74, 1.40), (0, -0.96, 1.32), 0.14, 0.095, pearl, bone_name="Head"),
        add_uv_sphere((0, -0.96, 1.32), (0.10, 0.09, 0.085), blush, bone_name="Head"),
        add_sphere((-0.15, -0.72, 1.46), (0.050, 0.038, 0.062), eye, subdivs=3, bone_name="Head"),
        add_sphere((0.15, -0.72, 1.46), (0.050, 0.038, 0.062), eye, subdivs=3, bone_name="Head"),
        add_sphere((-0.14, -0.75, 1.485), (0.018, 0.014, 0.022), shine, subdivs=2, bone_name="Head"),
        add_sphere((0.16, -0.75, 1.485), (0.018, 0.014, 0.022), shine, subdivs=2, bone_name="Head"),
        add_cyl((-0.13, -0.54, 1.66), 0.065, 0.012, 0.22, pearl, verts=10, rot=(0.1, -0.2, 0), bone_name="Head"),
        add_cyl((0.13, -0.54, 1.66), 0.065, 0.012, 0.22, pearl, verts=10, rot=(0.1, 0.2, 0), bone_name="Head"),
        # Forelock swirl
        add_sphere((0.06, -0.68, 1.58), (0.10, 0.12, 0.14), mane_mint, subdivs=2, rot=(-0.4, 0.2, 0), bone_name="Head"),
        add_sphere((-0.05, -0.62, 1.60), (0.09, 0.12, 0.14), mane_pink, subdivs=2, rot=(-0.3, -0.2, 0), bone_name="Head"),
        # Iconic rainbow + gold spiral horn! (stacked spiraled torus/bead rings around golden core)
        add_cyl((0, -0.76, 1.80), 0.055, 0.008, 0.48, gold, verts=12, rot=(-0.35, 0, 0), bone_name="Head"),
    ]

    # Spiral rainbow rings ascending the tilted horn
    horn_mats = [gold, mane_pink, mane_mint, mane_lav, gold, mane_pink, mane_mint]
    horn_base = Vector((0, -0.68, 1.59))
    horn_dir = Vector((0, -0.34, 0.94)).normalized()
    for i, hmat in enumerate(horn_mats):
        t = (i + 0.5) / len(horn_mats)
        pos = horn_base + horn_dir * (0.42 * t)
        rad = 0.068 * (1.0 - 0.72 * t)
        parts.append(add_torus(pos, rad, 0.018, hmat, maj_seg=16, min_seg=8, rot=(-0.35, 0.22, i * 0.6), bone_name="Head"))

    # Flowing multi-color unicorn tail
    parts.extend([
        add_uv_sphere((0, 0.72, 0.84), (0.14, 0.22, 0.16), mane_lav, rot=(-0.35, 0, 0), bone_name="Tail"),
        add_uv_sphere((0.04, 0.90, 0.66), (0.16, 0.22, 0.24), mane_pink, rot=(-0.65, 0, 0.1), bone_name="TailFlow"),
        add_uv_sphere((-0.04, 0.98, 0.44), (0.15, 0.18, 0.26), mane_mint, rot=(-0.25, 0, -0.1), bone_name="TailFlow"),
    ])

    bones = [
        ("Root", None, (0, 0, 0), (0, 0, 0.2)),
        ("Body", "Root", (0, 0.08, 0.78), (0, -0.30, 0.84)),
        ("Neck", "Body", (0, -0.34, 0.90), (0, -0.54, 1.34)),
        ("Head", "Neck", (0, -0.56, 1.38), (0, -0.82, 1.48)),
        ("Tail", "Body", (0, 0.62, 0.86), (0, 0.84, 0.76)),
        ("TailFlow", "Tail", (0, 0.84, 0.76), (0, 1.02, 0.38)),
    ]

    def anim_unicorn(arm_obj):
        for f in (1, 11, 21, 31, 41):
            bpy.context.scene.frame_set(f)
            phase = ((f - 1) / 40.0) * math.tau
            b = arm_obj.pose.bones["Body"]
            b.location = (0, 0, 0.05 * math.sin(phase))
            b.keyframe_insert(data_path="location", frame=f)

            n = arm_obj.pose.bones["Neck"]
            n.rotation_mode = "XYZ"
            n.rotation_euler = (0.06 * math.sin(phase), 0, 0.04 * math.cos(phase * 0.5))
            n.keyframe_insert(data_path="rotation_euler", frame=f)

            h = arm_obj.pose.bones["Head"]
            h.rotation_mode = "XYZ"
            h.rotation_euler = (-0.06 * math.sin(phase), 0.04 * math.sin(phase * 0.5), 0.08 * math.cos(phase * 0.5))
            h.keyframe_insert(data_path="rotation_euler", frame=f)

            t = arm_obj.pose.bones["Tail"]
            t.rotation_mode = "XYZ"
            t.rotation_euler = (0.06 * math.sin(phase), 0, 0.18 * math.sin(phase))
            t.keyframe_insert(data_path="rotation_euler", frame=f)

            tf = arm_obj.pose.bones["TailFlow"]
            tf.rotation_mode = "XYZ"
            tf.rotation_euler = (0.10 * math.cos(phase), 0, 0.24 * math.sin(phase - 0.6))
            tf.keyframe_insert(data_path="rotation_euler", frame=f)

    rig_and_export_skeletal(parts, bones, "SK_PrismUnicorn.fbx", anim_unicorn)


if __name__ == "__main__":
    build_star_lantern()
    build_signpost()
    build_wood_bridge()
    build_rune_conduit()
    build_waterfall_splash()
    build_meadow_fox()
    build_prism_unicorn()
