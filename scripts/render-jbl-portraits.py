"""Render JBL portraits with Python 3.13, bpy 5.2 and Pillow. Invoked by build-jbl-portraits.mjs from the repo root."""

# Geometry callbacks are evaluated synchronously by grid() and stroke() inside each loop.
# ruff: noqa: B023
import json
import random
import sys
import tempfile
from math import cos, exp, pi, sin, sqrt
from pathlib import Path

import bpy as b
from mathutils import Vector
from PIL import Image

from jbl_face import SHAPES, aged

D = Path("public/jbl/portraits")
D.mkdir(parents=True, exist_ok=True)
def rgb(h):
    return tuple(((int(h[k : k + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for k in (0, 2, 4))


def mat(h, fac=1, rough=0.58, texture=0):
    a = b.data.materials.new(h)
    a.use_nodes = True
    tree = a.node_tree
    p = tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*(c * fac for c in rgb(h)), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Specular IOR Level"].default_value = 0.26
    if texture:
        n = tree.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = texture
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.2
        bump.inputs["Distance"].default_value = 0.012
        tree.links.new(n.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs[0], p.inputs["Normal"])
    return a


def shape_point(p):
    # Map every feature through the same landmarks so the lips, beard and
    # nostrils stay attached to the sculpt as facial proportions change.
    x, y, z = p
    if z >= 0.36:
        return p
    if z > 0:
        delta = eye_z * (1 - z / 0.36)
    elif z > -0.4:
        delta = eye_z + (nose_z - eye_z) * (-z / 0.4)
    elif z > -0.65:
        delta = nose_z + (lip_z - nose_z) * ((-z - 0.4) / 0.25)
    else:
        delta = lip_z + (chin_z - lip_z) * ((-z - 0.65) / 0.55)
    return x, y, z + delta


def add(o, a, head=True):
    o.data.materials.append(a)
    if head:
        o.parent = root
    return o


def mesh(name, vs, fs, a, head=True):
    d = b.data.meshes.new(name)
    d.from_pydata([shape_point(p) for p in vs] if head else vs, [], fs)
    d.update()
    o = b.data.objects.new(name, d)
    sc.collection.objects.link(o)
    for f in d.polygons:
        f.use_smooth = True
    return add(o, a, head)


def grid(fn, u, v, a, head=True, wrap=False, name="surface"):
    n = u if wrap else u + 1
    vs = [fn(i / u, j / v) for j in range(v + 1) for i in range(n)]
    fs = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(v)
        for i in range(u)
    ]
    return mesh(name, vs, fs, a, head)


def ball(loc, scale, a, rot=(0, 0, 0), head=True, seg=28):
    o = b.data.objects.new("detail", spheres[seg].copy())
    sc.collection.objects.link(o)
    o.location = shape_point(loc) if head else loc
    o.scale = scale
    o.rotation_euler = rot
    return add(o, a, head)


def line(pts, r, a, head=True, radii=None):
    d = b.data.curves.new("seam", "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = 2
    d.use_fill_caps = True
    s = d.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        s.points[i].co = (*(shape_point(p) if head else p), 1)
        if radii:
            s.points[i].radius = radii[i]
    o = b.data.objects.new("stroke", d)
    sc.collection.objects.link(o)
    return add(o, a, head)


def stroke(fn, r, a, n=36, taper=0.0, head=True):
    line(
        [fn(i / n) for i in range(n + 1)], r, a, head, [max(0.025, sin(pi * i / n)) ** taper for i in range(n + 1)]
    )


def interp(rows, z):
    # Catmull-style cubic Hermite interpolation on nonuniform ring spacing
    if z <= rows[0][0]:
        return rows[0][1:]
    if z >= rows[-1][0]:
        return rows[-1][1:]
    for i in range(len(rows) - 1):
        l, r = rows[i : i + 2]
        if z <= r[0]:
            break
    p, q = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 2)]
    h = r[0] - l[0]
    t = (z - l[0]) / h
    return tuple(
        l[k]
        + (r[k] - l[k]) * t * t * (3 - 2 * t)
        + h * t * (1 - t) * ((1 - t) * (r[k] - p[k]) / (r[0] - p[0]) - t * (q[k] - l[k]) / (q[0] - l[0]))
        for k in range(1, len(l))
    )


def g(x, z, c, d, w, h):
    return exp(-(((x - c) / w) ** 2) - ((z - d) / h) ** 2)


def relief(x, z):
    x = abs(x)
    return (
        socket * g(x, z, spacing, 0, eye_width, 0.136)
        - brow_bone * g(x, z, spacing, 0.17, 0.23, 0.093)
        - cheek * g(x, z, cheek_center, -0.238, 0.21, 0.19)
        + hollow * g(x, z, 0.52, -0.56, 0.156, 0.21)
        + cleft * g(x, z, 0, -1.056, 0.048, 0.09)
        + (0.062 * g(x, z, dimple, -0.564, 0.053, 0.063) if dimple else 0)
        - 0.042 * g(x, z, 0, -0.565, 0.34, 0.21)
        - chin_depth * g(x, z, 0, -0.977, 0.26, 0.133)
        + 0.028 * g(x, z, 0, -0.79, 0.22, 0.05)
        - bridge * g(x, z, 0, -0.106, 0.105 * nose, 0.285)
        - tip * g(x, z, 0, tip_height, tip_width * nose, 0.121)
        - 0.112 * g(x, z, 0.137 * nostril, -0.354, 0.075, 0.068)
        - 0.036 * g(x, z, 0, -0.385, 0.041, 0.049)
        + 0.026 * g(x, z, 0.092 * nostril, -0.395, 0.042, 0.024)
        - 0.016 * g(x, z, 0.04, -0.482, 0.021, 0.068)
        + 0.016 * g(x, z, 0.293, -0.588, 0.034, 0.048)
    )


def face(x, z):
    w, d, y = interp(rows, z)
    k = sqrt(max(0, 1 - (x / w) ** 2))
    return y - d * k + relief(x, z) * k


def ring(t, z):
    w, d, y = interp(rows, z)
    x = w * sin(t)
    return x, y - d * cos(t) + relief(x, z) * max(0, cos(t)), z


def xy(x, z, off=0.0):
    return x, face(x, z) - off, z


def render(job, stage, res=192):
    global root, sc, rows, nose, spheres
    # Every trait comes from the player registry, so a face never depends on the player's current club.
    stage_no = job.get("stage", 2)
    face_traits = aged(job["face"], stage_no)
    global eye_z, nose_z, lip_z, chin_z, socket, brow_bone, cheek, bridge, tip, spacing, eye_width
    seed = face_traits["seed"]
    idx = face_traits["idx"]
    skin = face_traits["skin"]
    hair = face_traits["hair"]
    eye = face_traits["eye"]
    width = face_traits["width"]
    length = face_traits["length"]
    nose = face_traits["nose"]
    op = face_traits["op"]
    smile = face_traits["smile"]
    tilt = face_traits["tilt"]
    beard = face_traits["beard"]
    style = face_traits["style"]
    turn = face_traits["turn"]
    eye_z = face_traits["eye_z"]
    nose_z = face_traits["nose_z"]
    lip_z = face_traits["lip_z"]
    chin_z = face_traits["chin_z"]
    spacing = face_traits["spacing"]
    eye_width = face_traits["eye_width"]
    iris_size = face_traits["iris_size"]
    lid_curve = face_traits["lid_curve"]
    brow_width = face_traits["brow_width"]
    brow_slope = face_traits["brow_slope"]
    brow_arc = face_traits["brow_arc"]
    brow_height = face_traits["brow_height"]
    socket = face_traits["socket"]
    brow_bone = face_traits["brow_bone"]
    cheek = face_traits["cheek"]
    bridge = face_traits["bridge"]
    tip = face_traits["tip"]
    mouth_width = face_traits["mouth_width"]
    lip_size = face_traits["lip_size"]
    gap = face_traits["gap"]
    smirk = face_traits["smirk"]
    head_angle = face_traits["head_angle"]
    eyewear = face_traits["eyewear"]
    eye_black = face_traits["eye_black"]
    shape = face_traits["shape"]
    chin, mandible, jaw, lower_cheek, zygoma, _ = SHAPES[shape]
    # Stable secondary proportions, independent of age, hairstyle and team.
    global cheek_center, hollow, cleft, chin_depth, tip_height, tip_width, nostril, dimple
    details = random.Random(f"features:{seed}")
    u = details.uniform
    # Overall silhouette reads best at thumbnail size, so it gets the widest range.
    width *= u(0.92, 1.08)
    length *= u(0.945, 1.055)
    angle = u(-1, 1)
    chin *= 1 + 0.2 * angle
    mandible *= 1 + 0.09 * angle
    jaw = min(0.794, jaw + u(-0.04, 0.05))
    lower_cheek += u(-0.035, 0.034)
    # Keep the outline widening steadily from chin to cheek so it never pinches into lumps.
    mandible = max(chin + 0.1, min(mandible, jaw - 0.1))
    lower_cheek = max(lower_cheek, jaw + 0.012)
    zygoma += u(-0.032, 0.037)
    cheek_center = u(0.35, 0.50)
    hollow = u(-0.035, 0.042)
    chin_depth = u(0.009, 0.122)
    cleft = details.choice([0, 0, 0, 0.054])
    tip_height = u(-0.337, -0.254)
    tip_width = u(0.093, 0.175)
    nostril = min(1.52, nose * u(0.84, 1.23))
    bridge *= u(0.73, 1.32)
    tip *= u(0.88, 1.26)
    eye_width = min(spacing - 0.074, eye_width * u(0.90, 1.11))
    op = max(0.69, min(1.23, op * u(0.82, 1.17)))
    lid_curve = max(0.45, lid_curve * u(0.75, 1.45))
    fold_height = details.choice([0, 0, 0.046, 0.064])
    brow_peak = u(0.44, 0.76)
    raised = u(-0.037, 0.037)
    brow_span = u(0.375, 0.497)
    brow_width *= u(0.72, 1.36)
    spacing = max(eye_width + 0.074, spacing * u(0.92, 1.08))
    eye_z += u(-0.035, 0.035)
    frame_shape = u(0.55, 1.15)
    lip_size = min(1.5, lip_size * u(0.74, 1.24))
    mouth_width = min(0.41, mouth_width * u(0.87, 1.13))
    if gap:
        smile = u(0.047, 0.123)
        gap *= u(0.54, 1.14)
        op *= 0.94
    else:
        smile = u(-0.024, 0.094)
    smirk = u(-0.039, 0.039)
    dimple = mouth_width + 0.043 if smile > 0.053 else 0
    moustache_width = u(0.74, 1.15)
    moustache_drop = u(0.015, 0.073)
    beard_edge = u(-0.072, 0.096)
    beard_length = u(0.72, 1.32)
    stubble = beard == "stubble"
    beard_colour = face_traits.get("beard_colour")
    if beard == "long":
        beard, beard_length = "full", 1.5
    jaw_scale = face_traits["jaw_scale"]
    mandible, jaw, lower_cheek = mandible * jaw_scale, jaw * jaw_scale, lower_cheek * jaw_scale
    grey, lines = face_traits["grey"], face_traits["lines"]
    # Hair and freckle detail is scattered from the same stored seed.
    rng = random.Random(seed)
    b.ops.wm.read_factory_settings(use_empty=True)
    sc = b.context.scene
    root = b.data.objects.new("Head", None)
    sc.collection.objects.link(root)
    root.rotation_euler[2] = turn
    root.rotation_euler[1] = head_angle
    root.scale = (width, 1, length)
    spheres = {}
    for n in (12, 28, 48):
        b.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=n // 2)
        o = b.context.object
        spheres[n] = o.data
        for f in o.data.polygons:
            f.use_smooth = True
        b.data.objects.remove(o, do_unlink=True)
    sk = mat(skin, texture=125)
    shade = mat(skin, 0.74)
    crease = mat(skin, 0.44)
    dark = mat("30171a", 0.55)
    def greyed(amount):
        return "".join(f"{round(int(hair[k : k + 2], 16) * (1 - amount) + 205 * amount):02x}" for k in (0, 2, 4))

    h = mat(greyed(grey), 0.8, texture=90)
    hi = mat(greyed(min(1, grey * 1.25)), 1.2)
    brow = mat(greyed(grey * 0.65), 0.59)
    iris = mat(eye, 1, 0.34)
    ink = mat("120f15")
    white = mat("fff3df", 0.92, 0.32)
    glint = mat("ffffff", 2)
    primary, secondary, accent = job["colors"]
    if job["team"] == "Brooklyn Hammers":
        primary, secondary, accent = "1941a3", "10204d", "ffbb19"
    blue = mat(primary, texture=170)
    navy = mat(secondary, texture=132)
    gold = mat(accent, texture=140)
    seam = mat(primary, 0.56)
    cream = mat("ffedc3")

    rows = [
        (-1.2, 0.018, 0.02, -0.31),
        (-1.157, chin, 0.31, -0.28),
        (-1.068, mandible, 0.51, -0.168),
        (-0.866, jaw, 0.68, -0.036),
        (-0.603, lower_cheek, 0.771, 0.01),
        (-0.32, zygoma, 0.82, 0.048),
        (-0.1, 0.78, 0.867, 0.078),
        (0.205, 0.767, 0.9, 0.081),
        (0.5, 0.8, 0.92, 0.105),
        (0.82, 0.705, 0.79, 0.117),
        (1.1, 0.12, 0.15, 0.1),
    ]
    grid(lambda u, v: ring((u - 0.5) * 2 * pi, -1.20 + 2.3 * v), 124, 104, sk, wrap=True, name="sculpt")
    for s in [-1, 1]:
        ball((s * 0.768, -0.016, -0.235), (0.163, 0.115, 0.294), sk, (0, s * 0.28, 0))
        ball((s * 0.805, -0.104, -0.218), (0.09, 0.04, 0.185), shade, (0, s * 0.25, 0))
        stroke(lambda t: (s * (0.8 + 0.065 * sin(t * pi)), -0.152, -0.319 + 0.26 * t), 0.021, sk, 20, 0.6)
        ball((s * 0.758, -0.142, -0.269), (0.052, 0.043, 0.075), sk)
        ball(xy(s * 0.102 * nostril, -0.394, 0.002), (0.043 * nostril, 0.012, 0.019), dark, (0.44, s * 0.17, s * 0.26))

        # Conforming almond-shaped eye and eyelid rims
        def lid(t, v):
            k = 2 * t - 1
            x = s * (spacing + eye_width * k)
            y = max(0, 1 - k * k) ** lid_curve
            z = 0.003 + tilt * k * 0.46 + y * op * (-0.067 + 0.165 * v)
            return xy(x, z, 0.014 + 0.079 * y * (0.64 + 0.36 * 4 * v * (1 - v)))

        grid(lid, 52, 14, white)

        def eyePoint(x, z, offset):
            k = (abs(x) - spacing) / eye_width
            t = (k + 1) / 2
            y = max(0.001, 1 - k * k) ** lid_curve
            v = (z - 0.003 - tilt * k * 0.46 + 0.067 * y * op) / (0.165 * y * op)
            X, Y, Z = lid(t, max(0, min(1, v)))
            return X, Y - offset, Z

        cx = s * (spacing - 0.012) - turn * 0.124
        for rad, a, off in [(0.098, ink, 0.002), (0.088, iris, 0.004), (0.049, ink, 0.006)]:
            rad = min(rad * iris_size, eye_width - abs(turn) * 0.124 - 0.014)

            def disc(t, v):
                x = cx + cos(t * 2 * pi) * v * rad
                z = 0.016 + sin(t * 2 * pi) * v * rad
                k = (abs(x) - spacing) / eye_width
                y = max(0.001, 1 - k * k) ** lid_curve
                z = max(0.003 + tilt * k * 0.46 - 0.067 * y * op, min(0.003 + tilt * k * 0.46 + 0.098 * y * op, z))
                return eyePoint(x, z, off)

            grid(disc, 48, 12, a, wrap=True)
        for dx, dz, r in [(-0.029, 0.045, 0.015), (0.036, -0.008, 0.006)]:
            ball(eyePoint(cx + dx, dz, 0.009), (r, r * 0.48, r), glint, seg=12)
        for side in (0, 1):

            def rim(t):
                x, y, z = lid(t, side)
                return x, y + 0.008, z + (0.018 if side else -0.014)

            stroke(rim, 0.031 if side else 0.021, sk, 36, 0.48)
        stroke(lambda t: lid(t, 1), 0.012, brow, 36, 0.5)
        stroke(lambda t: lid(t, 0), 0.005, crease, 36, 0.5)

        if fold_height:
            def fold_line(t):
                x, _, z = lid(0.08 + 0.84 * t, 1)
                return xy(x, z + fold_height, 0.006)

            stroke(fold_line, 0.009, crease, 32, 0.6)

        def arch(t):
            x = s * (spacing + (t - 0.45) * brow_span)
            arc = t / brow_peak if t < brow_peak else (1 - t) / (1 - brow_peak)
            z = brow_height + s * raised + brow_arc * sin(arc * pi / 2) + brow_slope * (t - 0.45)
            return xy(x, z, 0.009)

        stroke(arch, brow_width, brow, 48, 0.4)
        for i in range(14):
            x, _, z = arch((i + 1) / 16)
            stroke(
                lambda t: xy(x + s * 0.043 * t, z + 1.1 * brow_width * (t - 0.4) * sin(pi * (i + 1) / 16), 0.016),
                0.006,
                h,
                6,
                0.5,
            )
        if eye_black:
            grid(
                lambda t, v: xy(s * (spacing - 0.136 + 0.323 * t), -0.163 + 0.047 * t - 0.065 * v, 0.007),
                32,
                5,
                ink,
            )
        if eyewear:

            def frame(t):
                a = 2 * pi * t
                x = spacing + 0.254 * cos(a) * (1 + (1 - frame_shape) * sin(a) ** 2)
                return s * x, -0.995 + 0.38 * x * x, 0.152 * sin(a) * (0.98 + (1 - frame_shape) * cos(a) ** 2)

            stroke(frame, 0.021, ink, 72)
            line([frame(0), (s * 0.731, -0.619, 0.03), (s * 0.79, -0.035, 0.049)], 0.022, ink)
    if eyewear:
        stroke(lambda t: ((2 * t - 1) * (spacing - 0.252), -1.004, 0.048 * sin(pi * t)), 0.02, ink)
    if lines:
        # Under-eye and smile lines first, then crow's feet and a frown from the mid thirties.
        fold = mat(skin, 0.48)
        for s in [-1, 1]:
            stroke(lambda t: xy(s * (spacing + eye_width * (1.7 * t - 0.85)), -0.108 - 0.026 * sin(pi * t), 0.006),
                   0.008 * lines, fold, 24, 0.7)
            stroke(lambda t: xy(s * (0.17 * nose + t * (mouth_width + 0.075 - 0.17 * nose)),
                                -0.40 - 0.27 * t + 0.05 * sin(pi * t), 0.007), 0.008 * lines, fold, 30, 0.6)
            if stage_no >= 4:
                for k in (-1, 0, 1):
                    stroke(lambda t: xy(s * (spacing + eye_width + 0.025 + 0.085 * t), 0.012 + k * (0.022 + 0.045 * t),
                                        0.008), 0.0065 * lines, fold, 12, 0.6)
                stroke(lambda t: xy(s * (0.04 + 0.012 * t), 0.09 + 0.12 * t, 0.009), 0.0075 * lines, fold, 14, 0.6)
    # Mouth and facial hair
    lip = mat(skin, 0.66)
    lower = mat(skin, 0.89)
    for a, f in [(lip, 0.47), (lower, 0.28)]:
        p = a.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
        c = p.default_value
        p.default_value = (c[0], c[1] * (1 - f), c[2] * (1 - f * 0.52), 1)
    mw = mouth_width

    def mouth(t):
        k = t * 2 - 1
        return mw * k, -0.643 + smile * k * k + smirk * k + 0.008 * cos(2 * pi * k)

    if gap:

        def teeth(t, v):
            x, z = mouth(t)
            return xy(x, z + gap * sin(pi * t) ** 0.85 * (v - 0.63), 0.001 + 0.031 * sin(pi * t) ** 0.68)

        grid(teeth, 62, 10, white)
    for side in (-1, 1):

        def lips(t, v):
            x, z = mouth(t)
            f = sin(pi * t) ** 0.67
            z += gap * sin(pi * t) ** 0.85 * (0.37 if side > 0 else -0.63) + lip_size * v * f * side * (
                0.078 if side < 0 else 0.052 + 0.027 * exp(-(((abs(x) - 0.08) / 0.052) ** 2))
            )
            return xy(x, z, 0.003 + 0.041 * f * (1 - v * v + 0.37 * sin(pi * v)))

        grid(lips, 64, 12, lip if side > 0 else lower)

    def split(t):
        x, z = mouth(t)
        return xy(x, z, 0.006 + 0.044 * sin(pi * t) ** 0.67)

    if not gap:
        stroke(split, 0.009, dark, 48, 0.48)
    for s in [-1, 1]:
        ball(xy(mw * s, -0.635 + smile + s * smirk), (0.016, 0.01, 0.014), crease, seg=12)
        if beard in ("stache", "goatee", "full"):

            def moustache(t):
                x = s * (0.008 + t * mw * moustache_width)
                z = -0.515 - moustache_drop * t**2 + (smile - 0.036) * t**4 + smirk * s * t
                return xy(x, z, 0.043)

            stroke(moustache, 0.072 if beard == "stache" else 0.045, h, 48, 0.42)
            for i in range(26):
                x, _, z = moustache((i + 0.5) / 26)
                r = 0.065 * sin(pi * (i + 0.5) / 26) ** 0.4
                stroke(
                    lambda t: xy(x + t * s * 0.052, z + r * (0.87 - 1.87 * t), 0.078),
                    0.006,
                    hi if i % 3 == 0 else h,
                    6,
                    0.4,
                )
    if beard_colour and not grey:
        h, hi = mat(beard_colour, 0.8, texture=90), mat(beard_colour, 1.2)
    if beard == "mutton":
        for s in (-1, 1):

            def chop(u, v):
                t = s * (0.62 + 0.93 * u)
                top = -0.12 - 0.55 * (1 - u) ** 1.4
                x, y, z = ring(t, top * (1 - v) + (-1.08 + 0.1 * u) * v)
                return x + 0.04 * sin(t), y - 0.04 * cos(t), z

            grid(chop, 30, 30, h)
    if beard in ("handlebar", "horseshoe"):
        for s in (-1, 1):

            def bar(t):
                x = s * (0.01 + t * mw * 1.3)
                z = -0.51 - 0.1 * t**2 + (0.2 * t**6 if beard == "handlebar" else 0)
                return xy(x, z, 0.05)

            stroke(bar, 0.062, h, 48, 0.35)
            if beard == "horseshoe":
                stroke(lambda t: xy(s * (mw * 1.12 + 0.02 * t), -0.56 - 0.5 * t, 0.04), 0.052, h, 30, 0.25)
    if stubble:
        # Closely cropped shadow: short separate hairs, so no surface edge shows on the cheek.
        shadow = mat(skin, 0.2, rough=1)
        shadow.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value = 0
        dots = random.Random(f"stubble:{seed}")
        for _ in range(520):
            t = (dots.random() - 0.5) * 2.5
            top = -0.79 + 0.28 * abs(t) ** 1.65
            x, y, z = ring(t, top + dots.random() * (-1.15 + 0.15 * t**2 - top))
            x, y = x - 0.002 * sin(t), y + 0.002 * cos(t)
            ball((x, y, z), (0.0065, 0.0065, 0.0065), shadow, seg=12)
    if beard == "patch":
        grid(lambda t, v: xy((t - 0.5) * (0.20 - 0.12 * v), -0.79 - 0.17 * v, 0.012), 18, 12, h)
    if beard in ["full", "beard", "goatee", "chinstrap"]:
        go = beard == "goatee"
        bulk = face_traits["bulk"] * beard_length

        def fuzz(u, v):
            t = (u - 0.5) * (1.34 if go else 3.1) * (1 - 0.26 * v if go else 1 - 0.13 * v)
            z0 = (
                -0.862 + 0.086 * exp(-((t / 0.195) ** 2)) + (0.36 * abs(t) ** 1.55 if go else 0.30 * abs(t) ** 1.9)
            )
            z0 += beard_edge * sin(pi * u)
            if beard == "chinstrap":
                z0 = -1.04 + 0.27 * abs(t) ** 1.8
            z1 = -1.19 + 0.155 * abs(t) ** 2
            z = z0 * (1 - v) + z1 * v
            x, y, z = ring(t, z)
            d = (0.017 + bulk * v) * sin(pi * u) ** 0.28
            return x + sin(t) * d, y - cos(t) * d, z - d * v

        grid(fuzz, 92, 38, h)
        for i in range(145 if go else 345):
            u = rng.random()
            v = rng.random() * 0.84
            p = fuzz(u, v)
            stroke(lambda t: fuzz(u, v + 0.14 * t), 0.006, hi if i % 5 == 0 else h, 6, 0.48)
    if style == "curls":
        curls = random.Random(f"curls:{seed}")
        volume = curls.uniform(0.081, 0.167)
        frequency = curls.uniform(9, 16)
        length = 0.60 + 0.97 * curls.random() ** 1.55

    for s in (-1, 1):
        if style == "buzz":
            # Close crop: a thin patch halfway between the hair and skin colour, hugging the head.
            crop = mat("".join(f"{(int(hair[k:k + 2], 16) + int(skin[k:k + 2], 16)) // 2:02x}" for k in (0, 2, 4)),
                       0.8, rough=1, texture=140)
            ball((s * 0.71, 0.02, 0.19), (0.072, 0.39, 0.23), crop)
        else:
            ball((s * 0.714, 0.012, 0.21), (0.078, 0.41, 0.245), h)
            ball((s * 0.707, -0.276, 0.092), (0.063, 0.115, 0.245), h, (0.18, s * 0.1, 0))
        if style == "afro":
            puff = random.Random(f"afro:{seed}:{s}")
            for i in range(150):
                z = puff.uniform(-0.3, 0.38)
                out = 1 - ((z - 0.05) / 0.45) ** 2
                r = puff.uniform(0.09, 0.14)
                ball((s * (0.74 + puff.random() * 0.3 * out), puff.uniform(0.02, 0.42), z), (r, r, r),
                     hi if i % 9 == 0 else h, seg=12)
        if style in ("long", "flow", "waves"):
            # Follow the back half of the skull. Longer strands near the centre
            # fill the nape, while the shorter outer layers tuck behind the ears.
            fall = random.Random(f"nape:{seed}:{s}")
            drop, wave = {"long": (1.73, 0.016), "flow": (1.47, 0.045), "waves": (1.26, 0.032)}[style]
            steps = [i / 36 for i in range(37)]
            for k in range(24):
                f = k / 23
                angle = 1.54 * f
                phase = fall.uniform(0, 2 * pi)
                end = drop + 0.20 * f - 0.27 * (1 - f)**4 + fall.uniform(-0.061, 0.061)

                def strand(t):
                    bend = sin(pi * t)
                    radius = 0.70 + 0.112 * bend - 0.16 * t**3
                    radius += wave * sin(9 * t + 3 * f + phase * 0.25) + 0.013 * sin(13 * t + phase)
                    x = s * radius * cos(angle)
                    y = 0.104 + radius * sin(angle) + 0.11 * bend - 0.06 * t
                    return x, y, 0.43 - end * t

                line(
                    [strand(t) for t in steps],
                    fall.uniform(0.064, 0.089),
                    hi if k % 6 == 1 else h,
                    radii=[1.08 - 1.04 * t**7 for t in steps],
                )
            if style != "long" and idx in (2, 4):
                # Keep the freckle positions from the original eleven hair tufts.
                for _ in range(11):
                    rng.random()
        if style == "locks":
            # Start inside the crown, then sweep behind the ear before separating at the ends.
            locks = face_traits["locks"][(s + 1) // 2]
            for k, (end, radius) in enumerate(locks):
                f = k / (len(locks) - 1)

                def lock(t):
                    spread = min(1.0, t / 0.54)
                    spread = spread * spread * (3 - 2 * spread)
                    x = 0.68 - 0.09 * f + spread * (0.32 * f - 0.045)
                    x += 0.038 * sin(pi * t) + 0.027 * sin(7 * t + k) * spread - 0.045 * t**4
                    y = 0.15 + 0.32 * f + 0.095 * sin(pi * t) - 0.075 * t
                    return s * x, y, 0.44 + (end - 0.44) * t

                steps = [i / 40 for i in range(41)]
                line(
                    [lock(t) for t in steps],
                    radius,
                    h if k % 3 else hi,
                    radii=[1.36 - 0.36 * t - 0.90 * t**18 for t in steps],
                )
        if style == "straight":
            for i in range(11):
                size = rng.uniform(0.102, 0.145)
                z = 0.184 - i * 0.044
                ball(
                    (s * (0.73 + 0.02 * sin(i * 0.93)), 0.232, z),
                    (size, size * 1.35, size * 2),
                    h,
                    (0.34, s * 0.16, 0.1),
                )
        if style == "curls":
            # Sweep overlapping, tapered curls from under the cap towards the nape.
            # Both sides share the cut but have independent tips and wave phases.
            for k in range(24):
                depth = (k % 8) / 7
                layer = k // 8
                phase = curls.uniform(0, 2 * pi)
                drop = length * (0.72 + 0.28 * depth) * curls.uniform(0.87, 1.1)
                radius = curls.uniform(0.044, 0.066)

                def curl(t):
                    bend = frequency * drop * t + phase
                    sweep = sin(pi * t * 0.72)
                    x = 0.703 - 0.13 * depth**2 - layer * 0.054
                    x += (volume + 0.155 * depth) * sweep + 0.031 * sin(bend) - 0.030 * t**3
                    y = 0.05 + 0.48 * depth + 0.19 * t + 0.039 * cos(bend)
                    return s * x, y, 0.41 - drop * t + 0.019 * cos(bend)

                steps = [i / 32 for i in range(33)]
                line(
                    [curl(t) for t in steps],
                    radius,
                    hi if k % 5 == 0 else h,
                    radii=[1.18 - 1.15 * t**6 for t in steps],
                )
            # Preserve the freckles sampled after the old 11 tufts and 170 four-draw curls.
            if idx in (2, 4):
                for _ in range(11 + 170 * 4):
                    rng.random()
        if idx in (2, 4):
            for i in range(36):
                x = s * rng.uniform(0.17, 0.594)
                z = rng.uniform(-0.345, -0.164)
                r = rng.uniform(0.003, 0.009)
                ball(xy(x, z), (r, r, r), shade, seg=12)
    # Fitted crown, six seams and a curved bill.
    caprows = [
        (0.35, 0.818, 0.96, 0.061),
        (0.47, 0.844, 0.978, 0.055),
        (0.83, 0.814, 0.949, 0.058),
        (1.058, 0.718, 0.811, 0.09),
        (1.21, 0.522, 0.593, 0.1),
        (1.301, 0.285, 0.32, 0.104),
        (1.334, 0.003, 0.004, 0.104),
    ]

    def cap(t, z, d=0):
        w, l, y = interp(caprows, z)
        return (w + d) * sin(t), y - (l + d) * cos(t), z + 0.052 * cos(t) * (1.334 - z)

    grid(lambda u, v: cap(2 * pi * u, 0.35 + 0.984 * v), 116, 60, blue, wrap=True)
    for k in range(6):
        t = k * pi / 3
        stroke(lambda f: cap(t, 0.36 + 0.967 * f, 0.001), 0.006, seam)
        for a in [-1, 1]:
            stroke(lambda f: cap(t + a * 0.019, 0.37 + 0.924 * f, 0.002), 0.0026, blue)
        ball(cap(t + pi / 6, 1.10, 0.0), (0.019, 0.019, 0.019), navy, seg=12)
    ball((0, 0.104, 1.329), (0.085, 0.089, 0.043), blue)
    stroke(lambda t: cap(t * 2 * pi, 0.354), 0.013, seam, 100)

    def bill(u, v, d=0):
        k = 2 * u - 1
        f = sqrt(max(0, 1 - k * k))
        return 0.819 * k, -0.157 - (0.68 + 0.69 * v) * f**0.77, 0.456 - 0.146 * k * k - 0.017 * v + d

    grid(lambda u, v: bill(u, v), 96, 12, navy)
    grid(lambda u, v: bill(u, v, -0.056), 96, 12, navy)
    grid(lambda u, v: bill(u, 1, -0.056 * v), 96, 6, navy)
    stroke(lambda u: bill(u, 1, -0.028), 0.009, gold, 96)
    for j in range(5):
        stroke(lambda u: bill(u, 0.923 - j * 0.065, 0.002), 0.0025, seam, 84)
    logo = mat("ffffff")
    tree = logo.node_tree
    p = tree.nodes.get("Principled BSDF")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = b.data.images.load(str((Path("public/jbl/monograms") / (job["club"] + ".png")).resolve()))
    tree.links.new(tex.outputs["Color"], p.inputs["Base Color"])
    tree.links.new(tex.outputs["Alpha"], p.inputs["Alpha"])
    patch = grid(lambda u, v: cap((u - 0.5) * 0.718, 0.502 + 0.603 * v, 0.016), 48, 40, logo)
    uv = patch.data.uv_layers.new()
    for l in patch.data.loops:
        j, i = divmod(l.vertex_index, 49)
        uv.data[l.index].uv = (i / 48, j / 40)
    # Neck and layered V-neck jersey.
    ball((0, 0.11, -1.3), (0.48 * width, 0.535, 0.813), sk, head=False)
    body = [
        (-2.6, 1.92, 0.995, 0.08),
        (-2.23, 1.828, 0.897, 0.078),
        (-1.952, 1.66, 0.792, 0.066),
        (-1.72, 1.38, 0.688, 0.063),
        (-1.48, 0.796, 0.558, 0.07),
        (-1.385, 0.441, 0.44, 0.081),
    ]

    def shirt(t, z, d=0):
        w, l, y = interp(body, z)
        return (w + d) * sin(t), y - (l + d) * cos(t), z

    grid(lambda u, v: shirt(u * 2 * pi, -2.6 + 1.215 * v), 120, 60, blue, False, True)

    def collar(t, v):
        z = -1.424 - 0.507 * (1 - abs(t)) ** 1.65 - 0.139 * v
        x = t * (0.52 + 0.12 * v)
        w, l, y = interp(body, z)
        return x, y - l * sqrt(max(0, 1 - (x / w) ** 2)) - 0.028, z

    grid(
        lambda u, v: shirt((u - 0.5) * 1.53, -1.395 - (0.556 * (1 - abs(2 * u - 1)) ** 1.64 + 0.019) * v, 0.009),
        82,
        24,
        navy,
        False,
    )
    grid(lambda u, v: collar(2 * u - 1, v), 90, 10, navy, False)
    for v, a, r in [(1, gold, 0.013), (0.1, cream, 0.009)]:
        stroke(lambda t: collar(t * 2 - 1, v), r, a, 90, 0, False)
    for s in [-1, 1]:
        stroke(lambda t: shirt(s * (0.694 + 0.27 * t), -1.49 - 0.83 * t, 0.006), 0.009, seam, 36, 0, False)
        stroke(lambda t: shirt(s * 0.047, -2.03 - 0.49 * t, 0.012), 0.009, cream, 25, 0, False)
    ball(shirt(0, -2.153, 0.018), (0.042, 0.016, 0.042), cream, head=False)
    # Studio
    sc.world = b.data.worlds.new("Studio")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.36, 0.41, 0.56, 1)

    def point(o, target):
        o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()

    for loc, power, size, color in [
        ((-3.4, -4.2, 3.56), 456, 4, (1, 0.89, 0.79)),
        ((3.7, -3, 1), 244, 3.2, (0.68, 0.82, 1)),
        ((1.68, 1.7, 2.8), 598, 2.1, (0.74, 0.855, 1)),
        ((-2, 1.8, 0.45), 315, 2.3, (1, 0.8, 0.65)),
    ]:
        b.ops.object.light_add(type="AREA", location=loc)
        o = b.context.object
        point(o, (0, 0, 0))
        o.data.energy = power
        o.data.shape = "DISK"
        o.data.size = size
        o.data.color = color
    b.ops.object.camera_add(location=(0, -10, 0.14))
    cam = b.context.object
    point(cam, (0, 0, -0.237))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 3.52
    sc.camera = cam
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 12
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.resolution_x = res
    sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    dest = D / job["file"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    sc.render.filepath = str(stage)
    b.ops.render.render(write_still=True)
    with Image.open(stage) as im:
        im.save(dest.with_suffix(".tmp"), format="WEBP", quality=91)
    dest.with_suffix(".tmp").replace(dest)
    print("DONE", job["file"], flush=True)


if __name__ == "__main__":
    jobs = json.load(sys.stdin)
    with tempfile.TemporaryDirectory() as folder:
        for job in jobs:
            render(job, Path(folder) / "render.png")
