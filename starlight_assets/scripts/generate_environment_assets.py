import bpy
import bmesh
import math
import random
import os

EXPORT_DIR = r"c:\Users\gagee\Downloads\Lilah Games\starlight_assets\exports"
os.makedirs(EXPORT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_make_mat(name, rgba):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.65
    return m


def assign_mat(obj, mat):
    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat


def shade_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels


def join_and_export(objs, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = filename.replace(".fbx", "")
    shade_smooth(merged)
    # Put origin cleanly at object's existing world (0,0,0)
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
    print("Exported:", out_path)


def prim_sphere(loc, scale, mat, subdivs=2, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivs, radius=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    assign_mat(o, mat)
    shade_smooth(o)
    return o


def prim_cyl(loc, r1, r2, depth, mat, verts=16, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    assign_mat(o, mat)
    shade_smooth(o)
    return o


def prim_box(loc, scale, mat, rot=(0, 0, 0), bevel=0.06):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    if bevel > 0:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
    assign_mat(o, mat)
    shade_smooth(o)
    return o


def prim_torus(loc, maj_r, min_r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj_r, minor_radius=min_r, major_segments=28, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.active_object
    assign_mat(o, mat)
    shade_smooth(o)
    return o


def build_starlight_tree():
    reset_scene()
    bark = get_or_make_mat("Mat_TreeBark", (0.42, 0.27, 0.17, 1))
    leaf_em = get_or_make_mat("Mat_CanopyEmerald", (0.18, 0.64, 0.28, 1))
    leaf_pk = get_or_make_mat("Mat_CanopyBlossomPink", (0.98, 0.58, 0.78, 1))
    glow = get_or_make_mat("Mat_RuneLitGold", (1.0, 0.86, 0.3, 1))
    objs = []
    # Main trunk + spreading roots
    objs.append(prim_cyl((0, 0, 3.0), 1.45, 0.75, 6.2, bark, verts=14))
    for i in range(6):
        ang = i * (math.tau / 6.0)
        objs.append(prim_cyl((math.cos(ang)*1.3, math.sin(ang)*1.3, 0.55), 0.55, 0.22, 2.2, bark, verts=10, rot=(0.45*math.sin(ang), -0.45*math.cos(ang), ang)))
    # Branches
    for ang, z, tilt in [(0.3, 5.2, 0.55), (2.3, 5.5, 0.6), (4.3, 5.0, 0.58)]:
        objs.append(prim_cyl((math.cos(ang)*1.2, math.sin(ang)*1.2, z), 0.45, 0.22, 2.8, bark, verts=10, rot=(tilt*math.sin(ang), -tilt*math.cos(ang), ang)))
    # Glowing Starlight alcove crystal in trunk
    objs.append(prim_sphere((0, 1.15, 2.0), (0.48, 0.35, 0.72), glow, subdivs=2))
    # Lush cloud canopies
    canopies = [
        ((0, 0, 7.6), (3.4, 3.4, 2.1), leaf_em),
        ((2.2, 1.0, 6.9), (2.3, 2.3, 1.6), leaf_pk),
        ((-2.2, 0.8, 7.1), (2.4, 2.4, 1.6), leaf_em),
        ((0.4, -2.3, 6.8), (2.5, 2.5, 1.7), leaf_pk),
        ((1.5, -1.5, 8.2), (2.0, 2.0, 1.4), leaf_em),
        ((-1.4, -1.6, 8.0), (2.1, 2.1, 1.5), leaf_pk),
        ((0.0, 2.1, 7.0), (2.2, 2.2, 1.5), leaf_em),
    ]
    for loc, sc, mat in canopies:
        objs.append(prim_sphere(loc, sc, mat, subdivs=3))
    join_and_export(objs, "SM_StarlightTree.fbx")


def build_cottage_t1():
    reset_scene()
    stone = get_or_make_mat("Mat_ShrineStone", (0.68, 0.72, 0.76, 1))
    plaster = get_or_make_mat("Mat_CottagePlaster", (0.97, 0.93, 0.84, 1))
    timber = get_or_make_mat("Mat_CottageTimber", (0.46, 0.28, 0.16, 1))
    roof = get_or_make_mat("Mat_CottageRoofTeal", (0.18, 0.64, 0.68, 1))
    gold = get_or_make_mat("Mat_RuneLitGold", (1.0, 0.85, 0.3, 1))
    objs = []
    objs.append(prim_box((0, 0, 0.35), (5.2, 4.4, 0.7), stone, bevel=0.08))
    objs.append(prim_box((0, 0, 1.95), (4.8, 4.0, 2.6), plaster, bevel=0.12))
    # Timber corner posts & beams
    for sx in (-2.38, 2.38):
        for sy in (-1.98, 1.98):
            objs.append(prim_box((sx, sy, 1.95), (0.28, 0.28, 2.7), timber, bevel=0.03))
    objs.append(prim_box((0, -2.02, 3.1), (5.0, 0.24, 0.26), timber, bevel=0.03))
    # Sloped curved storybook roof (two pitched halves + peak cap)
    objs.append(prim_box((-1.45, 0, 4.25), (3.6, 4.9, 0.34), roof, rot=(0, -0.58, 0), bevel=0.08))
    objs.append(prim_box((1.45, 0, 4.25), (3.6, 4.9, 0.34), roof, rot=(0, 0.58, 0), bevel=0.08))
    objs.append(prim_cyl((0, 0, 5.15), 0.25, 0.25, 5.0, timber, rot=(math.pi/2, 0, 0)))
    # Chimney
    objs.append(prim_box((1.6, 1.0, 4.8), (0.85, 0.85, 2.2), stone, bevel=0.06))
    # Front Door + warm glowing windows
    objs.append(prim_box((0, -2.06, 1.45), (1.15, 0.24, 2.0), timber, bevel=0.05))
    objs.append(prim_sphere((0, -2.18, 2.65), (0.24, 0.14, 0.24), gold, subdivs=2))
    for wx in (-1.45, 1.45):
        objs.append(prim_box((wx, -2.05, 1.95), (0.78, 0.18, 0.78), gold, bevel=0.04))
    join_and_export(objs, "SM_SanctuaryCottage_T1.fbx")


def build_cottage_t2():
    reset_scene()
    stone = get_or_make_mat("Mat_ShrineStone", (0.68, 0.72, 0.76, 1))
    plaster = get_or_make_mat("Mat_CottagePlaster", (0.97, 0.93, 0.84, 1))
    timber = get_or_make_mat("Mat_CottageTimber", (0.46, 0.28, 0.16, 1))
    roof = get_or_make_mat("Mat_CottageRoofCoral", (0.92, 0.42, 0.44, 1))
    gold = get_or_make_mat("Mat_RuneLitGold", (1.0, 0.85, 0.3, 1))
    objs = []
    # Grand stone base + porch
    objs.append(prim_box((0, 0, 0.45), (7.0, 5.6, 0.9), stone, bevel=0.08))
    objs.append(prim_box((0, -3.1, 0.35), (3.4, 1.4, 0.7), stone, bevel=0.06))
    # Two-story main manor
    objs.append(prim_box((-0.4, 0, 2.55), (5.8, 4.8, 3.6), plaster, bevel=0.14))
    objs.append(prim_box((-0.4, 0, 5.35), (4.2, 4.9, 0.36), roof, rot=(0, -0.52, 0), bevel=0.08))
    objs.append(prim_box((-1.95, 0, 5.25), (3.8, 5.4, 0.36), roof, rot=(0, -0.55, 0), bevel=0.08))
    objs.append(prim_box((1.15, 0, 5.25), (3.8, 5.4, 0.36), roof, rot=(0, 0.55, 0), bevel=0.08))
    # Wizard Turret on the right!
    objs.append(prim_cyl((2.7, -0.5, 3.4), 1.45, 1.35, 5.6, plaster, verts=16))
    objs.append(prim_cyl((2.7, -0.5, 7.1), 1.95, 0.08, 2.6, roof, verts=16))
    objs.append(prim_sphere((2.7, -0.5, 8.55), (0.32, 0.32, 0.32), gold, subdivs=2))
    # Front door, porch beams, glowing windows
    objs.append(prim_box((-0.4, -2.45, 1.75), (1.35, 0.25, 2.3), timber, bevel=0.05))
    for px in (-1.3, 0.5):
        objs.append(prim_cyl((px, -3.55, 1.9), 0.16, 0.16, 2.6, timber, verts=10))
    objs.append(prim_box((-0.4, -3.1, 3.15), (3.2, 1.6, 0.24), roof, rot=(0.25, 0, 0), bevel=0.06))
    for wx, wz in [(-1.9, 2.2), (1.1, 2.2), (-1.4, 3.7), (0.6, 3.7), (2.7, 4.6)]:
        wy = -2.45 if wx < 2.0 else -1.88
        objs.append(prim_box((wx, wy, wz), (0.85, 0.2, 0.9), gold, bevel=0.05))
    join_and_export(objs, "SM_SanctuaryCottage_T2.fbx")


def build_trees_and_foliage():
    def foliage_mats():
        return (
            get_or_make_mat("Mat_TreeBark", (0.42, 0.27, 0.17, 1)),
            get_or_make_mat("Mat_CanopyEmerald", (0.18, 0.64, 0.28, 1)),
            get_or_make_mat("Mat_CanopyBlossomPink", (0.98, 0.58, 0.78, 1)),
            get_or_make_mat("Mat_CanopySunGold", (0.96, 0.78, 0.24, 1)),
            get_or_make_mat("Mat_CliffMossyStone", (0.42, 0.46, 0.50, 1)),
            get_or_make_mat("Mat_CrystalCyan", (0.3, 0.92, 1.0, 1)),
        )

    # Oak
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = [
        prim_cyl((0, 0, 1.6), 0.52, 0.28, 3.4, bark, verts=10),
        prim_sphere((0, 0, 3.9), (1.75, 1.75, 1.45), em, subdivs=3),
        prim_sphere((1.1, 0.6, 3.3), (1.15, 1.15, 1.0), em, subdivs=2),
        prim_sphere((-1.0, -0.5, 3.4), (1.2, 1.2, 1.05), em, subdivs=2),
    ]
    join_and_export(objs, "SM_StylizedTree_Oak.fbx")

    # Blossom
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = [
        prim_cyl((0, 0, 1.5), 0.44, 0.24, 3.2, bark, verts=10),
        prim_sphere((0, 0, 3.6), (1.65, 1.65, 1.3), pk, subdivs=3),
        prim_sphere((0.9, -0.7, 3.1), (1.1, 1.1, 0.9), pk, subdivs=2),
        prim_sphere((-0.9, 0.6, 3.2), (1.15, 1.15, 0.95), pk, subdivs=2),
    ]
    join_and_export(objs, "SM_StylizedTree_Blossom.fbx")

    # Bush
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = [
        prim_sphere((0, 0, 0.55), (0.95, 0.95, 0.72), em, subdivs=2),
        prim_sphere((0.55, 0.2, 0.45), (0.65, 0.65, 0.52), em, subdivs=2),
        prim_sphere((-0.5, -0.25, 0.45), (0.6, 0.6, 0.5), em, subdivs=2),
    ]
    join_and_export(objs, "SM_StylizedBush.fbx")

    # Rock
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = [
        prim_sphere((0, 0, 0.45), (1.15, 0.92, 0.72), rock_m, subdivs=2, rot=(0.1, 0.2, 0.4)),
        prim_sphere((0.75, 0.35, 0.28), (0.65, 0.58, 0.45), rock_m, subdivs=2, rot=(0.2, -0.1, 1.0)),
    ]
    join_and_export(objs, "SM_StylizedRock.fbx")

    # Flower Cluster
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = []
    for fx, fy, mat in [(0, 0, pk), (0.35, 0.25, gold), (-0.32, 0.22, pk), (0.15, -0.35, gold)]:
        objs.append(prim_cyl((fx, fy, 0.18), 0.04, 0.03, 0.36, em, verts=6))
        objs.append(prim_sphere((fx, fy, 0.38), (0.18, 0.18, 0.1), mat, subdivs=2))
    join_and_export(objs, "SM_FlowerCluster.fbx")

    # Glowing Mushroom
    reset_scene()
    bark, em, pk, gold, rock_m, cyan = foliage_mats()
    objs = [
        prim_cyl((0, 0, 0.32), 0.14, 0.10, 0.65, get_or_make_mat("Mat_CottagePlaster", (0.95, 0.92, 0.85, 1)), verts=10),
        prim_sphere((0, 0, 0.72), (0.52, 0.52, 0.32), cyan, subdivs=3),
    ]
    join_and_export(objs, "SM_GlowingMushroom.fbx")


def build_shrine_and_gameplay_props():
    def prop_mats():
        return (
            get_or_make_mat("Mat_ShrineStone", (0.68, 0.72, 0.76, 1)),
            get_or_make_mat("Mat_ShrineGold", (0.96, 0.76, 0.22, 1)),
            get_or_make_mat("Mat_CrystalCyan", (0.28, 0.92, 1.0, 1)),
            get_or_make_mat("Mat_LilyPadGreen", (0.22, 0.74, 0.32, 1)),
            get_or_make_mat("Mat_LotusPink", (0.98, 0.52, 0.74, 1)),
            get_or_make_mat("Mat_ChestWood", (0.55, 0.33, 0.18, 1)),
            get_or_make_mat("Mat_BerryPink", (0.98, 0.36, 0.58, 1)),
            get_or_make_mat("Mat_CanopyEmerald", (0.18, 0.64, 0.28, 1)),
        )

    # Shrine Arch
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_box((-2.2, 0, 2.2), (0.95, 0.95, 4.4), stone, bevel=0.06),
        prim_box((2.2, 0, 2.2), (0.95, 0.95, 4.4), stone, bevel=0.06),
        prim_box((0, 0, 4.7), (6.2, 1.15, 0.95), stone, bevel=0.08),
        prim_box((0, 0, 5.35), (4.6, 0.85, 0.55), gold, bevel=0.05),
        prim_sphere((0, 0, 6.05), (0.45, 0.45, 0.75), cyan, subdivs=2),
    ]
    join_and_export(objs, "SM_ShrineArch.fbx")

    # Shrine Pillar
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_box((0, 0, 0.25), (1.1, 1.1, 0.5), stone, bevel=0.05),
        prim_cyl((0, 0, 1.75), 0.42, 0.36, 2.6, stone, verts=12),
        prim_box((0, 0, 3.2), (0.95, 0.95, 0.35), gold, bevel=0.04),
    ]
    join_and_export(objs, "SM_ShrinePillar.fbx")

    # Rune Pedestal (Body stone + top glowing orb)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_cyl((0, 0, 0.75), 0.68, 0.48, 1.5, stone, verts=10),
        prim_torus((0, 0, 1.52), 0.42, 0.08, gold),
        prim_sphere((0, 0, 2.15), (0.34, 0.34, 0.52), cyan, subdivs=2),
    ]
    join_and_export(objs, "SM_ShrinePedestal.fbx")

    # Companion Pressure Switch
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_cyl((0, 0, 0.14), 1.45, 1.35, 0.28, stone, verts=16),
        prim_cyl((0, 0, 0.32), 1.05, 1.02, 0.16, gold, verts=16),
    ]
    join_and_export(objs, "SM_PressureSwitch.fbx")

    # Tide Gate
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_box((0, 0, 2.0), (4.2, 0.65, 4.0), stone, bevel=0.06),
        prim_torus((0, 0, 2.1), 1.05, 0.16, gold, rot=(math.pi/2, 0, 0)),
        prim_sphere((0, 0, 2.1), (0.45, 0.45, 0.45), cyan, subdivs=2),
    ]
    join_and_export(objs, "SM_TideGate.fbx")

    # Lily Pad Bridge Platform (big walkable pad + pink lotus flower!)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [prim_cyl((0, 0, 0.10), 1.55, 1.55, 0.20, lily, verts=22)]
    for i in range(6):
        ang = i * (math.tau / 6.0)
        objs.append(prim_sphere((0.95 + 0.28*math.cos(ang), 0.65 + 0.28*math.sin(ang), 0.32), (0.22, 0.12, 0.14), lotus, subdivs=2, rot=(0.2, 0, ang)))
    objs.append(prim_sphere((0.95, 0.65, 0.35), (0.14, 0.14, 0.12), gold, subdivs=2))
    join_and_export(objs, "SM_LilyPadBridge.fbx")

    # Treasure Chest
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_box((0, 0, 0.35), (1.15, 0.78, 0.65), wood, bevel=0.05),
        prim_cyl((0, 0, 0.68), 0.39, 0.39, 1.15, wood, verts=14, rot=(0, math.pi/2, 0)),
        prim_box((0, 0, 0.55), (1.20, 0.83, 0.12), gold, bevel=0.02),
        prim_sphere((0, -0.42, 0.55), (0.14, 0.08, 0.14), gold, subdivs=2),
    ]
    join_and_export(objs, "SM_TreasureChest.fbx")

    # Crafting Station (Hearth + Starlight Cauldron)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_cyl((0, 0, 0.15), 1.25, 1.15, 0.30, stone, verts=14),
        prim_sphere((0, 0, 0.82), (0.72, 0.72, 0.62), stone, subdivs=3),
        prim_torus((0, 0, 1.25), 0.56, 0.10, gold),
        prim_cyl((0, 0, 1.18), 0.50, 0.50, 0.12, cyan, verts=16),
    ]
    join_and_export(objs, "SM_CraftingStation.fbx")

    # Upgrade Altar
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_cyl((0, 0, 0.18), 1.5, 1.3, 0.36, stone, verts=16),
        prim_cyl((0, 0, 0.52), 1.0, 0.85, 0.34, stone, verts=16),
        prim_torus((0, 0, 1.45), 0.62, 0.09, gold, rot=(0.35, 0.2, 0)),
        prim_sphere((0, 0, 1.45), (0.28, 0.28, 0.45), cyan, subdivs=2),
    ]
    join_and_export(objs, "SM_UpgradeAltar.fbx")

    # Star Shard
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_cyl((0, 0, 0.45), 0.32, 0.02, 0.90, gold, verts=6),
        prim_cyl((0, 0, -0.45), 0.02, 0.32, 0.90, gold, verts=6),
    ]
    join_and_export(objs, "SM_StarShard.fbx")

    # Buddy Toy Ball
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_sphere((0, 0, 0.42), (0.42, 0.42, 0.42), lotus, subdivs=3),
        prim_torus((0, 0, 0.42), 0.43, 0.04, gold),
    ]
    join_and_export(objs, "SM_BuddyToyBall.fbx")

    # Star Charm (Capture Orb)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_sphere((0, 0, 0), (0.22, 0.22, 0.22), cyan, subdivs=3),
        prim_torus((0, 0, 0), 0.23, 0.035, gold, rot=(0.4, 0.2, 0)),
    ]
    join_and_export(objs, "SM_StarCharm.fbx")

    # Magic Berry (Treat)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_sphere((0, 0, 0), (0.18, 0.18, 0.20), berry, subdivs=3),
        prim_sphere((0.06, 0, 0.20), (0.10, 0.05, 0.03), leaf, subdivs=2, rot=(0, -0.4, 0)),
    ]
    join_and_export(objs, "SM_MagicBerry.fbx")

    # Zelda Glider
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    objs = [
        prim_box((0, 0, 0), (1.8, 0.95, 0.06), leaf, bevel=0.02),
        prim_box((0, 0, 0.02), (0.12, 1.05, 0.10), gold, bevel=0.02),
    ]
    join_and_export(objs, "SM_Glider.fbx")

    # Elder Pip NPC (Wise owl spirit with wizard hat & glowing staff)
    reset_scene()
    stone, gold, cyan, lily, lotus, wood, berry, leaf = prop_mats()
    cloak = get_or_make_mat("Mat_CottageRoofTeal", (0.18, 0.64, 0.68, 1))
    cream = get_or_make_mat("Mat_CottagePlaster", (0.97, 0.93, 0.84, 1))
    dark = get_or_make_mat("Mat_EyeDark", (0.04, 0.04, 0.06, 1))
    objs = [
        prim_sphere((0, 0, 0.62), (0.55, 0.50, 0.65), cloak, subdivs=3),
        prim_sphere((0, -0.15, 0.55), (0.38, 0.36, 0.45), cream, subdivs=2),
        prim_sphere((0, 0, 1.25), (0.42, 0.40, 0.38), cream, subdivs=3),
        prim_cyl((0, 0, 1.82), 0.58, 0.05, 0.85, cloak, verts=16, rot=(-0.15, 0, 0)),
        prim_torus((0, 0, 1.48), 0.48, 0.07, gold),
        prim_sphere((-0.16, -0.36, 1.28), (0.08, 0.06, 0.08), dark, subdivs=2),
        prim_sphere((0.16, -0.36, 1.28), (0.08, 0.06, 0.08), dark, subdivs=2),
        prim_cyl((0.68, -0.15, 0.95), 0.05, 0.04, 1.9, get_or_make_mat("Mat_TreeBark", (0.42, 0.27, 0.17, 1)), verts=8),
        prim_sphere((0.68, -0.15, 1.98), (0.18, 0.18, 0.22), cyan, subdivs=2),
    ]
    join_and_export(objs, "SM_ElderPip.fbx")


if __name__ == "__main__":
    build_starlight_tree()
    build_cottage_t1()
    build_cottage_t2()
    build_trees_and_foliage()
    build_shrine_and_gameplay_props()
