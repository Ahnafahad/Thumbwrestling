"""
Build script for Thumb War final hand v1 (Stage 1: hand_v1.glb & hand_v1_lod1.glb).
Run headless with Blender 5.2+:
    D:/DevTools/blender-5.2.3-windows-x64/blender.exe -b --python build_hand_v1.py

Reuses the exact anatomical proportions and neutral grip angles from
games/thumb-war/assets/blockout/build_blockout.py (ground truth).
Builds ONE mirror-free right hand with:
- Smooth organic cartoon mesh (metaballs -> smooth -> decimate; palm+thumb continuous,
  4 fingers as separate manifold shells inside one single mesh so outline passes split them)
- Exact §12.4 armature bone names with rest pose = blockout neutral grip pose
- Bone-heat automatic weights (isolated per shell to avoid cross-finger bleed)
- 3-tone neutral albedo vertex color (tint-driven) + packed 512x512 ink crease texture
- Single PBR material in GLB
- Empty sockets: socket_tip, socket_nail, socket_ring, socket_wrap
- 4 NLA clips (no thumb animation): grip_idle (2s loop), grip_tense, celebrate, defeat
- hand_v1.glb (<= 12k tris) and hand_v1_lod1.glb (<= 6k tris)
- Validation via GLB binary JSON inspection + Blender re-import assertions
- Previews: previews/hand_v1.png (1024x1024 2x2 sheet) and previews/hand_v1_grip_side.png
"""

import json
import math
import os
import struct
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

BASE_DIR = r"D:/labs/tw-assets/games/thumb-war/assets"
MODELS_DIR = os.path.join(BASE_DIR, "models")
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews")
os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(PREVIEWS_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Ground-Truth Proportions & Neutral Grip Angles (from build_blockout.py)
# ---------------------------------------------------------------------------
TW = 0.022
TL = 0.065

THUMB_L_CMC = 0.045
THUMB_L_MCP = 0.034
THUMB_L_IP = 0.028
THUMB_L_TIP = 0.008

FINGER_SPECS = {
    "index":  {"head": (0.001, 0.092,  0.0280), "lens": (0.044, 0.026, 0.021), "rad": (0.0098, 0.0086, 0.0076)},
    "middle": {"head": (0.002, 0.096,  0.0095), "lens": (0.048, 0.030, 0.023), "rad": (0.0098, 0.0086, 0.0076)},
    "ring":   {"head": (0.001, 0.092, -0.0090), "lens": (0.045, 0.028, 0.022), "rad": (0.0092, 0.0080, 0.0070)},
    "pinky":  {"head": (0.000, 0.084, -0.0270), "lens": (0.036, 0.021, 0.018), "rad": (0.0082, 0.0072, 0.0064)},
}
FINGER_ORDER = ["index", "middle", "ring", "pinky"]

BONE_NAMES = [
    "wrist",
    "thumb_cmc", "thumb_mcp", "thumb_ip", "thumb_tip",
    "index_01", "index_02", "index_03",
    "middle_01", "middle_02", "middle_03",
    "ring_01", "ring_02", "ring_03",
    "pinky_01", "pinky_02", "pinky_03",
]

WRIST_FLEX_DEG = -3.0
WRIST_DEV_DEG = 22.0
WRIST_PRON_DEG = 10.0

# G1 fingers_neutral_deg reference tables (bare-hand J-hook clasp)
G1_FINGERS_P1 = {
    "index":  {"mcp_flex": 40.0, "mcp_spread":  5.0, "pip": 90.0, "dip": 55.0},
    "middle": {"mcp_flex": 45.0, "mcp_spread":  3.0, "pip": 95.0, "dip": 60.0},
    "ring":   {"mcp_flex": 50.0, "mcp_spread": -3.0, "pip": 95.0, "dip": 60.0},
    "pinky":  {"mcp_flex": 55.0, "mcp_spread": -5.0, "pip": 90.0, "dip": 55.0},
}

G1_FINGERS_P2 = {
    "index":  {"mcp_flex": 55.0, "mcp_spread":  5.0, "pip": 95.0, "dip": 60.0},
    "middle": {"mcp_flex": 55.0, "mcp_spread":  3.0, "pip": 95.0, "dip": 60.0},
    "ring":   {"mcp_flex": 55.0, "mcp_spread": -3.0, "pip": 95.0, "dip": 60.0},
    "pinky":  {"mcp_flex": 60.0, "mcp_spread": -5.0, "pip": 90.0, "dip": 55.0},
}

# Rest pose uses G1's full J-hook curl (G1 p2 flexion) with 0 deg spread so curled
# fingers sit flush side-by-side without gaps (within G1's 0-5 deg intra-clasp spread).
FINGERS_NEUTRAL_P1 = {
    "index":  {"mcp_flex": 55.0, "mcp_spread": 0.0, "pip": 95.0, "dip": 60.0},
    "middle": {"mcp_flex": 55.0, "mcp_spread": 0.0, "pip": 95.0, "dip": 60.0},
    "ring":   {"mcp_flex": 55.0, "mcp_spread": 0.0, "pip": 95.0, "dip": 60.0},
    "pinky":  {"mcp_flex": 60.0, "mcp_spread": 0.0, "pip": 90.0, "dip": 55.0},
}

THUMB_NEUTRAL_P1 = {"cmc_flex": 10.0, "cmc_abd": 40.0, "mcp": 15.0, "ip": 10.0}

CMC_BASE_EULER_DEG = (75.0, -50.0, -10.0)
CMC_ABD_SIGN = -1.0
CMC_FLEX_SIGN = -1.0

# Two-hand neutral grip world transforms (bare-hand clasp, ~0.8 TW palm gap, ~1.0 TL thumb bases)
FOREARM_TO_TABLE_DEG = 50.0
ARM_YAW_DEG = 12.0
P1_WORLD_LOC = Vector((0.025, -0.032, 0.207))
P2_WORLD_LOC = Vector((-0.025, 0.032, 0.207))
P1_WORLD_ROT = Euler((math.radians(FOREARM_TO_TABLE_DEG), 0.0, math.radians(ARM_YAW_DEG)), 'XYZ')
P2_WORLD_ROT = (Matrix.Rotation(math.pi, 3, 'Z') @ P1_WORLD_ROT.to_matrix()).to_euler('XYZ')

# ART_DIRECTION.md Palette
HEX_TONE_A_LIGHT = 0xffe2cd
HEX_TONE_A_BASE = 0xf7c3a0
HEX_TONE_A_SHADOW = 0xe0946c
HEX_INK = 0x4a2618
HEX_TEAL = 0x2fe3d3
HEX_CORAL = 0xff6a55


def hex_to_linear_rgb(hex_val):
    r = ((hex_val >> 16) & 0xFF) / 255.0
    g = ((hex_val >> 8) & 0xFF) / 255.0
    b = (hex_val & 0xFF) / 255.0
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b))


# ---------------------------------------------------------------------------
# 2. Compute Neutral-Pose Armature Rest Transforms
# ---------------------------------------------------------------------------
def build_neutral_armature():
    """
    Create temporary straight-finger blockout armature, apply exact neutral pose,
    then bake the posed heads/tails/rolls into a clean Rest-Pose Armature.
    """
    tmp_data = bpy.data.armatures.new("Arm_TMP")
    tmp_obj = bpy.data.objects.new("Arm_TMP", tmp_data)
    bpy.context.collection.objects.link(tmp_obj)
    bpy.context.view_layer.objects.active = tmp_obj

    bpy.ops.object.mode_set(mode='EDIT')
    eb = tmp_data.edit_bones

    b_wrist = eb.new("wrist")
    b_wrist.head = Vector((0.0, 0.0, 0.0))
    b_wrist.tail = Vector((0.0, 0.045, 0.0))
    b_wrist.align_roll(Vector((0.0, 0.0, 1.0)))

    cmc_head = Vector((-0.005, 0.022, 0.020))
    R_cmc_base = Euler([math.radians(a) for a in CMC_BASE_EULER_DEG], 'XYZ').to_matrix()
    t_y = R_cmc_base @ Vector((0.0, 1.0, 0.0))
    t_z = R_cmc_base @ Vector((0.0, 0.0, 1.0))

    mcp_head = cmc_head + t_y * THUMB_L_CMC
    ip_head = mcp_head + t_y * THUMB_L_MCP
    tip_head = ip_head + t_y * THUMB_L_IP
    tip_tail = tip_head + t_y * THUMB_L_TIP

    b_cmc = eb.new("thumb_cmc")
    b_cmc.head, b_cmc.tail, b_cmc.parent = cmc_head, mcp_head, b_wrist
    b_cmc.align_roll(t_z)

    b_mcp = eb.new("thumb_mcp")
    b_mcp.head, b_mcp.tail, b_mcp.parent, b_mcp.use_connect = mcp_head, ip_head, b_cmc, True
    b_mcp.align_roll(t_z)

    b_ip = eb.new("thumb_ip")
    b_ip.head, b_ip.tail, b_ip.parent, b_ip.use_connect = ip_head, tip_head, b_mcp, True
    b_ip.align_roll(t_z)

    b_tip = eb.new("thumb_tip")
    b_tip.head, b_tip.tail, b_tip.parent, b_tip.use_connect = tip_head, tip_tail, b_ip, True
    b_tip.align_roll(t_z)

    for fname, spec in FINGER_SPECS.items():
        h0 = Vector(spec["head"])
        l1, l2, l3 = spec["lens"]
        h1 = h0 + Vector((0.0, l1, 0.0))
        h2 = h1 + Vector((0.0, l2, 0.0))
        h3 = h2 + Vector((0.0, l3, 0.0))

        b1 = eb.new(f"{fname}_01")
        b1.head, b1.tail, b1.parent = h0, h1, b_wrist
        b1.align_roll(Vector((0.0, 0.0, 1.0)))

        b2 = eb.new(f"{fname}_02")
        b2.head, b2.tail, b2.parent, b2.use_connect = h1, h2, b1, True
        b2.align_roll(Vector((0.0, 0.0, 1.0)))

        b3 = eb.new(f"{fname}_03")
        b3.head, b3.tail, b3.parent, b3.use_connect = h2, h3, b2, True
        b3.align_roll(Vector((0.0, 0.0, 1.0)))

    bpy.ops.object.mode_set(mode='OBJECT')

    pb = tmp_obj.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'
    pb["wrist"].rotation_euler = Euler((
        math.radians(-WRIST_DEV_DEG),
        math.radians(-WRIST_PRON_DEG),
        math.radians(WRIST_FLEX_DEG),
    ), 'XYZ')
    pb["thumb_cmc"].rotation_euler = Euler((
        math.radians(CMC_FLEX_SIGN * THUMB_NEUTRAL_P1["cmc_flex"]),
        0.0,
        math.radians(CMC_ABD_SIGN * THUMB_NEUTRAL_P1["cmc_abd"]),
    ), 'XYZ')
    pb["thumb_mcp"].rotation_euler = Euler((math.radians(CMC_FLEX_SIGN * THUMB_NEUTRAL_P1["mcp"]), 0.0, 0.0), 'XYZ')
    pb["thumb_ip"].rotation_euler = Euler((math.radians(CMC_FLEX_SIGN * THUMB_NEUTRAL_P1["ip"]), 0.0, 0.0), 'XYZ')

    for fname, ang in FINGERS_NEUTRAL_P1.items():
        pb[f"{fname}_01"].rotation_euler = Euler((
            math.radians(ang["mcp_spread"]),
            0.0,
            math.radians(ang["mcp_flex"]),
        ), 'XYZ')
        pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(ang["pip"])), 'XYZ')
        pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(ang["dip"])), 'XYZ')

    bpy.context.view_layer.update()

    # Capture exact posed bone transforms in armature-local space
    rest_info = {}
    for bname in BONE_NAMES:
        p = pb[bname]
        parent_name = p.parent.name if p.parent else None
        connected = p.bone.use_connect
        rest_info[bname] = {
            "head": p.head.copy(),
            "tail": p.tail.copy(),
            "mat": p.matrix.copy(),
            "parent": parent_name,
            "connected": connected,
        }

    bpy.data.objects.remove(tmp_obj, do_unlink=True)
    bpy.data.armatures.remove(tmp_data)

    # Create final Armature with neutral grip baked into Rest Pose
    arm_data = bpy.data.armatures.new("Armature")
    arm_obj = bpy.data.objects.new("Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    arm_data.display_type = 'STICK'

    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    created = {}
    for bname in BONE_NAMES:
        info = rest_info[bname]
        b = eb.new(bname)
        b.head = info["head"]
        b.tail = info["tail"]
        if info["parent"]:
            b.parent = created[info["parent"]]
            b.use_connect = info["connected"]
        z_axis = info["mat"].to_3x3().col[2].normalized()
        b.align_roll(z_axis)
        created[bname] = b

    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()

    # Snapshot final bone transforms for mesh & socket placement
    final_bones = {}
    for bname in BONE_NAMES:
        b = arm_obj.pose.bones[bname]
        final_bones[bname] = {
            "head": b.head.copy(),
            "tail": b.tail.copy(),
            "mat": b.matrix.copy(),
            "length": b.bone.length,
        }

    return arm_obj, final_bones


# ---------------------------------------------------------------------------
# 3. Smooth Organic Cartoon Mesh Builders (Metaballs -> Smooth -> Decimate)
# ---------------------------------------------------------------------------
# Wyvill metaball field hits threshold 0.6 at ~0.68 of radius for isolated spheres,
# and blends thicker along dense chains. Scale factors calibrated below.
def add_mball_ellipsoid(mball, loc, radii_xyz, rot_mat3=None, stiffness=2.0, negative=False):
    el = mball.elements.new(type='ELLIPSOID')
    el.co = Vector(loc)
    # Use uniform base radius=1.0 and scale via size_x/y/z so ellipsoid axes match radii_xyz
    el.radius = 1.0
    el.size_x = radii_xyz[0] * 1.48
    el.size_y = radii_xyz[1] * 1.48
    el.size_z = radii_xyz[2] * 1.48
    el.stiffness = stiffness
    el.use_negative = negative
    if rot_mat3 is not None:
        el.rotation = rot_mat3.to_quaternion()
    return el


def add_mball_chain(mball, p0, p1, r0, r1, steps, rot_mat3=None, aspect=(1.0, 1.0, 1.0), stiffness=1.8):
    """Add overlapping ellipsoid chain between p0 and p1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    for i in range(steps + 1):
        t = i / steps
        pos = v0.lerp(v1, t)
        r = r0 + (r1 - r0) * t
        add_mball_ellipsoid(
            mball,
            pos,
            (r * aspect[0], r * aspect[1], r * aspect[2]),
            rot_mat3=rot_mat3,
            stiffness=stiffness,
        )


def mball_to_decimated_mesh(name, mball_obj, smooth_iters=4, target_tris=1200):
    """Convert metaball object to smooth clean triangulated mesh with target tri count."""
    bpy.ops.object.select_all(action='DESELECT')
    mball_obj.select_set(True)
    bpy.context.view_layer.objects.active = mball_obj
    bpy.ops.object.convert(target='MESH')
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name

    # Smooth out marching-cubes stepping
    smod = mesh_obj.modifiers.new(name="Smooth", type='SMOOTH')
    smod.factor = 0.5
    smod.iterations = smooth_iters
    bpy.ops.object.modifier_apply(modifier=smod.name)

    # Decimate to target triangle count
    cur_tris = sum(max(1, len(p.vertices) - 2) for p in mesh_obj.data.polygons)
    if cur_tris > target_tris:
        dmod = mesh_obj.modifiers.new(name="Decimate", type='DECIMATE')
        dmod.decimate_type = 'COLLAPSE'
        dmod.ratio = target_tris / float(cur_tris)
        dmod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dmod.name)

    # Light post-decimate normal/vertex polish so inverted-hull outline is crisp and crack-free
    smod2 = mesh_obj.modifiers.new(name="PostSmooth", type='SMOOTH')
    smod2.factor = 0.35
    smod2.iterations = 2
    bpy.ops.object.modifier_apply(modifier=smod2.name)

    # Ensure pure triangles
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh_obj.data)
    bm.free()

    for p in mesh_obj.data.polygons:
        p.use_smooth = True
    return mesh_obj


def build_palm_thumb_shell(bones, target_tris=5000):
    """
    Build continuous smooth organic forearm + wrist + palm + thenar + thumb shell.
    """
    mb_data = bpy.data.metaballs.new("MB_PalmThumb")
    mb_data.resolution = 0.0014
    mb_data.render_resolution = 0.0014
    mb_data.threshold = 0.6
    mb_obj = bpy.data.objects.new("MB_PalmThumb", mb_data)
    bpy.context.collection.objects.link(mb_obj)

    Mw = bones["wrist"]["mat"].to_3x3()
    M_cmc = bones["thumb_cmc"]["mat"].to_3x3()
    M_mcp = bones["thumb_mcp"]["mat"].to_3x3()
    M_ip = bones["thumb_ip"]["mat"].to_3x3()

    def wpt(local_xyz):
        return Mw @ Vector(local_xyz)

    # 1. Forearm & smooth wrist bend (from y=-0.16 in armature space up into palm heel)
    p_arm_bot = Vector((0.0, -0.155, 0.0))
    p_arm_mid = Vector((0.0, -0.080, 0.0))
    p_wrist = Vector((0.0, -0.005, 0.0))
    p_palm_heel = wpt((0.0, 0.018, 0.0))

    # Bezier-like forearm -> wrist -> palm heel curve
    n_arm = 16
    for i in range(n_arm + 1):
        t = i / n_arm
        # Quadratic Bezier from arm bottom -> wrist -> palm heel
        if t < 0.72:
            u = t / 0.72
            pos = p_arm_bot.lerp(p_wrist, u)
            rot_m = Matrix.Identity(3).lerp(Mw, u * 0.45).normalized()
        else:
            u = (t - 0.72) / 0.28
            pos = p_wrist.lerp(p_palm_heel, u)
            rot_m = Matrix.Identity(3).lerp(Mw, 0.45 + 0.55 * u).normalized()
        # Taper from forearm (0.032x0.025) down to wrist (0.022x0.029)
        rx = 0.0255 * (1.0 - 0.16 * min(1.0, t / 0.85))  # dorsal-palmar
        ry = 0.0155                                       # axial overlap
        rz = 0.0335 * (1.0 - 0.13 * min(1.0, t / 0.85))  # radial-ulnar
        add_mball_ellipsoid(mb_data, pos, (rx, ry, rz), rot_mat3=rot_m, stiffness=1.65)

    # 2. Palm body (chunky cartoon cushion with slight palmar cup and knuckle arch)
    # Hypothenar (ulnar) fleshy pad
    add_mball_chain(
        mb_data,
        wpt((-0.003, 0.020, -0.022)),
        wpt((0.000, 0.074, -0.024)),
        0.0160, 0.0145, steps=6, rot_mat3=Mw, aspect=(0.95, 1.15, 1.15), stiffness=1.65,
    )
    # Central palm cushion
    add_mball_chain(
        mb_data,
        wpt((-0.001, 0.024, 0.002)),
        wpt((0.001, 0.078, 0.004)),
        0.0165, 0.0155, steps=6, rot_mat3=Mw, aspect=(0.82, 1.15, 1.35), stiffness=1.65,
    )
    # Radial knuckle side (index base)
    add_mball_chain(
        mb_data,
        wpt((0.000, 0.036, 0.021)),
        wpt((0.001, 0.080, 0.024)),
        0.0155, 0.0142, steps=5, rot_mat3=Mw, aspect=(0.88, 1.15, 1.10), stiffness=1.65,
    )
    # Soft knuckle mounds & palmar web cushions at each MCP head (prevents thin/pinched base)
    for fname in FINGER_ORDER:
        fhead = bones[f"{fname}_01"]["head"]
        knuckle_back = fhead + Mw @ Vector((0.0025, -0.006, 0.0))
        add_mball_ellipsoid(mb_data, knuckle_back, (0.0115, 0.0135, 0.0115), rot_mat3=Mw, stiffness=1.6)
        palmar_web = fhead + Mw @ Vector((-0.0055, -0.005, 0.0))
        add_mball_ellipsoid(mb_data, palmar_web, (0.0095, 0.0120, 0.0108), rot_mat3=Mw, stiffness=1.55)

    # Subtle palmar cup indentation (negative metaball on inner palm center)
    add_mball_ellipsoid(
        mb_data,
        wpt((-0.0185, 0.056, -0.002)),
        (0.011, 0.024, 0.020),
        rot_mat3=Mw,
        stiffness=1.1,
        negative=True,
    )

    # 3. Thenar eminence + Thumb-Index web + Thumb shaft
    cmc_h = bones["thumb_cmc"]["head"]
    mcp_h = bones["thumb_mcp"]["head"]
    ip_h = bones["thumb_ip"]["head"]
    tip_h = bones["thumb_tip"]["head"]

    # Plump thenar pad bridging palm to thumb_cmc -> thumb_mcp
    thenar_mid = cmc_h.lerp(mcp_h, 0.55) + M_cmc @ Vector((0.0, 0.0, -0.007))
    add_mball_ellipsoid(mb_data, cmc_h.lerp(wpt((0.0, 0.028, 0.012)), 0.4), (0.017, 0.019, 0.016), rot_mat3=M_cmc, stiffness=1.65)
    add_mball_ellipsoid(mb_data, thenar_mid, (0.016, 0.021, 0.015), rot_mat3=M_cmc, stiffness=1.65)

    # Soft web bridge between thumb_mcp base and index_01 base
    idx_h = bones["index_01"]["head"]
    web_mid = mcp_h.lerp(idx_h, 0.48) + Mw @ Vector((-0.002, -0.010, 0.0))
    add_mball_ellipsoid(mb_data, web_mid, (0.010, 0.014, 0.012), rot_mat3=Mw, stiffness=1.5)

    # Smooth curved thumb spine: cmc -> mcp -> ip -> tip (chunky cartoon width ~2.5 cm, seamless transition)
    add_mball_chain(mb_data, cmc_h, mcp_h, 0.0158, 0.0138, steps=7, rot_mat3=M_cmc, aspect=(1.04, 1.0, 0.96), stiffness=1.65)
    add_mball_chain(mb_data, mcp_h, ip_h, 0.0136, 0.0124, steps=7, rot_mat3=M_mcp, aspect=(1.05, 1.0, 0.95), stiffness=1.65)
    add_mball_chain(mb_data, ip_h, tip_h, 0.0122, 0.0106, steps=7, rot_mat3=M_ip, aspect=(1.05, 1.0, 0.90), stiffness=1.65)

    # Soft rounded comic dome tip + palmar pad swell on thumb_ip
    tip_dome = tip_h - M_ip @ Vector((0.0, 0.0025, 0.0))
    add_mball_ellipsoid(mb_data, tip_dome, (0.0098, 0.0092, 0.0086), rot_mat3=M_ip, stiffness=1.65)
    palmar_pad = ip_h.lerp(tip_h, 0.55) + M_ip @ Vector((0.0, 0.0, -0.0040))
    add_mball_ellipsoid(mb_data, palmar_pad, (0.0095, 0.0115, 0.0068), rot_mat3=M_ip, stiffness=1.5)

    # Subtle dorsal nail-bed relief (smooth flat-ish raised nail contour)
    nail_pos = ip_h.lerp(tip_h, 0.62) + M_ip @ Vector((0.0, 0.0, 0.0066))
    add_mball_ellipsoid(mb_data, nail_pos, (0.0068, 0.0082, 0.0026), rot_mat3=M_ip, stiffness=1.6)

    return mball_to_decimated_mesh("Shell_PalmThumb", mb_obj, smooth_iters=4, target_tris=target_tris)


def build_finger_shell(fname, bones, target_tris=1150):
    """
    Build one smooth continuous curved cartoon finger shell along *_01 -> *_02 -> *_03.
    Uses quadratic Bezier rounding across PIP & DIP joints so there are zero mechanical hinges.
    """
    mb_data = bpy.data.metaballs.new(f"MB_{fname}")
    mb_data.resolution = 0.0014
    mb_data.render_resolution = 0.0014
    mb_data.threshold = 0.6
    mb_obj = bpy.data.objects.new(f"MB_{fname}", mb_data)
    bpy.context.collection.objects.link(mb_obj)

    h0 = bones[f"{fname}_01"]["head"]
    h1 = bones[f"{fname}_02"]["head"]
    h2 = bones[f"{fname}_03"]["head"]
    h3 = bones[f"{fname}_03"]["tail"]
    M1 = bones[f"{fname}_01"]["mat"].to_3x3()
    M2 = bones[f"{fname}_02"]["mat"].to_3x3()
    M3 = bones[f"{fname}_03"]["mat"].to_3x3()

    r1, r2, r3 = FINGER_SPECS[fname]["rad"]
    # Chunky cartoon scale (~1.12x blockout, soft rounded sausage silhouette)
    c_r0 = r1 * 1.11
    c_r1 = r2 * 1.14
    c_r2 = r3 * 1.15
    c_r3 = r3 * 1.05

    # Build smooth rounded spine across h0 -> h1 -> h2 -> h3
    pts = []
    p_1a = h0.lerp(h1, 0.84)
    p_1b = h1.lerp(h2, 0.18)
    p_2a = h1.lerp(h2, 0.82)
    p_2b = h2.lerp(h3, 0.20)

    def add_seg(a, b, ra, rb, mat, n):
        for i in range(n):
            t = i / n
            pts.append((a.lerp(b, t), ra + (rb - ra) * t, mat))

    def add_quad(a, ctrl, b, ra, rb, mat, n):
        for i in range(n):
            t = i / n
            mt = 1.0 - t
            pos = (mt * mt) * a + (2.0 * mt * t) * ctrl + (t * t) * b
            pts.append((pos, ra + (rb - ra) * t, mat))

    add_seg(h0, p_1a, c_r0, c_r1, M1, 6)
    add_quad(p_1a, h1, p_1b, c_r1, c_r1 * 0.99, M2, 5)
    add_seg(p_1b, p_2a, c_r1 * 0.99, c_r2, M2, 5)
    add_quad(p_2a, h2, p_2b, c_r2, c_r2 * 0.98, M3, 4)
    add_seg(p_2b, h3, c_r2 * 0.98, c_r3, M3, 5)
    pts.append((h3, c_r3 * 0.95, M3))

    for pos, r, rot_m in pts:
        add_mball_ellipsoid(mb_data, pos, (r * 1.04, r * 1.08, r * 1.11), rot_mat3=rot_m, stiffness=1.65)
    # Reinforce PIP & DIP knuckle volume so extra flexion never collapses knuckles
    add_mball_ellipsoid(mb_data, h1 + M1 @ Vector((0.0012, 0.0, 0.0)), (c_r1 * 1.06, c_r1 * 1.04, c_r1 * 1.10), rot_mat3=M2, stiffness=1.6)
    add_mball_ellipsoid(mb_data, h2 + M2 @ Vector((0.0010, 0.0, 0.0)), (c_r2 * 1.05, c_r2 * 1.04, c_r2 * 1.10), rot_mat3=M3, stiffness=1.6)

    return mball_to_decimated_mesh(f"Shell_{fname}", mb_obj, smooth_iters=3, target_tris=target_tris)


# ---------------------------------------------------------------------------
# 4. Automatic Bone-Heat Weights (Isolated per Shell -> Zero Cross-Bleed)
# ---------------------------------------------------------------------------
def weight_shell_to_armature(shell_obj, arm_obj, allowed_bones):
    """
    Temporarily mark only `allowed_bones` as deforming on `arm_obj`, run Blender's
    ARMATURE_AUTO bone-heat solver on `shell_obj`, then restore all bones' use_deform.
    """
    allowed = set(allowed_bones)
    for b in arm_obj.data.bones:
        b.use_deform = (b.name in allowed)

    bpy.ops.object.select_all(action='DESELECT')
    shell_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    for b in arm_obj.data.bones:
        b.use_deform = True

    # Ensure every vertex in shell_obj has non-zero total weight (fallback to allowed[0] if any)
    fallback_vg = shell_obj.vertex_groups.get(allowed_bones[0])
    if fallback_vg is None:
        fallback_vg = shell_obj.vertex_groups.new(name=allowed_bones[0])
    for v in shell_obj.data.vertices:
        total = sum(g.weight for g in v.groups)
        if total < 1e-4:
            fallback_vg.add([v.index], 1.0, 'REPLACE')


# ---------------------------------------------------------------------------
# 5. Deterministic Bone-Aligned UVs + 512x512 Ink Crease Texture + 3-Tone VCol
# ---------------------------------------------------------------------------
def create_crease_texture(size=512):
    """
    Generate a crisp 512x512 ink-line texture on pure white background.
    Neutral dark warm-ink strokes so skin tint multiplication keeps them dark ink.
    Atlas tiles:
      - Thumb:  u in [0.00, 0.50], v in [0.50, 1.00]
      - Palm:   u in [0.50, 1.00], v in [0.50, 1.00]
      - Fingers (4 columns): u in [0.25*k, 0.25*(k+1)], v in [0.00, 0.50]
    """
    import numpy as np

    buf = np.ones((size, size, 4), dtype=np.float32)
    # Dark neutral-warm ink (sRGB ~0.22,0.14,0.11 -> linear ~0.04,0.017,0.011)
    ink_lin = np.array([0.045, 0.022, 0.014, 1.0], dtype=np.float32)

    yy, xx = np.mgrid[0:size, 0:size]
    # Note: image row 0 is v=0 (bottom), row size-1 is v=1 (top)
    U = (xx + 0.5) / size
    V = (yy + 0.5) / size

    def draw_capsule_uv(u0, v0, u1, v1, half_w):
        du = u1 - u0
        dv = v1 - v0
        len2 = du * du + dv * dv + 1e-12
        t = np.clip(((U - u0) * du + (V - v0) * dv) / len2, 0.0, 1.0)
        pu = u0 + t * du
        pv = v0 + t * dv
        dist = np.sqrt((U - pu) ** 2 + (V - pv) ** 2)
        alpha = np.clip(1.0 - (dist - half_w * 0.65) / (half_w * 0.55 + 1e-6), 0.0, 1.0)
        for c in range(3):
            buf[..., c] = buf[..., c] * (1.0 - alpha) + ink_lin[c] * alpha

    def draw_arc_uv(uc, vc, ru, rv, a0, a1, half_w, steps=16):
        pts = [(uc + ru * math.cos(a), vc + rv * math.sin(a))
               for a in [a0 + (a1 - a0) * i / steps for i in range(steps + 1)]]
        for i in range(len(pts) - 1):
            draw_capsule_uv(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], half_w)

    lw = 0.0018  # crisp ~1 px line half-width

    # --- Thumb tile: u in [0, 0.5], v in [0.5, 1.0] ---
    # Dorsal center at u=0.14, Palmar center at u=0.36
    # Nail outline arc (U-shape on dorsal thumb_ip -> thumb_tip)
    draw_arc_uv(0.14, 0.855, 0.036, 0.056, math.radians(-5), math.radians(185), lw, steps=18)
    draw_capsule_uv(0.104, 0.855, 0.109, 0.824, lw * 0.85)
    draw_capsule_uv(0.176, 0.855, 0.171, 0.824, lw * 0.85)
    draw_arc_uv(0.14, 0.824, 0.031, 0.009, math.radians(180), math.radians(360), lw * 0.8, steps=10)

    # Thumb IP crease on BOTH dorsal (u=0.14) and palmar (u=0.36)
    for u_mid in (0.14, 0.36):
        draw_arc_uv(u_mid, 0.722, 0.028, 0.005, math.radians(195), math.radians(345), lw, steps=10)
        draw_arc_uv(u_mid, 0.740, 0.022, 0.004, math.radians(195), math.radians(345), lw * 0.85, steps=10)

    # --- Palm & Wrist tile: u in [0.5, 1.0], v in [0.5, 1.0] ---
    # Palmar side centered around u=0.63, Dorsal around u=0.87; wrist y=0 at v=0.68
    # Short subtle wrist crease ticks (palmar center only, NOT full ring!)
    draw_arc_uv(0.63, 0.672, 0.034, 0.005, math.radians(195), math.radians(345), lw * 0.9, steps=10)
    draw_arc_uv(0.63, 0.656, 0.026, 0.004, math.radians(195), math.radians(345), lw * 0.8, steps=10)
    # Thenar palm crease arc (on palmar half)
    draw_arc_uv(0.592, 0.755, 0.045, 0.068, math.radians(-50), math.radians(50), lw * 0.95, steps=14)

    # --- 4 Finger columns: u in [0.25*k, 0.25*(k+1)], v in [0.0, 0.50] ---
    # Inside each column, dorsal/outer side at u_center = 0.25*k + 0.125
    for k in range(4):
        uc = 0.25 * k + 0.125
        # Middle joint (PIP) twin creases around v = 0.235 (away from pole/seam)
        draw_arc_uv(uc, 0.232, 0.026, 0.004, math.radians(195), math.radians(345), lw * 0.70, steps=10)
        draw_arc_uv(uc, 0.246, 0.020, 0.003, math.radians(195), math.radians(345), lw * 0.65, steps=10)
        # Distal joint (DIP) crease around v = 0.355
        draw_arc_uv(uc, 0.355, 0.022, 0.0035, math.radians(195), math.radians(345), lw * 0.65, steps=10)

    img = bpy.data.images.new("Hand_Crease_Ink", width=size, height=size, alpha=False)
    img.pixels.foreach_set(buf.reshape(-1))
    img.pack()
    return img


def assign_uvs_and_vcol_to_hand(hand_obj, bones):
    """
    Assign bone-aligned UVs (matching create_crease_texture atlas) and
    3-tone neutral albedo Color Attribute ('Color') to the joined Hand mesh.
    """
    mesh = hand_obj.data
    # Build vertex -> primary bone group lookup from mesh.vertices before bmesh
    vg_names = {vg.index: vg.name for vg in hand_obj.vertex_groups}
    primary_bones = []
    for mv in mesh.vertices:
        best_n, best_w = "wrist", -1.0
        for g in mv.groups:
            if g.weight > best_w:
                best_w = g.weight
                best_n = vg_names.get(g.group, "wrist")
        primary_bones.append(best_n)

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.verify()  # active color attribute

    def vert_primary_bone(v):
        return primary_bones[v.index]

    Mw = bones["wrist"]["mat"].to_3x3()
    Mw_inv = Mw.inverted()
    M_ip = bones["thumb_ip"]["mat"].to_3x3()
    M_ip_inv = M_ip.inverted()

    cmc_h = bones["thumb_cmc"]["head"]
    mcp_h = bones["thumb_mcp"]["head"]
    ip_h = bones["thumb_ip"]["head"]
    tip_h = bones["thumb_tip"]["head"]
    tip_tail = bones["thumb_tip"]["tail"]

    def project_finger_uv_and_tone(v, fname, col_idx):
        h0 = bones[f"{fname}_01"]["head"]
        h1 = bones[f"{fname}_02"]["head"]
        h2 = bones[f"{fname}_03"]["head"]
        h3 = bones[f"{fname}_03"]["tail"]
        segs = [(h0, h1, bones[f"{fname}_01"]["mat"].to_3x3()),
                (h1, h2, bones[f"{fname}_02"]["mat"].to_3x3()),
                (h2, h3, bones[f"{fname}_03"]["mat"].to_3x3())]
        lens = [(a - b).length for a, b, _ in segs]
        tot_l = sum(lens)
        best_d, best_s, best_loc = 1e9, 0.0, Vector((0, 0, 0))
        acc_l = 0.0
        for (a, b, m3), sl in zip(segs, lens):
            ab = b - a
            t = max(0.0, min(1.0, (v.co - a).dot(ab) / (sl * sl + 1e-12)))
            p = a + ab * t
            d = (v.co - p).length
            if d < best_d:
                best_d = d
                best_s = (acc_l + t * sl) / tot_l
                best_loc = m3.inverted() @ (v.co - p)
            acc_l += sl
        # best_loc: X = dorsal(+), Z = radial(+)
        # Put seam at palmar (-X): angle=0 at dorsal (+X) -> center of column
        ang = math.atan2(best_loc.z, best_loc.x)  # [-pi, pi], 0 = dorsal
        u = 0.25 * col_idx + 0.125 + (ang / (2.0 * math.pi)) * 0.20
        v_coord = 0.04 + best_s * 0.42

        # 3-tone shading bias based on normal vs dorsal/outer direction
        n_loc = M1_dorsal_dot(v.normal, Mw)
        if best_loc.x > 0.002 and n_loc > 0.25:
            tone = 1.00
        elif best_loc.x < -0.002 or n_loc < -0.35:
            tone = 0.70
        else:
            tone = 0.87
        return u, v_coord, tone

    def M1_dorsal_dot(n, m3):
        return n.dot((m3 @ Vector((0.8, 0.4, 0.2))).normalized())

    def project_thumb_uv_and_tone(v):
        segs = [(cmc_h, mcp_h), (mcp_h, ip_h), (ip_h, tip_tail)]
        lens = [(a - b).length for a, b in segs]
        tot_l = sum(lens)
        best_d, best_s, best_loc = 1e9, 0.0, Vector((0, 0, 0))
        acc_l = 0.0
        for a, b in segs:
            sl = (b - a).length
            ab = b - a
            t = max(0.0, min(1.0, (v.co - a).dot(ab) / (sl * sl + 1e-12)))
            p = a + ab * t
            d = (v.co - p).length
            if d < best_d:
                best_d = d
                best_s = (acc_l + t * sl) / tot_l
                best_loc = M_ip_inv @ (v.co - p)
            acc_l += sl
        # In thumb bone space: +Z is dorsal (nail), -Z is palmar, +X/-X are sides
        # Map dorsal (+Z) to u=0.14, palmar (-Z) to u=0.36 seamlessly along continuous half
        # Actually split cleanly via angle from +X (radial-ish) so dorsal is +0.14 and palmar is +0.36
        # ang=0 at +Z (dorsal): sin(ang) = loc.x, cos(ang) = loc.z
        if best_loc.z >= 0.0:
            # dorsal half -> u around 0.14
            ang_d = math.atan2(best_loc.x, max(1e-5, best_loc.z))  # [-pi/2, pi/2]
            u = 0.14 + (ang_d / math.pi) * 0.16
        else:
            # palmar half -> u around 0.36
            ang_p = math.atan2(best_loc.x, max(1e-5, -best_loc.z))
            u = 0.36 + (ang_p / math.pi) * 0.16
        # Map best_s so thumb_ip is at v=0.73 and tip_h is at v=0.90
        # cmc..mcp = 0..0.39, mcp..ip = 0.39..0.69, ip..tip_tail = 0.69..1.00
        v_coord = 0.50 + best_s * 0.44

        # 3-tone: nail & dorsal thumb = 1.0, palmar pad/web = 0.70, rest = 0.87
        n_up = v.normal.dot(Vector((0.2, -0.2, 1.0)).normalized())
        if best_loc.z > 0.004 and best_s > 0.65:
            tone = 1.00
        elif n_up > 0.30:
            tone = 1.00
        elif best_loc.z < -0.004 and best_s < 0.55:
            tone = 0.70
        elif n_up < -0.35:
            tone = 0.70
        else:
            tone = 0.87
        return u, v_coord, tone

    def project_palm_uv_and_tone(v):
        pw = Mw_inv @ v.co  # X = dorsal(+), Y = distal(+), Z = radial(+)
        v_coord = max(0.52, min(0.98, 0.68 + pw.y * 1.9))
        if pw.x <= 0.0:
            # palmar -> u around 0.63
            u = 0.63 + max(-0.10, min(0.10, pw.z * 2.1))
        else:
            # dorsal -> u around 0.87
            u = 0.87 + max(-0.10, min(0.10, pw.z * 2.1))

        n_w = Mw_inv @ v.normal
        # Inner palm cup & under-wrist -> shadow (0.70), dorsal knuckles -> light (1.00)
        if pw.x < -0.004 and 0.025 < pw.y < 0.088 and abs(pw.z) < 0.026:
            tone = 0.70
        elif n_w.x > 0.45 and pw.y > 0.03:
            tone = 1.00
        elif n_w.x < -0.45:
            tone = 0.70
        else:
            tone = 0.87
        return u, v_coord, tone

    # Compute per-vertex UV and tone, then write per-loop (preventing seam wrap distortion)
    v_data = {}
    for v in bm.verts:
        pb = vert_primary_bone(v)
        fname = pb.split("_")[0]
        if fname in FINGER_ORDER and pb != "wrist":
            u, vc, tone = project_finger_uv_and_tone(v, fname, FINGER_ORDER.index(fname))
            region = fname
        elif pb in ("thumb_mcp", "thumb_ip", "thumb_tip") or (
            pb == "thumb_cmc" and (v.co - cmc_h).length > 0.018
        ):
            u, vc, tone = project_thumb_uv_and_tone(v)
            region = "thumb"
        else:
            u, vc, tone = project_palm_uv_and_tone(v)
            region = "palm"
        v_data[v.index] = (u, vc, tone, region)

    for face in bm.faces:
        # Check if any loop straddles dorsal/palmar UV seam; if so, park on clean white margin
        us = [v_data[l.vert.index][0] for l in face.loops]
        regs = {v_data[l.vert.index][3] for l in face.loops}
        max_du = max(us) - min(us)
        is_finger_face = any(r in FINGER_ORDER for r in regs)
        seam_thresh = 0.075 if is_finger_face else 0.14
        for loop in face.loops:
            u, vc, tone, _ = v_data[loop.vert.index]
            if max_du > seam_thresh:
                loop[uv_layer].uv = (0.01, 0.99)
            else:
                loop[uv_layer].uv = (u, vc)
            # Linear vertex color so sRGB conversion yields clean 1.0 / 0.87 / 0.70
            loop[col_layer] = (tone, tone, tone, 1.0)

    bm.to_mesh(mesh)
    bm.free()

    # Rename active color attribute to 'Color'
    if mesh.color_attributes:
        mesh.color_attributes[0].name = "Color"


def build_pbr_hand_material(crease_img):
    """Single PBR material: neutral albedo modulated by VertexColor('Color') x CreaseTex."""
    mat = bpy.data.materials.new("Mat_Hand_Neutral")
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.88
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = crease_img
    tex.extension = 'CLIP'

    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Color"

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs["Factor"].default_value = 1.0

    nt.links.new(tex.outputs["Color"], mix.inputs[6])
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ---------------------------------------------------------------------------
# 6. Cosmetic Attachment Sockets (Empties parented to §12.4 bones)
# ---------------------------------------------------------------------------
SOCKET_NAMES = ["socket_tip", "socket_nail", "socket_ring", "socket_wrap"]


def add_sockets(arm_obj, bones):
    """
    Create the 4 required empty sockets parented directly to §12.4 bones.
    In Blender BONE parenting (no matrix_parent_inverse), empty.location is relative
    to the bone TAIL, so offset_from_head - (0, bone.length, 0) places it accurately.
    """
    specs = [
        ("socket_tip",  "thumb_tip", Vector((0.0, 0.0, 0.0)),           Euler((0.0, 0.0, 0.0))),
        ("socket_nail", "thumb_ip",  Vector((0.0, 0.017, 0.0105)),       Euler((0.0, 0.0, 0.0))),
        ("socket_ring", "ring_01",   Vector((0.0, 0.022, 0.0)),          Euler((0.0, 0.0, 0.0))),
        ("socket_wrap", "wrist",     Vector((0.0, -0.010, 0.0)),         Euler((0.0, 0.0, 0.0))),
    ]
    sockets = {}
    for sname, bname, off_from_head, rot_e in specs:
        emp = bpy.data.objects.new(sname, None)
        emp.empty_display_type = 'PLAIN_AXES'
        emp.empty_display_size = 0.012
        bpy.context.collection.objects.link(emp)
        emp.parent = arm_obj
        emp.parent_type = 'BONE'
        emp.parent_bone = bname
        blen = bones[bname]["length"]
        emp.location = off_from_head - Vector((0.0, blen, 0.0))
        emp.rotation_mode = 'XYZ'
        emp.rotation_euler = rot_e
        sockets[sname] = emp
    return sockets


# ---------------------------------------------------------------------------
# 7. Required Animation Clips (NLA Tracks, Zero Thumb Animation)
# ---------------------------------------------------------------------------
CLIP_NAMES = ["grip_idle", "grip_tense", "celebrate", "defeat"]
NON_THUMB_BONES = [b for b in BONE_NAMES if not b.startswith("thumb_")]


def _reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0.0, 0.0, 0.0)


def _key_non_thumb(arm_obj, frame):
    for bname in NON_THUMB_BONES:
        arm_obj.pose.bones[bname].keyframe_insert(data_path="rotation_euler", frame=frame)


def build_clips(arm_obj):
    """Build grip_idle (2s loop), grip_tense, celebrate, defeat on NLA tracks. No thumb keys."""
    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()

    bpy.context.scene.render.fps = 30

    def new_clip(name):
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm_obj.animation_data.action = act
        _reset_pose(arm_obj)
        return act

    def finish_clip(name, act, frame_end):
        # Smooth cubic interpolation for organic feel
        for fc in act.layers[0].strips[0].channelbags[0].fcurves if hasattr(act, "layers") else act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.frame_end = frame_end
        arm_obj.animation_data.action = None

    pb = arm_obj.pose.bones

    # 1. grip_idle: 2 s loop (60 frames @ 30fps -> frames 1..61, subtle breathing)
    act = new_clip("grip_idle")
    for f, phase in [(1, 0.0), (16, 0.5), (31, 1.0), (46, -0.5), (61, 0.0)]:
        _reset_pose(arm_obj)
        pb["wrist"].rotation_euler = Euler((
            math.radians(1.2 * math.sin(phase * math.pi)),
            math.radians(0.9 * phase),
            math.radians(1.4 * phase),
        ), 'XYZ')
        for idx_f, fname in enumerate(FINGER_ORDER):
            w = math.sin((phase + idx_f * 0.12) * math.pi)
            pb[f"{fname}_01"].rotation_euler = Euler((0.0, 0.0, math.radians(1.5 * w)), 'XYZ')
            pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(2.2 * w)), 'XYZ')
            pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(1.8 * w)), 'XYZ')
        _key_non_thumb(arm_obj, f)
    finish_clip("grip_idle", act, 61)

    # 2. grip_tense: 1 s loop (frames 1..31, tight grip clench + isometric micro-pulse)
    act = new_clip("grip_tense")
    for f, squeeze in [(1, 0.85), (16, 1.05), (31, 0.85)]:
        _reset_pose(arm_obj)
        pb["wrist"].rotation_euler = Euler((
            math.radians(-2.0 * squeeze),
            math.radians(3.5 * squeeze),
            math.radians(4.0 * squeeze),
        ), 'XYZ')
        for fname in FINGER_ORDER:
            pb[f"{fname}_01"].rotation_euler = Euler((0.0, 0.0, math.radians(5.0 * squeeze)), 'XYZ')
            pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(11.0 * squeeze)), 'XYZ')
            pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(9.0 * squeeze)), 'XYZ')
        _key_non_thumb(arm_obj, f)
    finish_clip("grip_tense", act, 31)

    # 3. celebrate: 1.5 s (frames 1..46, double victory fist pump)
    act = new_clip("celebrate")
    keys_cel = [
        (1,  0.0,  0.0,  0.0),
        (10, -14.0, -5.0, 1.0),
        (18,  -3.0,  2.0, 0.6),
        (28, -16.0, -6.0, 1.0),
        (37,  -4.0,  0.0, 0.5),
        (46,  0.0,  0.0,  0.0),
    ]
    for f, w_flex, w_dev, clench in keys_cel:
        _reset_pose(arm_obj)
        pb["wrist"].rotation_euler = Euler((
            math.radians(w_dev),
            math.radians(-6.0 * clench),
            math.radians(w_flex),
        ), 'XYZ')
        for fname in FINGER_ORDER:
            pb[f"{fname}_01"].rotation_euler = Euler((0.0, 0.0, math.radians(14.0 * clench)), 'XYZ')
            pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(16.0 * clench)), 'XYZ')
            pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(12.0 * clench)), 'XYZ')
        _key_non_thumb(arm_obj, f)
    finish_clip("celebrate", act, 46)

    # 4. defeat: 1.5 s (frames 1..46, slumped wrist droop & loosened fingers)
    act = new_clip("defeat")
    keys_def = [
        (1,  0.0),
        (18, 0.85),
        (32, 1.00),
        (46, 0.90),
    ]
    for f, slump in keys_def:
        _reset_pose(arm_obj)
        pb["wrist"].rotation_euler = Euler((
            math.radians(9.0 * slump),
            math.radians(-10.0 * slump),
            math.radians(16.0 * slump),
        ), 'XYZ')
        for fname in FINGER_ORDER:
            pb[f"{fname}_01"].rotation_euler = Euler((0.0, 0.0, math.radians(-12.0 * slump)), 'XYZ')
            pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(-16.0 * slump)), 'XYZ')
            pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(-12.0 * slump)), 'XYZ')
        _key_non_thumb(arm_obj, f)
    finish_clip("defeat", act, 46)

    _reset_pose(arm_obj)
    arm_obj.animation_data.use_nla = True
    bpy.context.view_layer.update()


# ---------------------------------------------------------------------------
# 8. LOD1 Builder & GLB Export + Validation
# ---------------------------------------------------------------------------
def count_tris(mesh_obj):
    return sum(max(1, len(p.vertices) - 2) for p in mesh_obj.data.polygons)


def make_lod1_copy(hand_obj, target_tris=5400):
    """Duplicate hand mesh and decimate cleanly under 6k tris while keeping UVs/VCol/weights."""
    lod_mesh = hand_obj.data.copy()
    lod_mesh.name = "Hand_LOD1"
    lod_obj = bpy.data.objects.new("Hand_LOD1", lod_mesh)
    bpy.context.collection.objects.link(lod_obj)
    lod_obj.parent = hand_obj.parent
    for vg in hand_obj.vertex_groups:
        nvg = lod_obj.vertex_groups.new(name=vg.name)
    for v in hand_obj.data.vertices:
        for g in v.groups:
            vg_name = hand_obj.vertex_groups[g.group].name
            lod_obj.vertex_groups[vg_name].add([v.index], g.weight, 'REPLACE')

    cur = count_tris(lod_obj)
    if cur > target_tris:
        bpy.ops.object.select_all(action='DESELECT')
        lod_obj.select_set(True)
        bpy.context.view_layer.objects.active = lod_obj
        dmod = lod_obj.modifiers.new(name="DecimateLOD1", type='DECIMATE')
        dmod.decimate_type = 'COLLAPSE'
        dmod.ratio = target_tris / float(cur)
        dmod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dmod.name)

    mod_arm = lod_obj.modifiers.new(name="Armature", type='ARMATURE')
    mod_arm.object = hand_obj.parent

    return lod_obj


def export_glb_selected(arm_obj, mesh_obj, sockets, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    for s in sockets.values():
        s.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_force_sampling=False,
        export_optimize_animation_size=True,
        export_anim_slide_to_zero=True,
        export_anim_single_armature=True,
        export_skins=True,
        export_all_influences=False,
        export_attributes=True,
    )


def inspect_glb_json(glb_path):
    with open(glb_path, "rb") as f:
        magic, version, total_len = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67 and version == 2, "Invalid GLB header"
        clen, ctype = struct.unpack("<II", f.read(8))
        assert ctype == 0x4E4F534A, "First chunk must be JSON"
        j = json.loads(f.read(clen))
    return j, total_len


def validate_glb(glb_path, max_tris):
    """Re-import GLB into a fresh scene + inspect raw glTF JSON and assert all §12.4 contracts."""
    file_bytes = os.path.getsize(glb_path)
    assert file_bytes < 5 * 1024 * 1024, f"{glb_path} exceeds 5 MB: {file_bytes}"

    j, _ = inspect_glb_json(glb_path)
    gltf_anims = sorted([a["name"] for a in j.get("animations", [])])
    gltf_mats = [m.get("name") for m in j.get("materials", [])]
    gltf_nodes = {n["name"]: n for n in j.get("nodes", []) if "name" in n}
    gltf_attrs = j["meshes"][0]["primitives"][0]["attributes"]

    assert len(j["meshes"]) == 1, f"Expected 1 mesh, got {len(j['meshes'])}"
    assert len(gltf_mats) == 1, f"Expected 1 material, got {len(gltf_mats)}"
    assert "COLOR_0" in gltf_attrs, f"Missing COLOR_0 vertex color in GLB attributes: {gltf_attrs}"
    assert set(gltf_anims) == set(CLIP_NAMES), f"GLTF clip mismatch: {gltf_anims}"
    for s in SOCKET_NAMES:
        assert s in gltf_nodes, f"Missing socket in GLTF nodes: {s}"
    for b in BONE_NAMES:
        assert b in gltf_nodes, f"Missing bone in GLTF nodes: {b}"

    # Verify zero thumb animation channels in GLTF JSON for grip clips (and all clips)
    node_names = [n.get("name", "") for n in j.get("nodes", [])]
    thumb_set = {"thumb_cmc", "thumb_mcp", "thumb_ip", "thumb_tip"}
    for anim in j.get("animations", []):
        for ch in anim.get("channels", []):
            tgt_node = ch.get("target", {}).get("node")
            if tgt_node is not None:
                tname = node_names[tgt_node]
                assert tname not in thumb_set, f"Thumb node {tname} animated in GLTF clip {anim['name']}"

    # Blender round-trip re-import check
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    arms = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    assert len(arms) == 1, f"Expected 1 armature on re-import, got {len(arms)}"
    arm = arms[0]
    # Note: Blender's glTF importer creates an unparented 'Icosphere' helper for bone display
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm]
    empties = {o.name: o for o in bpy.data.objects if o.type == 'EMPTY'}
    actions = sorted([a.name for a in bpy.data.actions])

    assert len(meshes) == 1, f"Expected 1 skinned mesh on re-import, got {[m.name for m in meshes]}"
    mesh = meshes[0]

    imp_bones = list(arm.data.bones.keys())
    assert set(imp_bones) == set(BONE_NAMES), f"Bone mismatch: {imp_bones}"
    assert len(imp_bones) == 17, f"Expected 17 bones, got {len(imp_bones)}"

    tris = count_tris(mesh)
    assert tris <= max_tris, f"Tri count {tris} exceeds budget {max_tris}"
    assert len(mesh.data.materials) == 1, f"Expected 1 material, got {len(mesh.data.materials)}"
    assert len(mesh.data.color_attributes) >= 1, "Missing Color Attribute after re-import"

    for s in SOCKET_NAMES:
        assert s in empties, f"Missing socket after re-import: {s}"
        assert empties[s].parent_type == 'BONE', f"Socket {s} not BONE-parented"

    assert set(actions) == set(CLIP_NAMES), f"Actions mismatch after re-import: {actions}"

    # Verify rest-pose finger angles read back from imported armature match G1
    print(f"REST_POSE_FINGER_CHECK ({os.path.basename(glb_path)}):")
    print("  finger   | model (spread, flex, pip, dip) | G1_p2 (spread, flex, pip, dip) | G1_p1 (flex, pip, dip)")
    max_dev_p2 = 0.0
    for fn in FINGER_ORDER:
        b1 = arm.data.bones[f"{fn}_01"]
        b2 = arm.data.bones[f"{fn}_02"]
        b3 = arm.data.bones[f"{fn}_03"]
        e1 = (b1.parent.matrix_local.to_3x3().inverted() @ b1.matrix_local.to_3x3()).to_euler('XYZ')
        e2 = (b2.parent.matrix_local.to_3x3().inverted() @ b2.matrix_local.to_3x3()).to_euler('XYZ')
        e3 = (b3.parent.matrix_local.to_3x3().inverted() @ b3.matrix_local.to_3x3()).to_euler('XYZ')
        m_spread = math.degrees(e1.x)
        m_mcp = math.degrees(e1.z)
        m_pip = math.degrees(e2.z)
        m_dip = math.degrees(e3.z)
        g2 = G1_FINGERS_P2[fn]
        g1 = G1_FINGERS_P1[fn]
        max_dev_p2 = max(max_dev_p2, abs(m_mcp - g2["mcp_flex"]), abs(m_pip - g2["pip"]), abs(m_dip - g2["dip"]))
        print(
            f"  {fn:8s} | ({m_spread:5.2f}, {m_mcp:5.2f}, {m_pip:5.2f}, {m_dip:5.2f}) | "
            f"({g2['mcp_spread']:5.1f}, {g2['mcp_flex']:5.1f}, {g2['pip']:5.1f}, {g2['dip']:5.1f}) | "
            f"({g1['mcp_flex']:5.1f}, {g1['pip']:5.1f}, {g1['dip']:5.1f})"
        )
    assert max_dev_p2 < 0.25, f"Rest pose flexion deviates from G1_p2 by {max_dev_p2:.2f} deg"

    # Verify skinning deformation at tense/celebrate (+14/+16/+12 deg) and defeat (-12/-16/-12 deg)
    if arm.animation_data:
        arm.animation_data.use_nla = False
    deps = bpy.context.evaluated_depsgraph_get()
    for label, d_mcp, d_pip, d_dip in [("clench_max", 14.0, 16.0, 12.0), ("loosen_max", -12.0, -16.0, -12.0)]:
        for fn in FINGER_ORDER:
            for j, ang_d in [("01", d_mcp), ("02", d_pip), ("03", d_dip)]:
                pb = arm.pose.bones[f"{fn}_{j}"]
                pb.rotation_mode = 'XYZ'
                pb.rotation_euler = (0.0, 0.0, math.radians(ang_d))
        bpy.context.view_layer.update()
        ev_obj = mesh.evaluated_get(deps)
        ev_mesh = ev_obj.to_mesh()
        degen = sum(1 for p in ev_mesh.polygons if p.area < 1e-9)
        ev_obj.to_mesh_clear()
        assert degen == 0, f"Degenerate tris at {label}: {degen}"
        print(f"SKIN_DEFORM_OK ({os.path.basename(glb_path)} {label}): degenerate_tris={degen}")
    for pb in arm.pose.bones:
        pb.rotation_euler = (0.0, 0.0, 0.0)

    report = {
        "file": os.path.basename(glb_path),
        "bytes": file_bytes,
        "tris": tris,
        "max_tris": max_tris,
        "bones": len(imp_bones),
        "materials": gltf_mats,
        "attributes": list(gltf_attrs.keys()),
        "sockets": {s: empties[s].parent_bone for s in SOCKET_NAMES},
        "clips": gltf_anims,
    }
    print("VALIDATE_OK:", json.dumps(report))
    return report


# ---------------------------------------------------------------------------
# 9. Toon + Ink Outline Preview Material & Renders (ART_DIRECTION Tone A)
# ---------------------------------------------------------------------------
def apply_toon_ink_preview(mesh_obj, crease_img):
    """
    Swap preview material on mesh_obj to a 3-step toon shader (ART_DIRECTION Tone A)
    multiplied by the ink crease texture + inverted-hull Solidify outline (#4a2618).
    """
    mat_toon = bpy.data.materials.new("Preview_Toon_ToneA")
    mat_toon.use_nodes = True
    mat_toon.use_backface_culling = True
    nt = mat_toon.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")

    # Modulate light intensity subtly with vertex color tone (so inner palm stays shaded)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Color"

    sep = nt.nodes.new("ShaderNodeSeparateColor")
    math_mul = nt.nodes.new("ShaderNodeMath")
    math_mul.operation = 'MULTIPLY'

    # 3-step hard toon ramp: Shadow -> Base -> Light
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0.0
    cr.elements[0].color = (*hex_to_linear_rgb(HEX_TONE_A_SHADOW), 1.0)
    e1 = cr.elements.new(0.24)
    e1.color = (*hex_to_linear_rgb(HEX_TONE_A_BASE), 1.0)
    e2 = cr.elements.new(0.62)
    e2.color = (*hex_to_linear_rgb(HEX_TONE_A_LIGHT), 1.0)

    # Multiply toon colour by crisp ink crease texture
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = crease_img
    tex.extension = 'CLIP'

    mix_ink = nt.nodes.new("ShaderNodeMix")
    mix_ink.data_type = 'RGBA'
    mix_ink.blend_type = 'MULTIPLY'
    mix_ink.inputs["Factor"].default_value = 1.0

    # Pure emissive-like output for clean flat cel tones without extra specular wash
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0

    # Clean shadow-free diffuse light -> smooth 3-step hard toon ramp (no triangle speckles!)
    nt.links.new(diff.outputs["BSDF"], s2r.inputs["Shader"])
    nt.links.new(s2r.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Red"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix_ink.inputs[6])
    nt.links.new(tex.outputs["Color"], mix_ink.inputs[7])
    nt.links.new(mix_ink.outputs[2], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    # Inverted hull ink material (#4a2618)
    mat_ink = bpy.data.materials.new("Preview_Ink_Hull")
    mat_ink.use_nodes = True
    mat_ink.use_backface_culling = True
    nt_i = mat_ink.node_tree
    nt_i.nodes.clear()
    out_i = nt_i.nodes.new("ShaderNodeOutputMaterial")
    emit_i = nt_i.nodes.new("ShaderNodeEmission")
    emit_i.inputs["Color"].default_value = (*hex_to_linear_rgb(HEX_INK), 1.0)
    emit_i.inputs["Strength"].default_value = 1.0
    nt_i.links.new(emit_i.outputs["Emission"], out_i.inputs["Surface"])

    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat_toon)
    mesh_obj.data.materials.append(mat_ink)

    sol = mesh_obj.modifiers.new(name="InkOutline", type='SOLIDIFY')
    sol.thickness = 0.0024
    sol.offset = 1.0
    sol.use_flip_normals = True
    sol.use_rim = False
    sol.material_offset = 1


def setup_preview_scene(bg_color=(0.94, 0.92, 0.89)):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    if hasattr(scene, "eevee"):
        scene.eevee.taa_render_samples = 16
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = False
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.dither_intensity = 0.0
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*bg_color, 1.0)
    bg.inputs["Strength"].default_value = 0.50

    # Clean directional sun lights (use_shadow=False avoids EEVEE low-poly shadow terminator speckles)
    def add_sun(name, rot_deg, energy, shadow=False):
        ld = bpy.data.lights.new(name, type='SUN')
        ld.energy = energy
        ld.angle = math.radians(6.0)
        ld.use_shadow = shadow
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
        return lo

    add_sun("KeySpot", (32, -25, 45), 2.5, shadow=False)
    add_sun("FillLight", (-45, 30, -140), 0.40, shadow=False)

    cam_d = bpy.data.cameras.new("PreviewCam")
    cam_o = bpy.data.objects.new("PreviewCam", cam_d)
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o
    return cam_o


def aim_camera(cam_obj, loc, target, lens_mm=55.0):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler('XYZ')
    cam_obj.data.lens = lens_mm
    cam_obj.data.clip_start = 0.01
    cam_obj.data.clip_end = 10.0


def render_hand_sheet(glb_path, crease_img, out_png_path):
    """
    Re-import hand_v1.glb, apply toon + inverted-hull ink shader, render 2x2 sheet
    (side, top, front, 3/4) into 1024x1024 PNG (<= 300 KB).
    """
    import numpy as np

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    arm_obj = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    mesh_obj = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm_obj][0]

    # Put hand upright in natural side-profile presentation (matching blockout P1 world angle)
    arm_obj.rotation_mode = 'XYZ'
    arm_obj.rotation_euler = P1_WORLD_ROT
    arm_obj.location = Vector((0.0, 0.0, -0.05))
    if arm_obj.animation_data:
        arm_obj.animation_data.use_nla = False
    for pb in arm_obj.pose.bones:
        pb.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    # Re-bind packed crease texture after glTF re-import (or use embedded image from GLB)
    img_in_scene = None
    for im in bpy.data.images:
        if im.size[0] >= 256:
            img_in_scene = im
            break
    if img_in_scene is None:
        img_in_scene = create_crease_texture(512)
    apply_toon_ink_preview(mesh_obj, img_in_scene)

    cam_obj = setup_preview_scene(bg_color=(0.93, 0.91, 0.88))
    scene = bpy.context.scene
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 100

    # Target center of the posed hand (between wrist and thumb_ip)
    tgt = arm_obj.matrix_world @ Vector((0.0, 0.055, 0.015))
    views = [
        ("side",  tgt + Vector((0.36, 0.0, 0.0)),    tgt, 55.0),
        ("top",   tgt + Vector((0.0, -0.01, 0.36)),  tgt, 55.0),
        ("front", tgt + Vector((0.0, -0.36, 0.0)),   tgt, 55.0),
        ("3q",    tgt + Vector((0.26, -0.25, 0.12)), tgt, 55.0),
    ]

    panels = []
    tmp_files = []
    for vname, loc, target, lens in views:
        aim_camera(cam_obj, loc, target, lens_mm=lens)
        tp = os.path.join(PREVIEWS_DIR, f"_tmp_{vname}.png")
        scene.render.filepath = tp
        bpy.ops.render.render(write_still=True)
        tmp_files.append(tp)

        im = bpy.data.images.load(tp)
        w, h = im.size
        px = np.array(im.pixels[:], dtype=np.float32).reshape((h, w, 4))
        panels.append(px)
        bpy.data.images.remove(im)

    # Compose 2x2 grid: top row = [side, top], bottom row = [front, 3/4]
    # Remember Blender image pixels are bottom-up!
    bot_row = np.concatenate([panels[2], panels[3]], axis=1)
    top_row = np.concatenate([panels[0], panels[1]], axis=1)
    grid = np.concatenate([bot_row, top_row], axis=0)

    out_im = bpy.data.images.new("HandSheet", 1024, 1024, alpha=False)
    out_im.pixels.foreach_set(grid.reshape(-1))
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 100
    out_im.save_render(out_png_path, scene=scene)
    bpy.data.images.remove(out_im)

    for tp in tmp_files:
        if os.path.exists(tp):
            os.remove(tp)

    print("RENDERED_SHEET:", out_png_path, "bytes:", os.path.getsize(out_png_path))


def render_two_hand_grip_side(glb_path, out_png_path):
    """
    Place two instances of hand_v1.glb at the exact blockout neutral P1/P2 transforms
    and render the side profile (the hero gameplay camera angle) as previews/hand_v1_grip_side.png.
    """
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Import twice to get two independent hand instances
    bpy.ops.import_scene.gltf(filepath=glb_path)
    p1_arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    p1_mesh = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == p1_arm][0]
    p1_arm.name = "Armature_P1"
    p1_mesh.name = "Hand_P1"

    bpy.ops.import_scene.gltf(filepath=glb_path)
    p2_arm = [o for o in bpy.data.objects if o.type == 'ARMATURE' and o != p1_arm][0]
    p2_mesh = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == p2_arm][0]
    p2_arm.name = "Armature_P2"
    p2_mesh.name = "Hand_P2"

    for arm in (p1_arm, p2_arm):
        if arm.animation_data:
            arm.animation_data.use_nla = False
        for pb in arm.pose.bones:
            pb.rotation_euler = (0.0, 0.0, 0.0)

    p1_arm.rotation_mode = 'XYZ'
    p2_arm.rotation_mode = 'XYZ'
    p1_arm.location = P1_WORLD_LOC
    p1_arm.rotation_euler = P1_WORLD_ROT
    p2_arm.location = P2_WORLD_LOC
    p2_arm.rotation_euler = P2_WORLD_ROT
    bpy.context.view_layer.update()

    img_in_scene = [im for im in bpy.data.images if im.size[0] >= 256][0]
    apply_toon_ink_preview(p1_mesh, img_in_scene)
    apply_toon_ink_preview(p2_mesh, img_in_scene)

    # Give P2 slightly warmer/tanned Tone B preview so both interlocked hands read clearly
    mat_p2 = p2_mesh.data.materials[0].copy()
    p2_mesh.data.materials[0] = mat_p2
    for n in mat_p2.node_tree.nodes:
        if n.type == 'VALTORGB':
            n.color_ramp.elements[0].color = (*hex_to_linear_rgb(0xa3603a), 1.0)
            n.color_ramp.elements[1].color = (*hex_to_linear_rgb(0xc98a5e), 1.0)
            n.color_ramp.elements[2].color = (*hex_to_linear_rgb(0xe4ad84), 1.0)

    cam_obj = setup_preview_scene(bg_color=(0.14, 0.12, 0.18))
    scene = bpy.context.scene
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 100

    aim_camera(cam_obj, (0.48, 0.0, 0.275), (0.0, 0.0, 0.275), lens_mm=55.0)
    scene.render.filepath = out_png_path
    bpy.ops.render.render(write_still=True)
    print("RENDERED_GRIP_SIDE:", out_png_path, "bytes:", os.path.getsize(out_png_path))


# ---------------------------------------------------------------------------
# 10. Main
# ---------------------------------------------------------------------------
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    # 1. Armature in neutral grip rest pose
    arm_obj, bones = build_neutral_armature()

    # 2. Procedural organic shells (palm+thumb continuous; 4 fingers separate shells)
    palm_thumb = build_palm_thumb_shell(bones, target_tris=4900)
    finger_objs = {}
    finger_budgets = {"index": 1200, "middle": 1200, "ring": 1150, "pinky": 1050}
    for fname in FINGER_ORDER:
        finger_objs[fname] = build_finger_shell(fname, bones, target_tris=finger_budgets[fname])

    # 3. Bone-heat automatic weights per shell (zero cross-finger bleed)
    palm_bones = ["wrist", "thumb_cmc", "thumb_mcp", "thumb_ip", "thumb_tip"]
    weight_shell_to_armature(palm_thumb, arm_obj, palm_bones)
    for fname in FINGER_ORDER:
        f_bones = [f"{fname}_01", f"{fname}_02", f"{fname}_03"]
        weight_shell_to_armature(finger_objs[fname], arm_obj, f_bones)

    # 4. Join all 5 shells into ONE single smooth organic Hand mesh
    bpy.ops.object.select_all(action='DESELECT')
    palm_thumb.select_set(True)
    for fo in finger_objs.values():
        fo.select_set(True)
    bpy.context.view_layer.objects.active = palm_thumb
    bpy.ops.object.join()

    hand_obj = bpy.context.active_object
    hand_obj.name = "Hand"
    hand_obj.data.name = "Hand"

    # Normalize & limit to 4 bone influences per vertex for clean glTF skinning
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 5. Assign bone-aligned UVs, 3-tone neutral vertex colors, & single PBR material
    crease_img = create_crease_texture(512)
    assign_uvs_and_vcol_to_hand(hand_obj, bones)
    mat_hand = build_pbr_hand_material(crease_img)
    hand_obj.data.materials.clear()
    hand_obj.data.materials.append(mat_hand)

    # 6. Cosmetic sockets (empties parented to §12.4 bones)
    sockets = add_sockets(arm_obj, bones)

    # 7. Required clips (grip_idle, grip_tense, celebrate, defeat; zero thumb keys)
    build_clips(arm_obj)

    # 8. Export hand_v1.glb
    glb_v1 = os.path.join(MODELS_DIR, "hand_v1.glb")
    export_glb_selected(arm_obj, hand_obj, sockets, glb_v1)

    # 9. Build LOD1 (<= 6k tris) and export hand_v1_lod1.glb
    lod1_obj = make_lod1_copy(hand_obj, target_tris=5200)
    glb_lod1 = os.path.join(MODELS_DIR, "hand_v1_lod1.glb")
    export_glb_selected(arm_obj, lod1_obj, sockets, glb_lod1)

    print("PRE_VALIDATE_TRIS:", count_tris(hand_obj), "LOD1:", count_tris(lod1_obj))

    # 10. Validate both GLBs via raw GLTF JSON + Blender re-import
    rep_v1 = validate_glb(glb_v1, 12000)
    rep_lod1 = validate_glb(glb_lod1, 6000)

    # 11. Render preview sheets using Tone A toon shader + inverted hull ink outline
    sheet_path = os.path.join(PREVIEWS_DIR, "hand_v1.png")
    grip_path = os.path.join(PREVIEWS_DIR, "hand_v1_grip_side.png")
    render_hand_sheet(glb_v1, crease_img, sheet_path)
    render_two_hand_grip_side(glb_v1, grip_path)

    print("VALIDATION_SUMMARY:", json.dumps({"hand_v1": rep_v1, "hand_v1_lod1": rep_lod1}, indent=2))


if __name__ == "__main__":
    main()
