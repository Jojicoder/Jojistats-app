"""Decide a new player's permanent facial traits. Plain Python: no Blender needed.

Reads [{"team", "name"}] on stdin and writes one trait set per player. The result is stored in
data/jbl/players.json, so changing these rules later only affects players registered afterwards.
"""

import json
import random
import sys

# Original Brooklyn designs. The position in this list selects the underlying head shape.
# Name, seed, skin, hair, eyes, width, length, nose, eye opening, smile, tilt, beard, hair style, yaw.
specs = [
    (
        "Chris Webb",
        104,
        "d09873",
        "492c24",
        "5e8292",
        1.06,
        1.02,
        1.05,
        0.99,
        0.02,
        0.025,
        "full",
        "short",
        -0.105,
    ),
    (
        "Devon Harris",
        228,
        "90513b",
        "201917",
        "633924",
        0.96,
        1.02,
        1.24,
        1.0,
        0.092,
        0.023,
        "goatee",
        "curls",
        0.105,
    ),
    (
        "Felix Mora",
        302,
        "bf7951",
        "291d1d",
        "915128",
        0.93,
        0.94,
        0.92,
        1.05,
        0.08,
        -0.015,
        "clean",
        "waves",
        -0.04,
    ),
    (
        "Kai Tanaka",
        401,
        "da996b",
        "1e1920",
        "513126",
        1.02,
        0.97,
        0.94,
        0.81,
        0.048,
        0.046,
        "clean",
        "straight",
        0.09,
    ),
    (
        "Cole Maddox",
        507,
        "e6aa86",
        "9b4827",
        "5c7661",
        0.96,
        1.075,
        1.02,
        0.96,
        0.028,
        -0.025,
        "stache",
        "waves",
        -0.12,
    ),
    ("Sal Reyes", 625, "975638", "271c1b", "553829", 1.095, 1, 1.17, 0.92, 0.015, 0.03, "beard", "short", 0.137),
]


def profile(team, name):
    # Keep the original six designs. The simulation uses team and name as its player key.
    if team == "Brooklyn Hammers":
        for i, spec in enumerate(specs):
            if name == spec[0]:
                return i, spec
    seed = team + ":" + name
    r = random.Random(seed)
    pick = r.choice
    u = r.uniform
    idx = r.randrange(6)
    skin = pick(
        [
            "f0bd99",
            "e9ad86",
            "d99e77",
            "cc8b60",
            "c37a50",
            "b97957",
            "ad6744",
            "96543d",
            "834431",
            "703e2e",
            "643629",
        ]
    )
    hair = pick(
        [
            "1d171b",
            "271918",
            "271a18",
            "201917",
            "33221c",
            "492c24",
            "613223",
            "8c4623",
            "713616",
            "b17e49",
            "46312a",
        ]
    )
    eye = pick(
        ["523329", "562f17", "704122", "3f281c", "6b4426", "4b2919", "80623b", "47728c", "556938", "647c84"]
    )
    beard = pick(["clean", "clean", "clean", "stache", "goatee", "beard", "full"])
    style = pick(["short", "short", "straight", "waves", "curls"])
    return idx, (
        name,
        seed,
        skin,
        hair,
        eye,
        u(0.919, 1.094),
        u(0.918, 1.068),
        u(0.82, 1.21),
        u(0.805, 1.13),
        u(0.059, 0.115) if idx in (1, 2) else u(-0.005, 0.061),
        u(-0.028, 0.058),
        beard,
        style,
        u(-0.143, 0.143),
    )


# Lower-face proportions, independent of the fitted cap. Each row gives the
# widths at chin, mandible, jaw, lower cheek and cheekbone, then chin length.
SHAPES = [
    (0.34, 0.565, 0.745, 0.765, 0.774, 1.06),  # boxy
    (0.165, 0.305, 0.47, 0.58, 0.758, 0.93),  # heart
    (0.29, 0.515, 0.71, 0.806, 0.829, 0.85),  # round
    (0.19, 0.365, 0.55, 0.632, 0.71, 1.16),  # oblong
    (0.235, 0.42, 0.56, 0.641, 0.821, 1.02),  # high cheekbones
    (0.33, 0.524, 0.69, 0.74, 0.715, 1.13),  # long square jaw
    (0.18, 0.36, 0.633, 0.72, 0.75, 0.86),  # short tapered
    (0.255, 0.444, 0.633, 0.698, 0.755, 1),  # oval
    (0.32, 0.57, 0.757, 0.782, 0.745, 0.89),  # wide chin
    (0.204, 0.33, 0.49, 0.62, 0.72, 1.08),  # narrow
]


# Skin from light to deep, in three groups that share believable hair and eye colours.
SKIN_GROUPS = [
    ["f6cfae", "f0bd99", "e9ad86", "d99e77"],
    ["c98f66", "b97957", "a86a48"],
    ["96543d", "7d4632", "653a2a", "4f2c21"],
]
BLACK, DARK, BROWN, CHESTNUT = "1d171b", "271a18", "492c24", "613223"
AUBURN, GINGER, SANDY, BLOND, PLATINUM, ASH, SOOT = "8c4623", "b5532a", "b17e49", "d9b469", "ead9a8", "6e6258", "34302f"
HAIR = [  # weights per skin group
    {BLACK: 10, DARK: 12, BROWN: 22, CHESTNUT: 16, AUBURN: 9, GINGER: 6, SANDY: 12, BLOND: 7, PLATINUM: 1, ASH: 3, SOOT: 6},
    {BLACK: 30, DARK: 26, BROWN: 20, CHESTNUT: 10, AUBURN: 4, SANDY: 3, BLOND: 1, SOOT: 8},
    {BLACK: 46, DARK: 30, BROWN: 9, SOOT: 14, BLOND: 1},
]
STYLE = [
    {"short": 32, "straight": 16, "waves": 14, "flow": 10, "buzz": 10, "curls": 9, "long": 8, "afro": 1},
    {"short": 32, "straight": 12, "waves": 14, "flow": 6, "buzz": 14, "curls": 13, "long": 4, "locks": 3, "afro": 2},
    {"short": 28, "buzz": 26, "curls": 17, "locks": 18, "afro": 11},
]
# About half the league has no facial hair at all; the showy shapes stay rare.
BEARD = {"clean": 48, "stubble": 13, "goatee": 10, "stache": 8, "full": 8, "chinstrap": 5, "patch": 4,
         "long": 1.8, "mutton": 1, "handlebar": 0.7, "horseshoe": 0.5}
EYES = ["523329", "562f17", "704122", "3f281c", "6b4426", "4b2919", "80623b", "47728c", "556938", "647c84"]


def mix(face):
    """Gives a player their skin, hair and beard. Uses its own stream, so the facial shape is untouched."""
    r = random.Random(f"mix:{face['seed']}")

    def pick(weights):
        return r.choices(list(weights), list(weights.values()))[0]

    group = r.choices([0, 1, 2], [45, 28, 27])[0]
    beard = pick(BEARD)
    style = pick(STYLE[group])
    hair = pick(HAIR[group])
    f = dict(face, skin=r.choice(SKIN_GROUPS[group]), hair=hair, style=style, beard=beard, beard_colour=None)
    f["eye"] = r.choice(EYES if group == 0 else EYES[:7])
    if group == 0 and beard != "clean" and hair in (BROWN, CHESTNUT, SANDY) and r.random() < 0.2:
        f["beard_colour"] = GINGER
    f["bulk"] = {"full": round(r.uniform(0.033, 0.1), 3), "goatee": round(r.uniform(0.033, 0.11), 3),
                 "chinstrap": 0.027, "long": 0.12}.get(beard)
    f["locks"] = None
    if style == "locks":
        f["locks"] = [[[r.uniform(-1.23, -0.73), r.uniform(0.038, 0.068)] for _ in range(8)] for _ in range(2)]
    return f


def aging_traits(seed):
    """How this person ages. Fixed for life, so no two players grow old the same way."""
    r = random.Random(f"aging:{seed}")
    return {
        "grey": round(r.uniform(0.35, 1.4), 3),
        "lines": round(r.uniform(0.7, 1.35), 3),
        "early_beard": r.random() < 0.3,
    }


# Age stages match AGE_STAGES in src/components/jbl/portraitPath.ts. Stage 2 (26-30) is the base face.
def aged(face, stage):
    """The same person at another age: a copy of the stored traits with that stage's changes."""
    f = dict(face, grey=0.0, lines=0.0, jaw_scale=1.0)
    person = face["aging"]
    if stage == 0:
        f.update(op=f["op"] * 1.07, brow_width=f["brow_width"] * 0.8, nose=f["nose"] * 0.92,
                 length=f["length"] * 0.965, chin_z=f["chin_z"] + 0.035, jaw_scale=0.945)
        if f["beard"] != "clean":
            f["beard"] = "goatee" if person["early_beard"] and f["beard"] in ("full", "long", "goatee") else "clean"
            f["bulk"] = 0.02 if f["beard"] == "goatee" else None
    elif stage == 1:
        f.update(op=f["op"] * 1.025, brow_width=f["brow_width"] * 0.91,
                 length=f["length"] * 0.985, jaw_scale=0.975)
        if f["bulk"]:
            f["bulk"] *= 0.6
    elif stage >= 3:
        step = stage - 3  # 31-34, 35-38, 39+
        f.update(
            grey=min(0.92, (0.22, 0.55, 0.8)[step] * person["grey"]),
            lines=(0.95, 1.4, 1.8)[step] * person["lines"],
            op=f["op"] * (0.97, 0.93, 0.88)[step],
            cheek=f["cheek"] * (0.85, 0.65, 0.5)[step],
            jaw_scale=(1.012, 1.022, 1.03)[step],
        )
    return f


def sample_face(team, name):
    idx, spec = profile(team, name)
    _, seed, skin, hair, eye, width, length, nose, op, smile, tilt, beard, style, turn = spec
    # Keep the original coloring and use a separate stream for anatomy.
    traits = random.Random(f"anatomy:{seed}")
    u = traits.uniform
    shape = traits.randrange(len(SHAPES))
    if isinstance(seed, int):
        shape = [0, 3, 1, 8, 9, 2][idx]
    height = SHAPES[shape][-1]
    width = 0.865 + 0.264 * (width - 0.919) / 0.175
    length = 0.986 + 0.24 * (length - 1)
    chin_z = 1.2 * (1 - height)
    eye_z = u(-0.064, 0.052)
    nose_z = chin_z * 0.28 + u(-0.075, 0.074)
    lip_z = chin_z * 0.50 + u(-0.036, 0.036)
    spacing = u(0.265, 0.388)
    eye_width = min(u(0.147, 0.235), spacing - 0.081)
    op = u(0.72, 1.17)
    tilt = u(-0.049, 0.076)
    iris_size = min(u(0.93, 1.18), eye_width / 0.161)
    lid_curve = u(0.50, 1.21)
    brow_width = u(0.027, 0.064)
    brow_slope = u(-0.062, 0.093)
    brow_arc = u(0.009, 0.102)
    brow_height = min(0.257, 0.114 * op + u(0.069, 0.119))
    socket, brow_bone, cheek = u(0.044, 0.115), u(0.04, 0.126), u(0.023, 0.119)
    nose, bridge, tip = u(0.69, 1.45), u(0.088, 0.202), u(0.135, 0.289)
    mouth_width = u(0.238, 0.391)
    lip_size = u(0.58, 1.38)
    grin = traits.random() < 0.31
    smile = u(0.066, 0.113) if grin else u(-0.028, 0.078)
    gap = u(0.045, 0.104) if grin else 0
    smirk = u(-0.03, 0.03)
    head_angle = u(-0.062, 0.062)
    eyewear = traits.random() < 0.12
    eye_black = not eyewear and traits.random() < 0.18
    if beard == "beard":
        beard = traits.choice(["chinstrap", "patch", "beard"])
    if style == "straight":
        style = traits.choice(["straight", "flow", "locks"])
    if isinstance(seed, int):
        eyewear, eye_black = idx == 4, idx == 2
        if idx in (1, 2):
            smile, gap = 0.11, 0.086
        if idx == 3:
            op, tilt, style = 0.80, 0.046, "short"
        if idx == 2:
            op, tilt, brow_slope, spacing = 1.04, 0.007, 0.02, 0.34
        if idx == 0:
            brow_width, smile, gap = 0.063, -0.018, 0
        if idx == 1:
            style = "locks"

    turn *= 2.12
    bulk = None
    if beard in ["full", "beard", "goatee", "chinstrap"]:
        bulk = 0.027 if beard == "chinstrap" else u(0.033, 0.12)
    locks = None
    if style == "locks":
        locks = [[[traits.uniform(-1.23, -0.73), traits.uniform(0.038, 0.068)] for _ in range(8)] for _ in range(2)]
    return mix({
        "seed": seed,
        "idx": idx,
        "skin": skin,
        "hair": hair,
        "eye": eye,
        "width": width,
        "length": length,
        "nose": nose,
        "op": op,
        "smile": smile,
        "tilt": tilt,
        "beard": beard,
        "style": style,
        "turn": turn,
        "eye_z": eye_z,
        "nose_z": nose_z,
        "lip_z": lip_z,
        "chin_z": chin_z,
        "spacing": spacing,
        "eye_width": eye_width,
        "iris_size": iris_size,
        "lid_curve": lid_curve,
        "brow_width": brow_width,
        "brow_slope": brow_slope,
        "brow_arc": brow_arc,
        "brow_height": brow_height,
        "socket": socket,
        "brow_bone": brow_bone,
        "cheek": cheek,
        "bridge": bridge,
        "tip": tip,
        "mouth_width": mouth_width,
        "lip_size": lip_size,
        "gap": gap,
        "smirk": smirk,
        "head_angle": head_angle,
        "eyewear": eyewear,
        "eye_black": eye_black,
        "shape": shape,
        "bulk": bulk,
        "locks": locks,
        "aging": aging_traits(seed),
    })


if __name__ == "__main__":
    json.dump([sample_face(p["team"], p["name"]) for p in json.load(sys.stdin)], sys.stdout)
