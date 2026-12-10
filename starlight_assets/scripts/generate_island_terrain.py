import bpy
import bmesh
import math
import os

EXPORT_DIR = r"c:\Users\gagee\Downloads\Lilah Games\starlight_assets\exports"
os.makedirs(EXPORT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.78
    return m


def smooth_step(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = wx * vx + wy * vy
    if c1 <= 0.0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    b = c1 / c2
    return math.hypot(px - (ax + b * vx), py - (ay + b * vy))


def eval_terrain_height(x, y):
    # Base rolling organic variation
    wave = 0.35 * math.sin(x * 0.08) * math.cos(y * 0.07) + 0.18 * math.sin(x * 0.16 + y * 0.12)

    # Central Sanctuary Glade (radius ~26m around 0,0) -> smooth plateau at Z = 3.0m
    r_sanctuary = math.hypot(x, y)
    w_sanctuary = 1.0 - smooth_step(18.0, 32.0, r_sanctuary)

    # Sparkle Lagoon basin (East: centered near x=63, y=0)
    # Channel around x=52, y=0..6 separates West beach from Tidepool Shrine Island (x=74, y=4)
    dx_lag = (x - 62.0) / 28.0
    dy_lag = (y - 0.0) / 30.0
    d_lag = math.hypot(dx_lag, dy_lag)
    w_lagoon = 1.0 - smooth_step(0.68, 1.15, d_lag)

    # Tidepool Shrine Courtyard Island at (74, 4) radius ~13.5m -> Z = +0.9m
    r_shrine = math.hypot(x - 74.0, y - 4.0)
    w_shrine = 1.0 - smooth_step(9.5, 15.5, r_shrine)

    # Stepping islet at (53, -15) -> Z = +0.55m
    r_islet = math.hypot(x - 53.0, y + 15.0)
    w_islet = 1.0 - smooth_step(4.5, 8.5, r_islet)

    # Dragon Overlook Ridge at (58, -32) -> Z = +4.5m plateau
    r_dragon = math.hypot((x - 58.0) / 1.2, y + 32.0)
    w_dragon = 1.0 - smooth_step(8.0, 17.0, r_dragon)

    # East Waterfall Cliff behind Lagoon (x > 90, |y| < 26) -> Z = +11.5m
    w_cliff_e = smooth_step(86.0, 99.0, x) * (1.0 - smooth_step(16.0, 32.0, abs(y)))

    # North Sunny Meadow rolling hills (y > 42)
    w_meadow = smooth_step(35.0, 65.0, y) * (1.0 - smooth_step(55.0, 95.0, abs(x)))
    h_meadow = 4.5 + 3.2 * math.sin(x * 0.07) + 2.5 * math.cos(y * 0.06)

    # West Fairy Woods terraced hills (x < -36)
    w_woods = smooth_step(32.0, 62.0, -x) * (1.0 - smooth_step(50.0, 90.0, abs(y)))
    h_woods = 4.2 + 2.2 * math.sin(y * 0.08) + 1.8 * math.cos(x * 0.09)

    # South Dragoncrest Cliffs (y < -45)
    w_south = smooth_step(40.0, 72.0, -y) * (1.0 - smooth_step(55.0, 95.0, abs(x)))
    h_south = 6.5 + 4.0 * math.cos(x * 0.06) + 2.0 * math.sin(y * 0.1)

    # Base island height (gentle 3.0m)
    z = 3.0 + wave

    # Blend horizon biomes
    z = z * (1.0 - 0.65 * w_meadow) + h_meadow * (0.65 * w_meadow)
    z = z * (1.0 - 0.60 * w_woods) + h_woods * (0.60 * w_woods)
    z = z * (1.0 - 0.70 * w_south) + h_south * (0.70 * w_south)

    # Carve Sparkle Lagoon basin down to -1.85m
    z = z * (1.0 - w_lagoon) + (-1.85 + 0.15 * wave) * w_lagoon

    # Raise Shrine Island, Islet, Dragon Ridge, Waterfall Cliff
    z = z * (1.0 - w_shrine) + 0.90 * w_shrine
    z = z * (1.0 - w_islet) + 0.55 * w_islet
    z = z * (1.0 - w_dragon) + 4.50 * w_dragon
    z = max(z, 3.0 * (1.0 - w_cliff_e) + 11.5 * w_cliff_e) if w_cliff_e > 0.05 else z

    # Gentle ramp path from Sanctuary (20, 0) down to Lagoon West Beach (42, 0, Z=0.35m)
    d_east_path = dist_to_segment(x, y, 16.0, 0.0, 44.0, 0.0)
    if x > 14.0 and x < 46.0 and d_east_path < 9.0:
        t_ramp = smooth_step(18.0, 42.0, x)
        path_target = 3.0 * (1.0 - t_ramp) + 0.35 * t_ramp
        w_ramp = 1.0 - smooth_step(3.8, 9.0, d_east_path)
        z = z * (1.0 - w_ramp) + path_target * w_ramp

    # Keep Central Sanctuary Glade flat & clean
    z = z * (1.0 - w_sanctuary) + (3.0 + 0.06 * wave) * w_sanctuary

    # Outer Island shoreline drop-off into ocean (r > 92m)
    r_island = math.hypot(x * 0.96, y * 1.02)
    w_outer = smooth_step(88.0, 108.0, r_island)
    z = z * (1.0 - w_outer) + (-2.8) * w_outer

    return z


def build_island():
    clear_scene()

    mats = [
        make_mat("Mat_GrassLush", (0.20, 0.68, 0.24, 1.0)),     # 0
        make_mat("Mat_GrassMeadow", (0.34, 0.76, 0.22, 1.0)),   # 1
        make_mat("Mat_Path", (0.76, 0.60, 0.40, 1.0)),          # 2
        make_mat("Mat_Cliff", (0.42, 0.46, 0.50, 1.0)),         # 3
        make_mat("Mat_Sand", (0.94, 0.84, 0.58, 1.0)),          # 4
        make_mat("Mat_LagoonBed", (0.18, 0.56, 0.62, 1.0)),     # 5
    ]

    mesh = bpy.data.meshes.new("SM_StarlightTerrain")
    obj = bpy.data.objects.new("SM_StarlightTerrain", mesh)
    bpy.context.collection.objects.link(obj)
    for m in mats:
        mesh.materials.append(m)

    bm = bmesh.new()
    nx, ny = 148, 148
    size = 220.0
    half = size * 0.5

    verts = []
    for iy in range(ny + 1):
        row = []
        y = -half + (iy / ny) * size
        for ix in range(nx + 1):
            x = -half + (ix / nx) * size
            z = eval_terrain_height(x, y)
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)

    bm.verts.ensure_lookup_table()
    for iy in range(ny):
        for ix in range(nx):
            v00 = verts[iy][ix]
            v10 = verts[iy][ix + 1]
            v11 = verts[iy + 1][ix + 1]
            v01 = verts[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True

    bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median()
        n = f.normal
        cx, cy, cz = c.x, c.y, c.z

        # Compute slope & path proximity
        slope = 1.0 - max(0.0, min(1.0, n.z))
        d_path_e = dist_to_segment(cx, cy, 4.0, 0.0, 41.0, 0.0)
        d_path_n = dist_to_segment(cx, cy, 0.0, 8.0, 0.0, 52.0)
        d_path_w = dist_to_segment(cx, cy, -8.0, 0.0, -48.0, 0.0)
        on_path = min(d_path_e, d_path_n, d_path_w) < 3.4

        # Shrine courtyard paving
        r_shrine = math.hypot(cx - 74.0, cy - 4.0)
        if cz < -0.55:
            f.material_index = 5  # LagoonBed
        elif cz < 0.72:
            f.material_index = 4  # Sand
        elif r_shrine < 9.5:
            f.material_index = 3  # Shrine stone courtyard
        elif slope > 0.19 or cz > 8.0:
            f.material_index = 3  # Cliff
        elif on_path:
            f.material_index = 2  # Warm dirt path
        elif cy > 30.0 or cx < -30.0:
            f.material_index = 1  # Meadow / Woods bright grass
        else:
            f.material_index = 0  # Sanctuary lush grass

    bm.to_mesh(mesh)
    bm.free()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    out_path = os.path.join(EXPORT_DIR, "SM_StarlightTerrain.fbx")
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


if __name__ == "__main__":
    build_island()
