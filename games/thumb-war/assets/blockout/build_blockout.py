"""
Build script for Thumb War grip blockout (Work Order Part 2 §4a).
Run headless with Blender 5.2+:
    blender.exe -b --python build_blockout.py

Creates two right-hand armatures (P1 and P2) in the real thumb-war grip,
poses every joint of all 5 fingers + wrist from G1-grip-geometry.md (and B1
clinical values where G1 is not observable), builds the 8-pose action library,
exports grip-blockout.glb + grip-blockout.blend, and renders neutral/pin views
plus camera-matched renders for side-by-side comparison against G1 stills.
"""

import math
import os
import json
import numpy as np
import bpy
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

OUT_DIR = r"D:/labs/tw-assets/games/thumb-war/assets/blockout"
RENDER_DIR = os.path.join(OUT_DIR, "renders")
STILLS_DIR = r"D:/labs/tw-research/games/thumb-war/docs/research/stills"
os.makedirs(RENDER_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Anatomical Proportions (Adult Male, Metres)
# ---------------------------------------------------------------------------
TW = 0.022  # Thumb width across distal phalanx / IP joint (2.2 cm)
TL = 0.065  # Free exposed thumb length from radial web exit to tip (6.5 cm, ~2.95 TW)

# Thumb bone lengths (total CMC->tip = 0.107 m = 4.86 TW, within G1 4.5-5.2 TW)
THUMB_L_CMC = 0.045   # 1st metacarpal
THUMB_L_MCP = 0.034   # proximal phalanx
THUMB_L_IP = 0.028    # distal phalanx (to anatomical tip)
THUMB_L_TIP = 0.008   # end stub bone for thumb_tip

# Palm dimensions (right hand local: X=dorsal, Y=distal, Z=radial)
PALM_LEN = 0.092
PALM_WID = 0.082
PALM_THICK = 0.026
FOREARM_LEN = 0.270

# Finger MCP positions (hand-local) & phalanx lengths [01_prox, 02_mid, 03_dist]
FINGER_SPECS = {
    "index":  {"head": (0.001, 0.092,  0.031), "lens": (0.044, 0.026, 0.021), "rad": (0.0098, 0.0086, 0.0076)},
    "middle": {"head": (0.002, 0.096,  0.010), "lens": (0.048, 0.030, 0.023), "rad": (0.0098, 0.0086, 0.0076)},
    "ring":   {"head": (0.001, 0.092, -0.011), "lens": (0.045, 0.028, 0.022), "rad": (0.0092, 0.0080, 0.0070)},
    "pinky":  {"head": (0.000, 0.084, -0.032), "lens": (0.036, 0.021, 0.018), "rad": (0.0082, 0.0072, 0.0064)},
}

# Exact §12.4 bone names
BONE_NAMES = [
    "wrist",
    "thumb_cmc", "thumb_mcp", "thumb_ip", "thumb_tip",
    "index_01", "index_02", "index_03",
    "middle_01", "middle_02", "middle_03",
    "ring_01", "ring_02", "ring_03",
    "pinky_01", "pinky_02", "pinky_03",
]

# ---------------------------------------------------------------------------
# 2. G1 Measured Angles (degrees)
# ---------------------------------------------------------------------------
# Wrist & forearm (G1 wrist_deg)
WRIST_FLEX_DEG = -3.0       # slight extension
WRIST_DEV_DEG = 22.0        # ulnar deviation
WRIST_PRON_DEG = 10.0       # mid-position pronation
FOREARM_TO_TABLE_DEG = 50.0 # table bout forearm elevation
ARM_YAW_DEG = 12.0          # slight inward angle from shoulder to clasp

# Non-thumb fingers in neutral bare-hand J-hook (G1 fingers_neutral_deg)
# Note: p2 pinky was "not observable" in G1; G1 inferred symmetric (60, 5, 90, 55),
# consistent with B1 clinical limits (MCP 0-90, PIP 0-100, DIP 0-80).
FINGERS_NEUTRAL = {
    "p1": {
        "index":  {"mcp_flex": 40.0, "mcp_spread":  5.0, "pip": 90.0, "dip": 55.0},
        "middle": {"mcp_flex": 45.0, "mcp_spread":  3.0, "pip": 95.0, "dip": 60.0},
        "ring":   {"mcp_flex": 50.0, "mcp_spread": -3.0, "pip": 95.0, "dip": 60.0},
        "pinky":  {"mcp_flex": 55.0, "mcp_spread": -5.0, "pip": 90.0, "dip": 55.0},
    },
    "p2": {
        "index":  {"mcp_flex": 55.0, "mcp_spread":  5.0, "pip": 95.0, "dip": 60.0},
        "middle": {"mcp_flex": 55.0, "mcp_spread":  3.0, "pip": 95.0, "dip": 60.0},
        "ring":   {"mcp_flex": 55.0, "mcp_spread": -3.0, "pip": 95.0, "dip": 60.0},
        "pinky":  {"mcp_flex": 60.0, "mcp_spread": -5.0, "pip": 90.0, "dip": 55.0},
    },
}

# Thumb poses (G1 poses[])
# Plus G1 notes: fingers clench +5..+15 deg during hard lunges, pins, kickouts;
# wrists roll/tilt during pins and kickout escapes.
POSES = {
    "neutral": {
        "p1": {"cmc_flex":  10.0, "cmc_abd": 40.0, "mcp": 15.0, "ip": 10.0, "clench": 0.0, "wrist_roll": 0.0, "wrist_pitch": 0.0, "wrist_flex": 0.0},
        "p2": "neutral",
    },
    "windup": {
        "p1": {"cmc_flex": -15.0, "cmc_abd": 50.0, "mcp":  5.0, "ip":  0.0, "clench": 0.0, "wrist_roll": 0.0, "wrist_pitch": -4.0, "wrist_flex": -3.0},
        "p2": "neutral",
    },
    "lunge": {
        "p1": {"cmc_flex":  35.0, "cmc_abd": 35.0, "mcp": 30.0, "ip": 15.0, "clench": 8.0, "wrist_roll": 6.0, "wrist_pitch": 2.0, "wrist_flex": 4.0},
        "p2": "neutral",
    },
    "dodge_l": {
        "p1": {"cmc_flex":   5.0, "cmc_abd": 55.0, "mcp": 20.0, "ip": 15.0, "clench": 3.0, "wrist_roll": -6.0, "wrist_pitch": -2.0, "wrist_flex": -4.0},
        "p2": "neutral",
    },
    "tuck": {
        "p1": {"cmc_flex":  40.0, "cmc_abd": 20.0, "mcp": 50.0, "ip": 65.0, "clench": 5.0, "wrist_roll": 0.0, "wrist_pitch": 0.0, "wrist_flex": 3.0},
        "p2": "neutral",
    },
    "pin": {
        "p1": {"cmc_flex":  20.0, "cmc_abd": 25.0, "mcp": 50.0, "ip": 30.0, "clench": 10.0, "wrist_roll": -5.0, "wrist_pitch": -12.0, "wrist_flex": 18.0},
        "p2": "pinned",
    },
    "pinned": {
        "p1": {"cmc_flex":  30.0, "cmc_abd": 35.0, "mcp": 60.0, "ip": 60.0, "clench": 6.0, "wrist_roll": 30.0, "wrist_pitch": -10.0, "wrist_flex": 10.0},
        "p2": "neutral",
    },
    "kickout": {
        "p1": {"cmc_flex":   0.0, "cmc_abd": 55.0, "mcp": 25.0, "ip": 35.0, "clench": 12.0, "wrist_roll": -18.0, "wrist_pitch": -8.0, "wrist_flex": -6.0},
        "p2": "neutral",
    },
}

POSE_ORDER = ["neutral", "windup", "lunge", "dodge_l", "tuck", "pin", "pinned", "kickout"]


# ---------------------------------------------------------------------------
# 3. Geometry Helpers (Capsules / Rounded Boxes via bmesh)
# ---------------------------------------------------------------------------
def make_material(name, color_rgb):
    mat = bpy.data.materials.new(name)
    if not mat.use_nodes:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.78
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    return mat


def add_capsule_to_bmesh(bm, p0, p1, r0, r1, segs=14, rings=4):
    """Add a tapered capsule aligned from p0 to p1 into bmesh."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    vec = v1 - v0
    length = vec.length
    if length < 1e-6:
        return []
    z_axis = vec.normalized()
    up = Vector((1, 0, 0)) if abs(z_axis.x) < 0.9 else Vector((0, 1, 0))
    x_axis = up.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()
    rot = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()

    # Build profile along local Z from -r0 to length+r1
    profile = []
    # Bottom cap
    for i in range(rings):
        ang = -math.pi / 2 + (math.pi / 2) * (i / rings)
        profile.append((math.sin(ang) * r0, math.cos(ang) * r0))
    # Shaft ends
    profile.append((0.0, r0))
    profile.append((length, r1))
    # Top cap
    for i in range(1, rings + 1):
        ang = (math.pi / 2) * (i / rings)
        profile.append((length + math.sin(ang) * r1, math.cos(ang) * r1))

    ring_verts = []
    created_verts = []
    for z_loc, rad in profile:
        if rad < 1e-5:
            v = bm.verts.new(v0 + rot @ Vector((0, 0, z_loc)))
            ring_verts.append([v])
            created_verts.append(v)
        else:
            rv = []
            for s in range(segs):
                a = 2.0 * math.pi * s / segs
                p_loc = Vector((math.cos(a) * rad, math.sin(a) * rad, z_loc))
                v = bm.verts.new(v0 + rot @ p_loc)
                rv.append(v)
                created_verts.append(v)
            ring_verts.append(rv)

    for r_idx in range(len(ring_verts) - 1):
        a = ring_verts[r_idx]
        b = ring_verts[r_idx + 1]
        if len(a) == 1 and len(b) > 1:
            for s in range(segs):
                bm.faces.new((a[0], b[(s + 1) % segs], b[s]))
        elif len(b) == 1 and len(a) > 1:
            for s in range(segs):
                bm.faces.new((a[s], a[(s + 1) % segs], b[0]))
        elif len(a) > 1 and len(b) > 1:
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((a[s], a[sn], b[sn], b[s]))
    return created_verts


def add_rounded_box_to_bmesh(bm, center, size_xyz, bevel=0.006):
    """Add a beveled box representing palm / thenar mass."""
    prev = set(bm.verts)
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    sx, sy, sz = size_xyz
    cx, cy, cz = center
    for v in verts:
        v.co.x = v.co.x * sx + cx
        v.co.y = v.co.y * sy + cy
        v.co.z = v.co.z * sz + cz
    edges = list({e for v in verts for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return [v for v in bm.verts if v not in prev]


# ---------------------------------------------------------------------------
# 4. Right-Hand Armature + Skinned Blockout Mesh Builder
# ---------------------------------------------------------------------------
# Thumb CMC anatomical rest basis in hand-local frame:
# Bone rest Y points along 1st metacarpal neutral direction when pose angles = 0,
# bone X is flexion axis (rotation around +X or -X), bone Z is abduction axis.
# From kinematic fit to G1 offsets + visual check:
# Base orientation maps bone-space (X=flex_axis, Y=distal, Z=abd_axis) into hand-space.
CMC_BASE_EULER_DEG = (75.0, -50.0, -10.0)   # XYZ Euler in hand-local frame
CMC_ABD_SIGN = -1.0
CMC_FLEX_SIGN = -1.0


def compute_bone_roll_from_x(bone_vec, desired_x):
    """Set edit_bone.roll so its local +X aligns as closely as possible with desired_x."""
    y = bone_vec.normalized()
    x = (desired_x - y * desired_x.dot(y))
    if x.length < 1e-6:
        x = Vector((1, 0, 0))
    x.normalize()
    z = x.cross(y).normalized()
    mat = Matrix((x, y, z)).transposed()
    return mat


def build_right_hand(name_prefix, mat_hand, mat_thumb, mat_forearm):
    """Create one right-hand Armature + skinned mesh + forearm proxy in local wrist-origin space."""
    arm_data = bpy.data.armatures.new(f"Armature_{name_prefix}")
    arm_obj = bpy.data.objects.new(f"Armature_{name_prefix}", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    arm_data.display_type = 'STICK'

    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    # Wrist bone (at origin, distal along +Y, dorsal +X, radial +Z)
    b_wrist = eb.new("wrist")
    b_wrist.head = Vector((0.0, 0.0, 0.0))
    b_wrist.tail = Vector((0.0, 0.045, 0.0))
    b_wrist.align_roll(Vector((0.0, 0.0, 1.0)))  # +Z_bone = +Z_hand (radial), +X_bone = +X_hand (dorsal)

    # Thumb chain: CMC -> MCP -> IP -> tip
    cmc_head = Vector((-0.005, 0.022, 0.020))
    R_cmc_base = Euler([math.radians(a) for a in CMC_BASE_EULER_DEG], 'XYZ').to_matrix()
    t_y = R_cmc_base @ Vector((0.0, 1.0, 0.0))
    t_z = R_cmc_base @ Vector((0.0, 0.0, 1.0))

    mcp_head = cmc_head + t_y * THUMB_L_CMC
    ip_head = mcp_head + t_y * THUMB_L_MCP
    tip_head = ip_head + t_y * THUMB_L_IP
    tip_tail = tip_head + t_y * THUMB_L_TIP

    b_cmc = eb.new("thumb_cmc")
    b_cmc.head = cmc_head
    b_cmc.tail = mcp_head
    b_cmc.parent = b_wrist
    b_cmc.align_roll(t_z)

    b_mcp = eb.new("thumb_mcp")
    b_mcp.head = mcp_head
    b_mcp.tail = ip_head
    b_mcp.parent = b_cmc
    b_mcp.use_connect = True
    b_mcp.align_roll(t_z)

    b_ip = eb.new("thumb_ip")
    b_ip.head = ip_head
    b_ip.tail = tip_head
    b_ip.parent = b_mcp
    b_ip.use_connect = True
    b_ip.align_roll(t_z)

    b_tip = eb.new("thumb_tip")
    b_tip.head = tip_head
    b_tip.tail = tip_tail
    b_tip.parent = b_ip
    b_tip.use_connect = True
    b_tip.align_roll(t_z)

    # Four fingers: index, middle, ring, pinky (01, 02, 03)
    finger_joints = {}
    for fname, spec in FINGER_SPECS.items():
        h0 = Vector(spec["head"])
        l1, l2, l3 = spec["lens"]
        h1 = h0 + Vector((0.0, l1, 0.0))
        h2 = h1 + Vector((0.0, l2, 0.0))
        h3 = h2 + Vector((0.0, l3, 0.0))

        b1 = eb.new(f"{fname}_01")
        b1.head, b1.tail = h0, h1
        b1.parent = b_wrist
        b1.align_roll(Vector((0.0, 0.0, 1.0)))  # +Z_bone = +Z_hand (flexion axis), +X_bone = +X_hand (dorsal)

        b2 = eb.new(f"{fname}_02")
        b2.head, b2.tail = h1, h2
        b2.parent = b1
        b2.use_connect = True
        b2.align_roll(Vector((0.0, 0.0, 1.0)))

        b3 = eb.new(f"{fname}_03")
        b3.head, b3.tail = h2, h3
        b3.parent = b2
        b3.use_connect = True
        b3.align_roll(Vector((0.0, 0.0, 1.0)))

        finger_joints[fname] = (h0, h1, h2, h3)

    # Record bone coords before leaving edit mode
    bone_coords = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
    bpy.ops.object.mode_set(mode='OBJECT')

    # Verify exact §12.4 bone names
    assert set(arm_data.bones.keys()) == set(BONE_NAMES), f"Bone mismatch: {arm_data.bones.keys()}"

    # Build skinned hand mesh
    mesh_data = bpy.data.meshes.new(f"Hand_{name_prefix}")
    mesh_obj = bpy.data.objects.new(f"Hand_{name_prefix}", mesh_data)
    bpy.context.collection.objects.link(mesh_obj)
    mesh_obj.parent = arm_obj
    mesh_obj.data.materials.append(mat_hand)
    mesh_obj.data.materials.append(mat_thumb)

    bm = bmesh.new()
    vgroup_verts = {bname: [] for bname in BONE_NAMES}
    thumb_verts = set()

    # Palm body (attached to wrist)
    vgroup_verts["wrist"].extend(
        add_rounded_box_to_bmesh(bm, (0.0, 0.048, 0.000), (PALM_THICK, PALM_LEN, PALM_WID), bevel=0.008)
    )
    # Thenar mound (attached to thumb_cmc)
    v_cmc0, v_cmc1 = bone_coords["thumb_cmc"]
    vs = add_capsule_to_bmesh(bm, v_cmc0, v_cmc1, 0.015, 0.012, segs=14, rings=4)
    vgroup_verts["thumb_cmc"].extend(vs)
    thumb_verts.update(vs)
    # Thumb proximal phalanx (thumb_mcp)
    v_mcp0, v_mcp1 = bone_coords["thumb_mcp"]
    vs = add_capsule_to_bmesh(bm, v_mcp0, v_mcp1, TW * 0.52, TW * 0.49, segs=16, rings=4)
    vgroup_verts["thumb_mcp"].extend(vs)
    thumb_verts.update(vs)
    # Thumb distal phalanx (thumb_ip)
    v_ip0, v_ip1 = bone_coords["thumb_ip"]
    vs = add_capsule_to_bmesh(bm, v_ip0, v_ip1, TW * 0.49, TW * 0.42, segs=16, rings=5)
    vgroup_verts["thumb_ip"].extend(vs)
    thumb_verts.update(vs)
    # Dorsal nail plate on thumb_ip (+Z_cmc_bone is dorsal, -Z_cmc_bone is palmar)
    nail_offset = R_cmc_base @ Vector((0.0, 0.0, 0.0085))
    nail_center = (v_ip0 * 0.40 + v_ip1 * 0.60) + nail_offset
    vs = add_rounded_box_to_bmesh(bm, nail_center, (0.004, 0.011, 0.004), bevel=0.001)
    vgroup_verts["thumb_ip"].extend(vs)
    thumb_verts.update(vs)

    # Four fingers (capsules per phalanx)
    for fname, spec in FINGER_SPECS.items():
        h0, h1, h2, h3 = finger_joints[fname]
        r1, r2, r3 = spec["rad"]
        vgroup_verts[f"{fname}_01"].extend(add_capsule_to_bmesh(bm, h0, h1, r1, r2, segs=12, rings=3))
        vgroup_verts[f"{fname}_02"].extend(add_capsule_to_bmesh(bm, h1, h2, r2, r3, segs=12, rings=3))
        vgroup_verts[f"{fname}_03"].extend(add_capsule_to_bmesh(bm, h2, h3, r3, r3 * 0.85, segs=12, rings=3))

    bm.verts.index_update()
    # Assign distinct thumb material slot (1) on thumb faces
    for f in bm.faces:
        if all(v in thumb_verts for v in f.verts):
            f.material_index = 1
        else:
            f.material_index = 0
    # Map bmesh verts -> indices before bm.to_mesh
    vg_indices = {bname: [v.index for v in vlist] for bname, vlist in vgroup_verts.items()}
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh_data)
    bm.free()

    # Smooth shading
    for p in mesh_data.polygons:
        p.use_smooth = True

    # Create vertex groups & assign weights
    for bname, idxs in vg_indices.items():
        vg = mesh_obj.vertex_groups.new(name=bname)
        if idxs:
            vg.add(idxs, 1.0, 'REPLACE')

    mod = mesh_obj.modifiers.new(name="Armature", type='ARMATURE')
    mod.object = arm_obj

    # Forearm proxy mesh (static child of Armature, extends -Y from wrist down to elbow)
    fa_mesh = bpy.data.meshes.new(f"Forearm_{name_prefix}")
    fa_obj = bpy.data.objects.new(f"Forearm_{name_prefix}", fa_mesh)
    bpy.context.collection.objects.link(fa_obj)
    fa_obj.parent = arm_obj
    fa_obj.data.materials.append(mat_forearm)
    bm_fa = bmesh.new()
    add_capsule_to_bmesh(bm_fa, (0.0, -FOREARM_LEN, 0.0), (0.0, -0.005, 0.0), 0.036, 0.025, segs=16, rings=4)
    bmesh.ops.recalc_face_normals(bm_fa, faces=bm_fa.faces)
    bm_fa.to_mesh(fa_mesh)
    bm_fa.free()
    for p in fa_mesh.polygons:
        p.use_smooth = True

    return arm_obj, mesh_obj, fa_obj


# ---------------------------------------------------------------------------
# 5. Pose Application (Every Joint of All 5 Fingers + Wrist)
# ---------------------------------------------------------------------------
def apply_hand_pose(arm_obj, hand_key, pose_spec):
    """Pose every bone on arm_obj from G1 angles."""
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'
        b.rotation_euler = (0.0, 0.0, 0.0)

    # Wrist: flex (-3 deg), ulnar deviation (22 deg), pronation (10 deg) + pose roll/pitch
    w_flex = WRIST_FLEX_DEG + pose_spec.get("wrist_flex", 0.0)
    w_dev = WRIST_DEV_DEG + pose_spec.get("wrist_pitch", 0.0)
    w_pron = WRIST_PRON_DEG + pose_spec.get("wrist_roll", 0.0)

    # In wrist bone local frame (+Y distal, +X dorsal, +Z radial):
    # flex (+Z rot), ulnar deviation (-X rot), pronation (-Y rot)
    pb["wrist"].rotation_euler = Euler((
        math.radians(-w_dev),
        math.radians(-w_pron),
        math.radians(w_flex),
    ), 'XYZ')

    # Thumb: CMC (flex + abd), MCP (flex), IP (flex)
    cmc_flex = pose_spec["cmc_flex"]
    cmc_abd = pose_spec["cmc_abd"]
    mcp_flex = pose_spec["mcp"]
    ip_flex = pose_spec["ip"]

    pb["thumb_cmc"].rotation_euler = Euler((
        math.radians(CMC_FLEX_SIGN * cmc_flex),
        0.0,
        math.radians(CMC_ABD_SIGN * cmc_abd),
    ), 'XYZ')
    pb["thumb_mcp"].rotation_euler = Euler((math.radians(CMC_FLEX_SIGN * mcp_flex), 0.0, 0.0), 'XYZ')
    pb["thumb_ip"].rotation_euler = Euler((math.radians(CMC_FLEX_SIGN * ip_flex), 0.0, 0.0), 'XYZ')

    # Non-thumb fingers: MCP (flex + spread), PIP, DIP (+ clench delta)
    clench = pose_spec.get("clench", 0.0)
    f_table = FINGERS_NEUTRAL[hand_key]
    for fname, ang in f_table.items():
        # In finger bone local frame (+Y distal, +Z radial, +X dorsal):
        # flexion = +Z rotation; spread = +X rotation (radial)
        pb[f"{fname}_01"].rotation_euler = Euler((
            math.radians(ang["mcp_spread"]),
            0.0,
            math.radians(ang["mcp_flex"] + clench * 0.4),
        ), 'XYZ')
        pb[f"{fname}_02"].rotation_euler = Euler((0.0, 0.0, math.radians(ang["pip"] + clench)), 'XYZ')
        pb[f"{fname}_03"].rotation_euler = Euler((0.0, 0.0, math.radians(ang["dip"] + clench)), 'XYZ')


def record_pose_action(arm_obj, action_name, hand_key, pose_spec):
    """Apply pose and record keyframe action + NLA strip on arm_obj."""
    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()
    act = bpy.data.actions.new(name=action_name)
    act.use_fake_user = True
    arm_obj.animation_data.action = act

    apply_hand_pose(arm_obj, hand_key, pose_spec)
    bpy.context.view_layer.update()

    for bname in BONE_NAMES:
        pb = arm_obj.pose.bones[bname]
        pb.keyframe_insert(data_path="rotation_euler", frame=1)
        pb.keyframe_insert(data_path="rotation_euler", frame=10)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 1, act)
    strip.frame_end = 10
    arm_obj.animation_data.action = None
    return act


# ---------------------------------------------------------------------------
# 6. Scene Placement & Grip Alignment
# ---------------------------------------------------------------------------
def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    # Flat-grey materials on neutral background (distinct thumb shade per hand)
    mat_p1 = make_material("Blockout_P1_Grey", (0.58, 0.58, 0.60))
    mat_p1_thumb = make_material("Blockout_P1_Thumb", (0.76, 0.76, 0.78))
    mat_p2 = make_material("Blockout_P2_Grey", (0.40, 0.41, 0.43))
    mat_p2_thumb = make_material("Blockout_P2_Thumb", (0.26, 0.27, 0.29))
    mat_fa = make_material("Blockout_Forearm", (0.30, 0.30, 0.32))

    arm_p1, mesh_p1, fa_p1 = build_right_hand("P1", mat_p1, mat_p1_thumb, mat_fa)
    arm_p2, mesh_p2, fa_p2 = build_right_hand("P2", mat_p2, mat_p2_thumb, mat_fa)

    # World placement of the two right hands in the real bare-hand J-hook grip:
    # P1 stands at -Y facing +Y; P2 stands at +Y facing -Y (rotated 180 deg around Z).
    # Forearm elevates +50 deg above horizontal table (+X rotation in P1 frame),
    # angled slightly inward from shoulder by ARM_YAW_DEG.
    # Palm gap = 1.0 TW = 0.022 m -> palm centers ~0.048 m apart laterally (+X / -X).
    # Longitudinal offset separates MCP ridges so P1 fingers hook outside P2 middle phalanges
    # while P2 index/middle tuck inside P1 thumb-index web, placing thumb bases ~1.0 TL apart.
    p1_rot = Euler((math.radians(FOREARM_TO_TABLE_DEG), 0.0, math.radians(ARM_YAW_DEG)), 'XYZ')
    p2_rot = Euler((math.radians(FOREARM_TO_TABLE_DEG), 0.0, math.radians(ARM_YAW_DEG)), 'XYZ').to_matrix()
    p2_rot = (Matrix.Rotation(math.pi, 3, 'Z') @ p2_rot).to_euler('XYZ')

    arm_p1.rotation_mode = 'XYZ'
    arm_p2.rotation_mode = 'XYZ'
    arm_p1.rotation_euler = p1_rot
    arm_p2.rotation_euler = p2_rot

    # Wrist positions (m): symmetric clasp centered near world (0, 0, 0.23)
    # Placed so palm centers sit with ~0.020 m (~0.9 TW) palm gap, forearms don't cross below wrists,
    # and thumb MCP bases ~0.075 m (~3.4 TW / ~1.15 TL) apart.
    arm_p1.location = Vector(( 0.027, -0.038, 0.207))
    arm_p2.location = Vector((-0.027,  0.038, 0.207))

    # Reference table disc (hidden from GLB export later? Let's keep it separate or skip in GLB)
    # Actually keep scene strictly hands + armatures for clean GLB, add lights/camera for renders.

    # Record Pose Library Actions
    # Requirement 2: "Pose library as actions on hand A's armature (hand B neutral unless the pose involves both):
    # neutral, windup, lunge, dodge_l, tuck, pin (hand A pinning, hand B pose = pinned), pinned, kickout."
    p2_pinned_spec = POSES["pinned"]["p1"]
    p2_neutral_spec = POSES["neutral"]["p1"]

    for pname in POSE_ORDER:
        p1_spec = POSES[pname]["p1"]
        record_pose_action(arm_p1, pname, "p1", p1_spec)
        # On Hand B, use P2_ prefix for internal actions except matching NLA track name
        # so glTF merges both hands cleanly per animation clip while keeping P1 action names clean
        p2_mode = POSES[pname]["p2"]
        p2_spec = p2_pinned_spec if p2_mode == "pinned" else p2_neutral_spec
        record_pose_action(arm_p2, f"p2_{pname}", "p2", p2_spec)
        # Rename NLA track on P2 to match pname for merged glTF export
        arm_p2.animation_data.nla_tracks[-1].name = pname

    # Disable NLA during direct pose rendering/measurement so pose_bones aren't overridden
    arm_p1.animation_data.use_nla = False
    arm_p2.animation_data.use_nla = False
    # Set neutral pose active for inspection/measurements
    apply_hand_pose(arm_p1, "p1", POSES["neutral"]["p1"])
    apply_hand_pose(arm_p2, "p2", POSES["neutral"]["p1"])
    bpy.context.view_layer.update()

    return arm_p1, arm_p2, mesh_p1, mesh_p2


def set_pose_pair(arm_p1, arm_p2, pname):
    if arm_p1.animation_data:
        arm_p1.animation_data.use_nla = False
    if arm_p2.animation_data:
        arm_p2.animation_data.use_nla = False
    apply_hand_pose(arm_p1, "p1", POSES[pname]["p1"])
    p2_mode = POSES[pname]["p2"]
    p2_spec = POSES["pinned"]["p1"] if p2_mode == "pinned" else POSES["neutral"]["p1"]
    apply_hand_pose(arm_p2, "p2", p2_spec)
    bpy.context.view_layer.update()


def world_bone_head(arm_obj, bname):
    return arm_obj.matrix_world @ arm_obj.pose.bones[bname].head


def measure_metrics(arm_p1, arm_p2):
    """Measure exact base distances, tip heights, and pose tip offsets in metres and TL."""
    set_pose_pair(arm_p1, arm_p2, "neutral")
    cmc1 = world_bone_head(arm_p1, "thumb_cmc")
    cmc2 = world_bone_head(arm_p2, "thumb_cmc")
    mcp1 = world_bone_head(arm_p1, "thumb_mcp")
    mcp2 = world_bone_head(arm_p2, "thumb_mcp")
    tip1_neu = world_bone_head(arm_p1, "thumb_tip")
    tip2_neu = world_bone_head(arm_p2, "thumb_tip")
    idx1_mcp = world_bone_head(arm_p1, "index_01")
    idx2_mcp = world_bone_head(arm_p2, "index_01")
    fist_top_z = max(idx1_mcp.z, idx2_mcp.z)

    mcp_dist = (mcp1 - mcp2).length
    cmc_dist = (cmc1 - cmc2).length
    diag_angle = math.degrees(math.atan2(abs(mcp1.x - mcp2.x), abs(mcp1.y - mcp2.y)))
    neu_height = tip1_neu.z - fist_top_z

    # Palm gap: distance between P1 and P2 palm inner faces along X
    # Wrist centers are at +/-0.025, palm half-thickness = PALM_THICK/2 = 0.013
    p1_palm_center = arm_p1.matrix_world @ Vector((-PALM_THICK * 0.5, 0.048, 0.0))
    p2_palm_center = arm_p2.matrix_world @ Vector((-PALM_THICK * 0.5, 0.048, 0.0))
    palm_gap = (p1_palm_center - p2_palm_center).x

    metrics = {
        "TW_m": TW,
        "TL_m": TL,
        "mcp_base_dist_m": round(mcp_dist, 4),
        "mcp_base_dist_TW": round(mcp_dist / TW, 2),
        "mcp_base_dist_TL": round(mcp_dist / TL, 2),
        "cmc_base_dist_m": round(cmc_dist, 4),
        "diag_angle_deg": round(diag_angle, 1),
        "palm_gap_m": round(palm_gap, 4),
        "palm_gap_TW": round(palm_gap / TW, 2),
        "neutral_tip_z_m": round(tip1_neu.z, 4),
        "fist_top_z_m": round(fist_top_z, 4),
        "neutral_tip_height_above_fist_m": round(neu_height, 4),
        "neutral_tip_height_TL": round(neu_height / TL, 2),
        "poses": {},
    }

    for pname in POSE_ORDER:
        set_pose_pair(arm_p1, arm_p2, pname)
        t1 = world_bone_head(arm_p1, "thumb_tip")
        t2 = world_bone_head(arm_p2, "thumb_tip")
        d = t1 - tip1_neu
        # G1 offset frame: [forward(+Y), lateral(+X), up(+Z)]
        off_m = [round(d.y, 4), round(d.x, 4), round(d.z, 4)]
        off_tl = [round(d.y / TL, 2), round(d.x / TL, 2), round(d.z / TL, 2)]
        pin_dist = (t1 - world_bone_head(arm_p2, "thumb_ip")).length
        pose_entry = {
            "p1_tip_world_m": [round(t1.x, 4), round(t1.y, 4), round(t1.z, 4)],
            "p2_tip_world_m": [round(t2.x, 4), round(t2.y, 4), round(t2.z, 4)],
            "offset_m_fwd_lat_up": off_m,
            "offset_TL_fwd_lat_up": off_tl,
            "p1_tip_to_p2_ip_m": round(pin_dist, 4),
        }
        if pname == "pin":
            h_a = t1.z - fist_top_z
            h_b = t2.z - fist_top_z
            pose_entry["pin_tip_height_A_m"] = round(h_a, 4)
            pose_entry["pin_tip_height_A_TL"] = round(h_a / TL, 2)
            pose_entry["pin_tip_height_B_m"] = round(h_b, 4)
            pose_entry["pin_tip_height_B_TL"] = round(h_b / TL, 2)
        metrics["poses"][pname] = pose_entry

    # Reach summary across poses
    fwds = [v["offset_m_fwd_lat_up"][0] for v in metrics["poses"].values()]
    lats = [v["offset_m_fwd_lat_up"][1] for v in metrics["poses"].values()]
    ups = [v["offset_m_fwd_lat_up"][2] for v in metrics["poses"].values()]
    metrics["reach_m"] = {
        "forward": round(max(fwds), 4),
        "back": round(-min(fwds), 4),
        "lateral_out": round(max(lats), 4),
        "lateral_in": round(-min(lats), 4),
        "up": round(max(ups), 4),
        "down": round(-min(ups), 4),
    }
    set_pose_pair(arm_p1, arm_p2, "neutral")
    return metrics


# ---------------------------------------------------------------------------
# 7. Lighting, Cameras & Rendering
# ---------------------------------------------------------------------------
def setup_render_studio():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'BW'
    scene.render.image_settings.compression = 100
    if hasattr(scene, "eevee"):
        scene.eevee.taa_render_samples = 16
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = False

    # Neutral mid-dark grey world background
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.18, 0.18, 0.19, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    # Clean noise-free studio lighting (SUN lights avoid area-light shadow grain -> small crisp PNGs)
    def add_sun(name, rot_deg, energy, shadow=True):
        ld = bpy.data.lights.new(name, type='SUN')
        ld.energy = energy
        ld.angle = math.radians(12.0)
        ld.use_shadow = shadow
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
        return lo

    add_sun("KeyLight", (38, 12, 35), 2.2, shadow=True)
    add_sun("FillLight", (65, -20, -55), 0.9, shadow=False)
    add_sun("RimLight", (-55, 0, 180), 1.1, shadow=False)

    cam_data = bpy.data.cameras.new("RenderCam")
    cam_obj = bpy.data.objects.new("RenderCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def aim_camera(cam_obj, loc, target, lens_mm=50.0, roll_deg=0.0):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    rot_quat = direction.to_track_quat('-Z', 'Y')
    euler = rot_quat.to_euler('XYZ')
    if abs(roll_deg) > 1e-4:
        mat = rot_quat.to_matrix() @ Matrix.Rotation(math.radians(roll_deg), 3, 'Z')
        euler = mat.to_euler('XYZ')
    cam_obj.rotation_euler = euler
    cam_obj.data.lens = lens_mm
    cam_obj.data.clip_start = 0.01
    cam_obj.data.clip_end = 10.0


def render_views(arm_p1, arm_p2, cam_obj):
    scene = bpy.context.scene
    target = (0.0, 0.0, 0.275)

    # 1. Orthographic-style standard views (neutral + pin)
    cam_obj.data.type = 'PERSP'
    std_views = {
        "front": ((0.0, -0.46, 0.295), target, 55.0),
        "side":  ((0.48,  0.0, 0.275), target, 55.0),
        "top":   ((0.0,  -0.01, 0.64), (0.0, 0.0, 0.27), 55.0),
    }
    for pname in ["neutral", "pin"]:
        set_pose_pair(arm_p1, arm_p2, pname)
        for vname, (loc, tgt, lens) in std_views.items():
            aim_camera(cam_obj, loc, tgt, lens_mm=lens)
            scene.render.filepath = os.path.join(RENDER_DIR, f"{pname}_{vname}.png")
            bpy.ops.render.render(write_still=True)

    # 2. Camera-matched renders (640x480 matching 4:3 still crops) for [crop | blockout | 50% overlay]
    # - compare_front vs xyCXJSDTTSk-0546: crop (310, 300, 630, 540)
    # - compare_side  vs xyCXJSDTTSk-0002: crop (240, 160, 640, 460)
    # - compare_top   vs xyCXJSDTTSk-0404: crop (510, 210, 910, 510)
    # - compare_pin   vs xyCXJSDTTSk-0401: crop (250, 165, 730, 525)
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480
    match_views = [
        ("neutral", "match_front", (-0.0357, -0.3701, 0.2245), ( 0.0076,  0.0294, 0.2810),  51.5, -13.4),
        ("neutral", "match_side",  ( 0.8985,  0.8706, 0.2205), ( 0.0500,  0.0221, 0.2205),  81.0,   1.8),
        ("neutral", "match_top",   (-0.0240, -0.3400, 0.7800), (-0.0140, -0.0040, 0.2720),  86.0,  -9.0),
        ("pin",     "match_pin",   ( 0.0040, -0.3520, 0.7720), ( 0.0120, -0.0120, 0.2650),  71.7,  -9.0),
    ]
    for pname, mname, loc, tgt, lens, roll in match_views:
        set_pose_pair(arm_p1, arm_p2, pname)
        aim_camera(cam_obj, loc, tgt, lens_mm=lens, roll_deg=roll)
        scene.render.filepath = os.path.join(RENDER_DIR, f"{mname}.png")
        bpy.ops.render.render(write_still=True)

    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    set_pose_pair(arm_p1, arm_p2, "neutral")


def measure_camera_registration(arm_p1, arm_p2, cam_obj):
    """Compute 2D landmark RMS registration error (px on 640x480 panel) for top and pin cameras."""
    scene = bpy.context.scene
    prev_rx, prev_ry = scene.render.resolution_x, scene.render.resolution_y
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480

    def proj_px(pt):
        uv = world_to_camera_view(scene, cam_obj, pt)
        return np.array([uv.x * 640.0, (1.0 - uv.y) * 480.0])

    specs = [
        (
            "compare_top",
            "neutral",
            ((-0.0240, -0.3400, 0.7800), (-0.0140, -0.0040, 0.2720), 86.0, -9.0),
            {
                "p1_wrist": (arm_p1, None, np.array([435.0, 390.0])),
                "p2_wrist": (arm_p2, None, np.array([205.0, 250.0])),
                "p1_mcp":   (arm_p1, "thumb_mcp", np.array([415.0, 240.0])),
                "p2_mcp":   (arm_p2, "thumb_mcp", np.array([310.0, 160.0])),
                "p1_tip":   (arm_p1, "thumb_tip", np.array([380.0, 115.0])),
            },
        ),
        (
            "compare_pin",
            "pin",
            ((0.0040, -0.3520, 0.7720), (0.0120, -0.0120, 0.2650), 71.7, -9.0),
            {
                "p1_wrist": (arm_p1, None, np.array([410.0, 385.0])),
                "p2_wrist": (arm_p2, None, np.array([320.0, 110.0])),
                "p1_mcp":   (arm_p1, "thumb_mcp", np.array([325.0, 290.0])),
                "p2_mcp":   (arm_p2, "thumb_mcp", np.array([275.0, 145.0])),
                "p1_tip":   (arm_p1, "thumb_tip", np.array([250.0, 200.0])),
                "p2_tip":   (arm_p2, "thumb_tip", np.array([260.0, 175.0])),
            },
        ),
    ]
    reg = {}
    for key, pname, (loc, tgt, lens, roll), landmarks in specs:
        set_pose_pair(arm_p1, arm_p2, pname)
        aim_camera(cam_obj, loc, tgt, lens_mm=lens, roll_deg=roll)
        bpy.context.view_layer.update()
        errs = {}
        sq_dists = []
        for lm_name, (arm, bname, ref_px) in landmarks.items():
            wpt = (arm.matrix_world @ Vector((0.0, 0.0, 0.0))) if bname is None else world_bone_head(arm, bname)
            d = float(np.linalg.norm(proj_px(wpt) - ref_px))
            errs[lm_name] = round(d, 1)
            sq_dists.append(d * d)
        rms_px = float(np.sqrt(np.mean(sq_dists)))
        reg[key] = {
            "rms_px_640x480": round(rms_px, 1),
            "rms_pct_frame_width": round(rms_px / 640.0 * 100.0, 1),
            "landmark_err_px": errs,
        }

    scene.render.resolution_x, scene.render.resolution_y = prev_rx, prev_ry
    set_pose_pair(arm_p1, arm_p2, "neutral")
    return reg


def load_image_rgba_topdown(filepath):
    """Load an image into a top-down float32 [0..1] sRGB array (H, W, 4)."""
    img = bpy.data.images.load(filepath)
    w, h = img.size
    # Read raw pixels; convert from scene-linear back to sRGB if Blender linearized it
    px = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    px = np.flipud(px)
    if img.colorspace_settings.name == 'sRGB':
        # Convert linear -> sRGB
        lin = np.clip(px[..., :3], 0.0, 1.0)
        srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1.0 / 2.4) - 0.055)
        px = np.concatenate([srgb, px[..., 3:4]], axis=-1)
    bpy.data.images.remove(img)
    return px


def resize_bilinear(arr, out_h, out_w):
    """Resize (H, W, C) float32 array to (out_h, out_w, C) using bilinear interpolation."""
    in_h, in_w, c = arr.shape
    ys = np.linspace(0, in_h - 1, out_h)
    xs = np.linspace(0, in_w - 1, out_w)
    y0 = np.floor(ys).astype(np.int32)
    x0 = np.floor(xs).astype(np.int32)
    y1 = np.minimum(y0 + 1, in_h - 1)
    x1 = np.minimum(x0 + 1, in_w - 1)
    wy = (ys - y0)[:, None, None]
    wx = (xs - x0)[None, :, None]
    top = arr[y0][:, x0] * (1.0 - wx) + arr[y0][:, x1] * wx
    bot = arr[y1][:, x0] * (1.0 - wx) + arr[y1][:, x1] * wx
    return (top * (1.0 - wy) + bot * wy).astype(np.float32)


def compose_comparisons():
    """Compose [crop | blockout | 50% overlay] at matching 640x480 panel size (1920x480 total)."""
    specs = [
        ("compare_front.jpg", "G1-xyCXJSDTTSk-0546.jpg", "match_front.png", (310, 300, 630, 540)),
        ("compare_side.jpg",  "G1-xyCXJSDTTSk-0002.jpg", "match_side.png",  (240, 160, 640, 460)),
        ("compare_top.jpg",   "G1-xyCXJSDTTSk-0404.jpg", "match_top.png",   (510, 210, 910, 510)),
        ("compare_pin.jpg",   "G1-xyCXJSDTTSk-0401.jpg", "match_pin.png",   (250, 165, 730, 525)),
    ]
    scene = bpy.context.scene
    prev_vt = scene.view_settings.view_transform
    prev_look = scene.view_settings.look
    prev_fmt = scene.render.image_settings.file_format
    prev_cm = scene.render.image_settings.color_mode
    prev_q = scene.render.image_settings.quality

    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = 88

    pw, ph = 640, 480
    for out_name, still_name, match_name, (x0, y0, x1, y1) in specs:
        still = load_image_rgba_topdown(os.path.join(STILLS_DIR, still_name))
        crop = resize_bilinear(still[y0:y1, x0:x1], ph, pw)
        match = load_image_rgba_topdown(os.path.join(RENDER_DIR, match_name))
        if match.shape[0] != ph or match.shape[1] != pw:
            match = resize_bilinear(match, ph, pw)
        overlay = np.clip(0.5 * crop + 0.5 * match, 0.0, 1.0)
        overlay[..., 3] = 1.0
        comp = np.concatenate([crop, match, overlay], axis=1)
        # Convert sRGB -> linear before Blender save_render writes sRGB JPEG
        srgb = np.clip(comp[..., :3], 0.0, 1.0)
        lin = np.where(srgb <= 0.04045, srgb / 12.92, np.power((srgb + 0.055) / 1.055, 2.4))
        comp_lin = np.concatenate([lin, np.ones((ph, pw * 3, 1), dtype=np.float32)], axis=-1)
        comp_bot = np.flipud(comp_lin).reshape(-1)

        out_img = bpy.data.images.new(out_name, pw * 3, ph)
        out_img.pixels.foreach_set(comp_bot)
        out_path = os.path.join(RENDER_DIR, out_name)
        out_img.save_render(out_path, scene=scene)
        bpy.data.images.remove(out_img)
        print("COMPOSED:", out_path, "bytes:", os.path.getsize(out_path))

    scene.view_settings.view_transform = prev_vt
    scene.view_settings.look = prev_look
    scene.render.image_settings.file_format = prev_fmt
    scene.render.image_settings.color_mode = prev_cm
    scene.render.image_settings.quality = prev_q


# ---------------------------------------------------------------------------
# 8. Main
# ---------------------------------------------------------------------------
def main():
    arm_p1, arm_p2, mesh_p1, mesh_p2 = build_scene()
    metrics = measure_metrics(arm_p1, arm_p2)

    with open(os.path.join(OUT_DIR, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    print("MEASURED_METRICS:", json.dumps(metrics, indent=2))

    # Export GLB with NLA tracks enabled, then disable NLA for direct pose rendering
    arm_p1.animation_data.use_nla = True
    arm_p2.animation_data.use_nla = True
    glb_path = os.path.join(OUT_DIR, "grip-blockout.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        export_yup=True,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_merge_animation='NLA_TRACK',
        export_optimize_animation_size=False,
    )
    print("EXPORTED_GLB:", glb_path, "bytes:", os.path.getsize(glb_path))

    cam_obj = setup_render_studio()
    metrics["camera_registration"] = measure_camera_registration(arm_p1, arm_p2, cam_obj)
    with open(os.path.join(OUT_DIR, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    print("MEASURED_METRICS:", json.dumps(metrics, indent=2))

    blend_path = os.path.join(OUT_DIR, "grip-blockout.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("SAVED_BLEND:", blend_path)

    render_views(arm_p1, arm_p2, cam_obj)
    compose_comparisons()
    # Clean up any .blend1 backup files
    blend1 = blend_path + "1"
    if os.path.exists(blend1):
        os.remove(blend1)
    print("RENDERS_DONE")

    # Round-trip verify GLB
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    imp_arms = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    imp_acts = sorted([a.name for a in bpy.data.actions])
    print("GLB_VERIFY_ARMATURES:", len(imp_arms), [list(a.data.bones.keys()) == BONE_NAMES for a in imp_arms])
    print("GLB_VERIFY_ACTIONS:", imp_acts)


if __name__ == "__main__":
    main()
