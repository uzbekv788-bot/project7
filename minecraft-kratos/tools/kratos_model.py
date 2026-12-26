"""The figure of Kratos, modelled and painted in one go.

He is not made of plain cuboids: limbs, body and head are lofts, rings of points joined by quads, and muscles are bumps
that move the surface and darken the hollows between them. The game reads the finished mesh (kratos_model.bin).
Sizes are in sixteenths of a block, y points down with the ground at 24, the front looks to -z, his right arm is at -x.
Run it from the folder of the mod: python3 tools/kratos_model.py      (PREVIEW=picture.png to have a look at him)
"""
import math
import os
import struct

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'resources', 'assets', 'kratos')
SHEET = 512
rng = np.random.default_rng(7)


def ramp(*colours):
    return np.array(colours, float)


SKIN = ramp((58, 50, 60), (92, 83, 93), (126, 117, 125), (157, 148, 152), (184, 176, 177), (206, 199, 197), (224, 219, 215), (238, 234, 229))
RED = ramp((46, 8, 12), (72, 13, 17), (98, 19, 21), (122, 26, 26), (144, 36, 33), (166, 50, 42))
GOLD = ramp((44, 25, 9), (82, 50, 17), (124, 80, 27), (166, 114, 40), (204, 151, 60), (235, 194, 98), (255, 234, 168))
BRONZE = ramp((32, 16, 10), (58, 30, 18), (92, 49, 27), (128, 71, 39), (164, 98, 55), (198, 132, 80), (228, 172, 118))
CLOTH = ramp((26, 6, 8), (46, 11, 12), (68, 17, 17), (92, 24, 22), (118, 34, 29))
LINEN = ramp((74, 70, 66), (108, 104, 97), (142, 138, 128), (174, 170, 158), (202, 198, 186), (224, 221, 210))
LEATHER = ramp((20, 11, 8), (38, 21, 15), (60, 34, 22), (84, 49, 31), (110, 66, 42), (136, 86, 56))
BLACK = ramp((9, 7, 8), (20, 16, 17), (34, 28, 29), (50, 42, 43))
SUN = np.array([-0.30, -0.80, -0.52]) / np.linalg.norm([-0.30, -0.80, -0.52])

bones = []  # name, parent, pivot, rotation
quads = []  # bone, four corners, four uvs, four normals
patches = []  # what has to go on the sheet: width, height, painter, and where to write the uvs


def bone(name, parent, pivot, rot=(0, 0, 0)):
    bones.append({'name': name, 'parent': parent, 'pivot': tuple(map(float, pivot)), 'rot': tuple(map(float, rot))})


# ------------------------------------------------------------------------------------------------ colours
def tone(palette, shade, fine=2):
    """Shade 0..1 along a palette, in steps so that it looks painted and not photographed, with a little dither at the borders."""
    steps = (len(palette) - 1) * fine
    value = np.clip(shade, 0, 1) * steps
    value = np.floor(value + 0.5 + rng.uniform(-0.28, 0.28, value.shape))
    value = np.clip(value, 0, steps) / fine
    low = np.floor(value).astype(int)
    high = np.minimum(low + 1, len(palette) - 1)
    part = (value - low)[:, None]
    return palette[low] * (1 - part) + palette[high] * part


def relief(p, bumps):
    """Height of the muscles at some points, and which way it rises."""
    height, slope = np.zeros(len(p)), np.zeros((len(p), 3))
    for bump in bumps:
        (centre, radii, amount), m = bump[:3], bump[3] if len(bump) > 3 else 1.0
        d = (p - np.array(centre, float)) / np.array(radii, float)
        q = np.maximum(1e-9, (d ** 2).sum(1))
        g = amount * np.exp(-q ** m)
        height += g
        slope -= (2 * m * q ** (m - 1) * g)[:, None] * d / np.array(radii, float)
    return height, slope


def unit(v):
    return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))


def carve(p, n, bumps, strength=1.0):
    """How much lighter or darker the relief makes it: lit from above, dark in the hollows."""
    height, slope = relief(p, bumps)
    slope -= (slope * n).sum(1)[:, None] * n
    tilted = unit(n - slope * 1.5)
    return strength * (0.55 * ((tilted - n) @ SUN) + 0.42 * np.clip(height, -0.5, 0.35))


def near(points, line):
    """Distance of 2D points from a line of several pieces."""
    best = np.full(len(points), 1e9)
    for a, b in zip(line, line[1:]):
        a, b = np.array(a, float), np.array(b, float)
        t = np.clip(((points - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        best = np.minimum(best, np.linalg.norm(points - a - t[:, None] * (b - a), axis=1))
    return best


def mix(colour, where, other):
    colour[where] = other[where] if len(other) == len(colour) else other
    return colour


def alpha(colour, solid=None):
    a = np.full(len(colour), 255.0) if solid is None else np.where(solid, 255.0, 0.0)
    return np.concatenate([colour, a[:, None]], 1)


# ------------------------------------------------------------------------------------------------ shapes
TATTOO, EYE = 254, 253  # how the painters mark what glows when he is in a rage: no eye sees the difference


def glowing(painted, tattoo, eye=None):
    painted[tattoo, 3] = TATTOO
    if eye is not None:
        painted[eye, 3] = EYE
    return painted


def ring_points(ring, n, angles=None):
    y, hw, hd, cx, cz, p = (tuple(ring) + (0, 0, 2.4)[len(ring) - 3:])[:6]
    if angles is None:
        angles = [math.tau * (i + 0.5) / n for i in range(n)] + [math.tau * 0.5 / n]
    points = []
    for a in angles:  # begins at the back, then his left side, the front, his right side
        s, c = math.sin(a), math.cos(a)
        points.append((cx + hw * math.copysign(abs(s) ** (2 / p), s), y, cz + hd * math.copysign(abs(c) ** (2 / p), c)))
    return np.array(points)


def surface(owner, grid, paint, density, inwards=False, bumps=(), closed=True):
    """A net of quads. Every texel knows where it is, which way it looks, and how far along it lies in both directions."""
    grid = np.array(grid, float)  # rows, columns, 3
    rows, cols = grid.shape[:2]

    def normals(g):
        along = np.gradient(g, axis=0) if rows > 1 else np.zeros_like(g)
        if closed:
            wide = np.concatenate([g[:, -2:-1], g, g[:, 1:2]], 1)
            across = (wide[:, 2:] - wide[:, :-2]) / 2
        else:
            across = np.gradient(g, axis=1)
        n = unit(np.cross(across, along))
        return -n if inwards else n
    n = normals(grid)
    if len(bumps):
        height = relief(grid.reshape(-1, 3), bumps)[0].reshape(rows, cols)
        base = grid.copy()
        grid = grid + n * height[..., None]
        smooth = normals(grid)
    else:
        base, smooth = grid, n
    widths = np.linalg.norm(np.diff(base, axis=1), axis=2).max(0)
    heights = np.linalg.norm(np.diff(base, axis=0), axis=2).max(1)
    xs, ys = np.concatenate([[0], np.cumsum(widths)]), np.concatenate([[0], np.cumsum(heights)])
    w, h = max(1, int(round(xs[-1] * density))), max(1, int(round(ys[-1] * density)))
    u, v = xs / xs[-1], ys / max(1e-9, ys[-1])

    def fill():
        gx, gy = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
        gx, gy = gx.ravel(), gy.ravel()
        c = np.clip(np.searchsorted(u, gx) - 1, 0, cols - 2)
        r = np.clip(np.searchsorted(v, gy) - 1, 0, rows - 2)
        s = ((gx - u[c]) / np.maximum(1e-9, u[c + 1] - u[c]))[:, None]
        t = ((gy - v[r]) / np.maximum(1e-9, v[r + 1] - v[r]))[:, None]
        at = lambda g: (g[r, c] * (1 - s) + g[r, c + 1] * s) * (1 - t) + (g[r + 1, c] * (1 - s) + g[r + 1, c + 1] * s) * t
        return paint(at(base), unit(at(n)), gx * xs[-1], gy * ys[-1], (xs[-1], ys[-1])).reshape(h, w, 4)
    patch = {'w': w, 'h': h, 'fill': fill, 'quads': []}
    for r in range(rows - 1):
        for c in range(cols - 1):
            order = [(r, c), (r, c + 1), (r + 1, c + 1), (r + 1, c)]
            if inwards:
                order.reverse()
            patch['quads'].append((owner, [grid[i, j] for i, j in order], [(u[j], v[i]) for i, j in order], [smooth[i, j] for i, j in order]))
    patches.append(patch)


def loft(owner, rings, paint, n=14, density=4, bumps=(), caps=(False, False), fine=1, angles=None):
    """Round about a line of rings (y, half width, half depth, x, z, squareness)."""
    full = [(tuple(r) + (0, 0, 2.4)[len(r) - 3:])[:6] for r in rings]
    dense = []
    for a, b in zip(full, full[1:]):
        dense += [tuple(np.array(a) * (1 - i / fine) + np.array(b) * i / fine) for i in range(fine)]
    dense.append(full[-1])
    grid = [ring_points(r, n, angles) for r in dense]
    surface(owner, grid, paint, density, bumps=bumps)
    for want, r, up in ((caps[0], grid[0], True), (caps[1], grid[-1], False)):
        if want:
            middle = np.repeat(r[:-1].mean(0)[None], len(r), 0)
            surface(owner, [middle, r] if up else [r, middle], paint, density)


def shell(owner, rings, span, paint, n=8, density=4, thick=0.35, bumps=()):
    """A bent plate: a part of the way round, from one angle to the other (0 is behind him, 90 his left), with a rim."""
    angles = [math.radians(span[0] + (span[1] - span[0]) * i / n) for i in range(n + 1)]
    outer = np.array([ring_points(r, n, angles) for r in rings])
    inner = np.array([ring_points((r[0], r[1] - thick, r[2] - thick) + tuple(r[3:]), n, angles) for r in rings])
    surface(owner, outer, paint, density, bumps=bumps, closed=False)
    surface(owner, inner, paint, density, inwards=True, closed=False)
    for a, b in ((inner[0], outer[0]), (outer[-1], inner[-1])):
        surface(owner, [a, b], paint, density, closed=False)
    for column, flip in ((0, False), (-1, True)):
        a, b = outer[:, column], inner[:, column]
        surface(owner, np.stack([a, b] if flip else [b, a], 1), paint, density, closed=False)


def block(owner, corners, paint, density=4):
    """Eight corners: the upper four (back left, back right, front right, front left as seen from above), then the lower four."""
    a, b, c, d, e, f, g, h = (np.array(p, float) for p in corners)
    for top_left, top_right, low_left, low_right in ((d, c, h, g), (b, a, f, e), (c, b, g, f), (a, d, e, h), (a, b, d, c), (h, g, e, f)):
        surface(owner, [[top_left, top_right], [low_left, low_right]], paint, density, inwards=True, closed=False)


def slab(owner, low, high, paint, density=4, top=(1, 1), bottom=(1, 1)):
    """A cuboid, narrower at the top or at the bottom if need be."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    at = lambda x, y, z, k: (cx + (x - cx) * k[0], y, cz + (z - cz) * k[1])
    # x grows to his left, so seen from above with the front at the bottom his left is on the right
    block(owner, [at(x0, y0, z1, top), at(x1, y0, z1, top), at(x1, y0, z0, top), at(x0, y0, z0, top),
                  at(x0, y1, z1, bottom), at(x1, y1, z1, bottom), at(x1, y1, z0, bottom), at(x0, y1, z0, bottom)], paint, density)


# ------------------------------------------------------------------------------------------------ the skeleton
bone('root', None, (0, 0, 0))
bone('torso', 'root', (0, 7, 0))
bone('hips', 'root', (0, 7, 0))
bone('body', 'torso', (0, -7, 0))
bone('head', 'torso', (0, -11, 0.3))
bone('skull', 'head', (0, 4, -0.3))  # drawn where it belongs, turned round the neck

# ------------------------------------------------------------------------------------------------ the body
BODY = [  # muscles: centre, radii, height
    ((-2.5, -0.9, -2.9), (2.1, 1.35, 1.6), 0.62), ((2.5, -0.9, -2.9), (2.1, 1.35, 1.6), 0.62),  # chest
    ((0, -0.8, -3.0), (0.32, 2.0, 1.0), -0.42), ((0, 0.75, -2.9), (4.4, 0.34, 1.5), -0.36),
    ((-3.2, -3.0, -1.8), (2.0, 0.28, 1.2), 0.16), ((3.2, -3.0, -1.8), (2.0, 0.28, 1.2), 0.16),  # collar bones
    ((0, -3.0, -2.0), (0.5, 0.5, 0.8), -0.25),
    ((0, 3.0, -2.6), (0.24, 3.2, 1.0), -0.26),
    ((-4.4, 2.2, -0.9), (0.9, 0.5, 1.6), 0.18), ((4.4, 2.2, -0.9), (0.9, 0.5, 1.6), 0.18),  # ribs
    ((-4.6, 0.9, -0.6), (0.9, 0.5, 1.8), 0.20), ((4.6, 0.9, -0.6), (0.9, 0.5, 1.8), 0.20),
    ((-2.45, 3.4, -2.3), (0.26, 2.4, 0.9), -0.18), ((2.45, 3.4, -2.3), (0.26, 2.4, 0.9), -0.18),
    ((-5.0, 0.2, 1.0), (1.3, 2.8, 1.6), 0.34), ((5.0, 0.2, 1.0), (1.3, 2.8, 1.6), 0.34),  # the broad back
    ((-2.3, -1.6, 2.9), (1.7, 1.5, 1.3), 0.42), ((2.3, -1.6, 2.9), (1.7, 1.5, 1.3), 0.42),
    ((0, 0.6, 2.9), (0.34, 5.0, 1.0), -0.42), ((-1.1, 3.2, 2.4), (0.7, 2.2, 0.9), 0.26), ((1.1, 3.2, 2.4), (0.7, 2.2, 0.9), 0.26),
    ((-2.4, -3.4, 0.8), (1.6, 0.8, 1.4), 0.32), ((2.4, -3.4, 0.8), (1.6, 0.8, 1.4), 0.32),
]
for row, y in enumerate((1.7, 2.95, 4.2)):  # six muscles on the belly
    for x in (-1.15, 1.15):
        BODY.append(((x, y, -2.6), (0.95 - 0.05 * row, 0.52, 0.9), 0.27))


def tattoo_front(p):
    return near(p[:, :2], [(4.6, -4.4), (3.6, -2.4), (1.2, 0.5), (0.75, 1.6), (1.35, 3.2), (2.4, 5.2), (2.9, 6.5)]) < 1.02 + 0.10 * np.sin(p[:, 1] * 2.1)


def tattoo_back(p):
    q = p[:, :2]
    return (near(q, [(0.9, -5.0), (1.2, -2.6), (0.9, 0.2), (0.4, 4.8)]) < 0.98 - 0.09 * np.clip(q[:, 1], 0, 6)) | (near(q, [(1.0, -2.2), (3.6, -1.5), (6.0, -2.4)]) < 0.72)


def skin_body(p, n, s, t, size):
    shade = 0.59 + carve(p, n, BODY, 1.5) - 0.012 * np.clip(p[:, 1], 0, 9)
    colour = tone(SKIN, shade + rng.normal(0, 0.018, len(p)))
    front, back = n[:, 2] < 0.25, n[:, 2] >= 0.25
    marked = (front & tattoo_front(p)) | (back & tattoo_back(p)) | (p[:, 1] < -3.0) & (np.abs(p[:, 0] - 3.4 + 0.2 * p[:, 2]) < 0.95) & (np.abs(n[:, 1]) > 0.35)
    worn = rng.random(len(p)) < 0.05
    mix(colour, marked & ~worn, tone(RED, (shade - 0.25) * 1.05))
    # The wound of the Blade of Olympus, sewn up.
    y, x = p[:, 1], p[:, 0] + 0.12 * np.sin(p[:, 1] * 3)
    scar = front & (y > 0.9) & (y < 4.7)
    mix(colour, scar & (np.abs(x) < 0.16), tone(SKIN, np.full(len(p), 0.02)))
    mix(colour, scar & (np.abs(x) < 0.62) & (np.abs(x) >= 0.16) & (np.mod(y, 0.62) < 0.25), tone(BLACK, np.full(len(p), 0.55)))
    return glowing(alpha(colour), marked & ~worn)


loft('body', [(-4.0, 1.9, 1.7, 0, 0.5), (-3.5, 3.3, 2.0, 0, 0.4), (-2.9, 4.7, 2.3, 0, 0.25, 2.5), (-2.0, 5.5, 2.6, 0, 0.1, 2.6), (-0.6, 5.55, 2.75, 0, 0, 2.7),
              (1.0, 5.0, 2.55, 0, 0, 2.7), (2.6, 4.3, 2.25, 0, 0, 2.6), (4.2, 3.95, 2.1, 0, 0, 2.5), (5.6, 4.1, 2.2, 0, 0, 2.5)],
     skin_body, n=20, bumps=BODY, fine=2)


def neck(p, n, s, t, size):
    cords = [((-0.75, -4.2, -1.1), (0.28, 1.6, 0.8), 0.2), ((0.75, -4.2, -1.1), (0.28, 1.6, 0.8), 0.2), ((0, -4.4, -1.3), (0.3, 1.2, 0.7), -0.16)]
    shade = 0.60 + carve(p, n, cords, 1.2) - 0.16 * (p[:, 1] < -4.6)
    colour = tone(SKIN, shade)
    band = (n[:, 2] > 0.3) & (np.abs(p[:, 0] - 0.95) < 0.62)
    return glowing(alpha(mix(colour, band, tone(RED, shade - 0.1))), band)


loft('body', [(-6.0, 1.55, 1.55, 0, 0.75), (-4.6, 1.72, 1.65, 0, 0.6), (-3.2, 2.3, 1.95, 0, 0.45)], neck, n=14)

# ------------------------------------------------------------------------------------------------ the head
def along(line, radii, amount, m=1.0, step=0.22):
    """A ridge or a furrow: bumps one after the other, on both sides of the face."""
    out = []
    for a, b in zip(line, line[1:]):
        a, b = np.array(a, float), np.array(b, float)
        count = max(1, int(np.linalg.norm(b - a) / step))
        for i in range(count):
            c = a + (b - a) * (i + 0.5) / count
            out += [((side * c[0], c[1], -2.6), radii, amount, m) for side in (-1, 1)]
    return out


FLESH = ramp((24, 15, 24), (54, 40, 52), (88, 73, 86), (122, 107, 117), (153, 139, 146), (181, 169, 173), (206, 196, 197), (228, 220, 218), (244, 238, 235))
FACE = [
    # the nose: a strong straight bridge, a heavy tip and wide wings
    ((0, -7.95, -2.6), (0.29, 0.55, 1.6), 0.21, 1.5), ((0, -7.35, -2.6), (0.32, 0.62, 1.6), 0.48, 1.6), ((0, -6.90, -2.6), (0.42, 0.36, 1.6), 0.50, 1.3),
    ((-0.49, -6.76, -2.6), (0.24, 0.23, 1.4), 0.27, 1.2), ((0.49, -6.76, -2.6), (0.24, 0.23, 1.4), 0.27, 1.2), ((0, -6.74, -2.6), (0.22, 0.18, 1.6), 0.13),
    # sunken eyes
    ((-0.92, -7.66, -2.6), (0.56, 0.32, 1.2), -0.40, 1.3), ((0.92, -7.66, -2.6), (0.56, 0.32, 1.2), -0.40, 1.3),
    # cheek bones, and the hollows below them
    ((-1.45, -7.08, -1.9), (0.50, 0.30, 1.1), 0.24), ((1.45, -7.08, -1.9), (0.50, 0.30, 1.1), 0.24),
    ((-1.55, -6.30, -1.6), (0.42, 0.55, 1.0), -0.12), ((1.55, -6.30, -1.6), (0.42, 0.55, 1.0), -0.12),
    # the mouth: pushed forward, the lower lip full, the corners pulled down
    ((0, -6.05, -2.6), (0.95, 0.40, 1.2), 0.10), ((0, -5.84, -2.6), (0.42, 0.10, 1.2), 0.05),
    ((0, -5.62, -2.6), (0.62, 0.11, 1.2), -0.12), ((-1.02, -5.78, -2.4), (0.18, 0.22, 1.0), -0.13), ((1.02, -5.78, -2.4), (0.18, 0.22, 1.0), -0.13),
    # the chin, with a dent, and the corners of the jaw
    ((-0.32, -5.10, -2.3), (0.36, 0.34, 1.1), 0.22), ((0.32, -5.10, -2.3), (0.36, 0.34, 1.1), 0.22),
    ((-1.75, -5.75, -0.5), (0.5, 0.45, 1.0), 0.16), ((1.75, -5.75, -0.5), (0.5, 0.45, 1.0), 0.16),
    # temples, and the frown
    ((-2.1, -8.7, -1.0), (0.5, 0.7, 0.9), -0.12), ((2.1, -8.7, -1.0), (0.5, 0.7, 0.9), -0.12),
    ((0, -8.02, -2.6), (0.55, 0.13, 1.2), -0.13), ((-0.17, -8.38, -2.6), (0.07, 0.30, 1.2), -0.09), ((0.17, -8.38, -2.6), (0.07, 0.30, 1.2), -0.09),
    ((-0.62, -9.0, -2.4), (0.45, 0.35, 1.1), 0.07), ((0.62, -9.0, -2.4), (0.45, 0.35, 1.1), 0.07),
]
FACE += along([(0.24, -8.02), (0.75, -8.22), (1.30, -8.45), (1.78, -8.50)], (0.24, 0.19, 1.2), 0.15)  # the brows, low over the nose
FACE += along([(0.70, -6.80), (0.98, -6.30), (1.16, -5.72)], (0.10, 0.16, 1.0), -0.075)  # the folds from the nose to the corners of the mouth
FACE += along([(0.86, -6.95), (1.18, -6.40), (1.34, -5.90)], (0.16, 0.22, 1.0), 0.05)


def soft(points, line, width):
    return np.exp(-(near(points, line) / width) ** 2)


def mottled(p, scale=1.0):
    """Ashes on skin: blotches of several sizes."""
    x, y, z = p[:, 0] * scale, p[:, 1] * scale, p[:, 2] * scale
    return (np.sin(x * 3.1 + 1.7 * np.sin(y * 2.3)) * np.sin(y * 2.9 + 1.3 * np.sin(z * 2.7)) + 0.6 * np.sin(x * 7.3 + y * 5.1) * np.sin(z * 6.1 - y * 6.7)) * 0.5


def stripe(p):
    """Red: broad and slanting over the forehead, over the left eye, and down the cheek to a point."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    up = np.clip((-8.0 - y) / 3.0, 0, 1)
    middle, half = 0.62 + 0.62 * up, 0.51 - 0.03 * up
    down = np.clip((y + 8.0) / 2.05, 0, 1)
    middle = np.where(y > -8.0, 0.80 + 0.86 * down, middle)
    half = np.where(y > -8.0, 0.66 * (1 - down) ** 0.8, half)
    front = (z < 0.4) & (np.abs(x - middle + 0.04 * np.sin(y * 7)) < half) & (y < -5.95)
    back = (z >= 0.4) & (np.abs(x - 1.20 + 0.30 * np.clip((y + 10.4) / 5, 0, 1)) < 0.56)
    return front | back


def skin_head(p, n, s, t, size):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    m, one = np.abs(x), np.ones(len(p))
    q, flat = np.stack([m, y], 1), np.stack([x, y], 1)
    front = z < -0.9
    shade = 0.60 + np.clip(carve(p, n, FACE, 1.0), -0.42, 0.20) + 0.045 * mottled(p) + rng.normal(0, 0.012, len(p))
    shade -= 0.16 * np.clip((y + 5.6) / 0.9, 0, 1)  # under the jaw
    shade += front * (0.10 * np.exp(-(x / 0.20) ** 2 - ((y + 7.25) / 0.55) ** 2) + 0.07 * np.exp(-((m - 1.5) / 0.3) ** 2 - ((y + 7.12) / 0.2) ** 2))
    shade += front * 0.08 * np.exp(-((m - 0.9) / 0.6) ** 2 - ((y + 8.62) / 0.14) ** 2)  # light on the brow
    lines = (0.25 * soft(q, [(0.70, -6.80), (0.96, -6.30), (1.16, -5.66)], 0.075) + 0.16 * soft(q, [(0.40, -7.42), (0.72, -7.18), (1.12, -7.12)], 0.07)
             + 0.24 * soft(q, [(0.14, -8.12), (0.17, -8.55)], 0.05) + 0.10 * soft(q, [(0.0, -9.05), (0.7, -9.12), (1.3, -8.98)], 0.05)
             + 0.08 * soft(q, [(0.0, -9.45), (0.6, -9.50), (1.1, -9.38)], 0.05) + 0.12 * soft(q, [(1.40, -6.85), (1.60, -6.3), (1.48, -5.8)], 0.20)
             + 0.30 * np.exp(-((m - 0.32) / 0.11) ** 2 - ((y + 6.60) / 0.06) ** 2) + 0.06 * np.exp(-(m / 0.85) ** 4 - ((y + 6.32) / 0.16) ** 2) + 0.06 * np.exp(-(x / 0.09) ** 2 - ((y + 6.32) / 0.14) ** 2)
             + 0.10 * np.exp(-(x / 0.55) ** 2 - ((y + 5.58) / 0.08) ** 2) + 0.20 * soft(q, [(0.62, -7.0), (0.74, -6.78), (0.66, -6.60)], 0.05))
    shade -= front * lines
    # A shadow of stubble round the mouth and along the jaw.
    shade -= front * 0.09 * np.exp(-((m - 1.05) / 0.45) ** 2 - ((y + 5.55) / 0.45) ** 2) + 0.07 * (m > 1.2) * np.exp(-((y + 5.5) / 0.35) ** 2)
    # The eyes lie in the dark, blackest right under the brows.
    dark = front * (0.62 * soft(q, [(0.52, -7.72), (0.95, -7.80), (1.45, -7.92)], 0.26) + 0.18 * soft(q, [(0.55, -7.45), (1.0, -7.42), (1.35, -7.55)], 0.13))
    shade -= dark
    colour = tone(FLESH, shade, 3)
    red = stripe(p)
    ragged = rng.random(len(p)) > 0.008 + 0.03 * (mottled(p, 1.7) > 0.6)
    mix(colour, red & ragged, tone(RED, 0.98 * shade - 0.06, 3))
    # Brows: black, thin at the temples, thick and low at the nose.
    brow = near(q, [(0.30, -8.00), (0.72, -8.16), (1.22, -8.38), (1.72, -8.42)])
    mix(colour, front & (brow < 0.122 - 0.060 * np.clip((m - 0.5) / 1.2, 0, 1) + 0.010 * np.sin(m * 40 + y * 25)), tone(BLACK, 0.12 + 0.5 * rng.random(len(p))))
    lid = near(q, [(0.50, -7.64), (0.78, -7.77), (1.12, -7.86), (1.40, -7.83)])
    mix(colour, front & (lid < 0.062), tone(BLACK, 0.1 * one))
    eye = front & (near(q, [(0.70, -7.665), (0.95, -7.72), (1.22, -7.775)]) < 0.074)
    mix(colour, eye, np.tile(np.array([172.0, 160, 150]), (len(p), 1)) * (0.80 + 0.2 * (y > -7.76))[:, None])
    iris = np.hypot(m - 0.92, y + 7.73)
    mix(colour, eye & (iris < 0.12), np.tile(np.array([104.0, 58, 22]), (len(p), 1)))
    mix(colour, eye & (iris < 0.055), np.tile(np.array([10.0, 6, 6]), (len(p), 1)))
    mix(colour, eye & (np.hypot(x - np.where(x > 0, 0.99, -0.85), y + 7.76) < 0.036), np.tile(np.array([255.0, 250, 240]), (len(p), 1)))
    mix(colour, front & (near(q, [(0.60, -7.57), (0.95, -7.61), (1.32, -7.71)]) < 0.045), tone(FLESH, 0.10 * one, 3))  # the lower lid
    # The mouth, an arch of contempt: a hard line with hardly any lips.
    line = -5.98 + 0.27 * np.clip(m / 1.0, 0, 1.2) ** 2.0
    upper = front & (m < 0.80) & (y < line) & (y > line - 0.105 + 0.07 * (m / 0.80) ** 2 + 0.025 * (m < 0.10))
    lower = front & (m < 0.55) & (y >= line) & (y < line + 0.135 - 0.10 * (m / 0.55) ** 2)
    mix(colour, upper, tone(FLESH, 0.30 + 0.08 * rng.random(len(p)), 3) * np.array([1.02, 0.94, 0.95]))
    mix(colour, lower, tone(FLESH, 0.46 + 0.08 * rng.random(len(p)), 3) * np.array([1.02, 0.94, 0.95]))
    mix(colour, front & (np.abs(y - line) < 0.055) & (m < 1.02), tone(FLESH, 0.03 * one, 3))
    # The wounds over and under his right eye, sewn up.
    for path in ([(-1.02, -9.22), (-0.90, -8.85), (-1.10, -8.45)], [(-1.42, -7.42), (-1.36, -7.02), (-1.50, -6.55)]):
        mix(colour, front & (near(flat, path) < 0.045), tone(FLESH, 0.02 * one, 3))
        for a, b in zip(path, path[1:]):
            for k in (0.25, 0.75):
                cx, cy = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k
                mix(colour, front & (near(flat, [(cx - 0.16, cy + 0.03), (cx + 0.16, cy - 0.03)]) < 0.035), tone(FLESH, 0.06 * one, 3))
    # The beard: a strip under the lip, and the whole tip of the chin; to both sides of the strip the skin stays bare.
    rough = 0.05 * np.sin(x * 23 + y * 9) + 0.04 * np.sin(y * 31)
    strip = front & (y > -5.70) & (y < -5.0) & (m < 0.17 + 0.16 * np.clip((y + 5.62) / 0.4, 0, 1) + rough)
    tip = front & (y > -5.18 - 0.30 * np.clip((m - 0.35) / 0.4, 0, 1) + rough) & (m < 0.86 + rough)
    mix(colour, strip | tip, tone(BLACK, 0.05 + 0.65 * rng.random(len(p)) * (np.sin(x * 30 + y * 6) > -0.2)))
    return glowing(alpha(colour), red & ragged & ~eye, eye)


FRONT = [math.pi + math.copysign(math.pi * abs(u) ** 1.55, u) for u in np.linspace(-1, 1, 57)]  # most of the points where the face is
loft('skull', [(-11.10, 0.05, 0.08, 0, 0.50, 2.1), (-11.06, 0.42, 0.60, 0, 0.50, 2.1), (-10.92, 0.86, 1.18, 0, 0.48, 2.1), (-10.66, 1.26, 1.70, 0, 0.44, 2.1), (-10.28, 1.60, 2.13, 0, 0.38, 2.15), (-9.8, 1.87, 2.47, 0, 0.30, 2.2), (-9.25, 2.04, 2.72, 0, 0.22, 2.3),
               (-8.6, 2.13, 2.86, 0, 0.14), (-7.9, 2.10, 2.80, 0, 0.08), (-7.2, 2.07, 2.72, 0, 0.0), (-6.5, 1.98, 2.60, 0, -0.12, 2.5), (-5.9, 1.84, 2.44, 0, -0.30, 2.6),
               (-5.35, 1.55, 2.10, 0, -0.60, 2.6), (-4.95, 1.13, 1.58, 0, -1.00, 2.5), (-4.72, 0.70, 0.95, 0, -1.45), (-4.66, 0.2, 0.3, 0, -1.6)],
     skin_head, n=56, density=14, bumps=FACE, fine=3, angles=FRONT)


def ears(side):
    """A shell with a rolled rim, wider above than below, that stands off at the back."""
    spots = []
    for far, lift in ((0.0, 0.02), (0.35, 0.05), (0.62, 0.20), (0.82, 0.34), (1.0, 0.30), (1.0, 0.08), (0.75, -0.25)):
        row = []
        for k in range(17):
            a = math.tau * k / 16 * side
            up, back = math.cos(a), math.sin(a)
            wide = 0.40 + 0.09 * up
            row.append((side * (1.98 + lift * 0.9 + 0.24 * far * max(0.0, back)), -7.38 - 0.64 * far * up - 0.10 * back, 0.42 + wide * far * back + 0.10 * up * far))
        spots.append(row)

    def paint(p, n, s, t, size):
        rim = np.hypot((p[:, 1] + 7.40) / 0.74, (p[:, 2] - 0.45) / 0.5)
        shade = 0.58 - 0.36 * np.exp(-((rim - 0.30) / 0.24) ** 2) + 0.08 * (rim > 0.75) - 0.12 * np.clip((p[:, 1] + 7.1) / 0.5, 0, 1)
        return alpha(tone(FLESH, shade, 3))
    surface('skull', spots, paint, 12, inwards=False)


ears(-1)
ears(1)


def goatee(p, n, s, t, size):
    hair = np.sin(p[:, 0] * 21 + 2.0 * np.sin(p[:, 1] * 3)) + 0.6 * rng.random(len(p))
    ends = p[:, 1] < -4.02 + 0.12 * np.sin(p[:, 0] * 17 + 3 * p[:, 2]) - 0.6 * np.abs(p[:, 0])
    return alpha(tone(BLACK, 0.22 + 0.30 * hair), ends | (p[:, 1] < -4.5))


loft('skull', [(-5.10, 0.52, 0.26, 0, -2.52), (-4.85, 0.68, 0.48, 0, -2.28), (-4.55, 0.58, 0.48, 0, -2.12), (-4.22, 0.38, 0.34, 0, -2.04), (-3.92, 0.10, 0.10, 0, -2.0)], goatee, n=14, density=12)


# ------------------------------------------------------------------------------------------------ belt and cloth
KEY = np.array([[c == '1' for c in row] for row in ('11111110', '10000010', '10111010', '10101010', '10001010', '11111010')])


def bronze(p, n, s, t, size, light=0.58):
    dents = 0.06 * np.sin(s * 5.1 + 1.3 * np.sin(t * 4.3)) + rng.normal(0, 0.03, len(p))
    return tone(BRONZE, light + dents - 0.10 * (n[:, 1] > 0.5) + 0.10 * (n[:, 1] < -0.5))


def belt(p, n, s, t, size):
    colour = bronze(p, n, s, t, size)
    if size[1] < 1.5:
        return alpha(colour)
    y = t / size[1]
    turns = round(size[0] / 2.0)
    column = np.floor(np.mod(s / size[0] * turns, 1) * 8).astype(int) % 8
    row = np.floor((y - 0.19) / 0.62 * 6).astype(int)
    inside = (row >= 0) & (row < 6)
    raised = KEY[np.clip(row, 0, 5), column]
    colour = np.where(inside[:, None], tone(BRONZE, np.where(raised, 0.80, 0.10)), colour)
    rim = (y < 0.12) | (y > 0.88)
    return alpha(np.where(rim[:, None], tone(BRONZE, np.where(np.mod(s, 0.5) < 0.12, 0.45, 0.86)), colour))


loft('body', [(4.45, 4.15, 2.35, 0, 0, 2.5), (4.9, 4.4, 2.6, 0, 0, 2.5)], lambda p, n, s, t, size: alpha(tone(CLOTH, 0.55 + 0.35 * np.sin(s * 3.0 + t * 9))), n=20)
loft('body', [(4.75, 4.35, 2.55, 0, 0, 2.5), (4.8, 4.85, 3.0, 0, 0, 2.5), (5.2, 4.75, 2.9, 0, 0, 2.5), (6.9, 4.85, 3.0, 0, 0, 2.5), (7.3, 5.0, 3.15, 0, 0, 2.5), (7.4, 4.4, 2.6, 0, 0, 2.5)],
     belt, n=20)
loft('hips', [(0.0, 4.2, 2.35, 0, 0, 2.4), (1.6, 4.35, 2.5, 0, 0, 2.4), (2.6, 2.4, 1.9, 0, 0, 2.4)], lambda p, n, s, t, size: alpha(tone(LINEN, 0.30 + 0.2 * np.sin(s * 2.6))), n=16, caps=(False, True))


def folds(p, k=2.3, phase=0.0):
    return 0.17 * np.sin(p[:, 0] * k + phase + 0.12 * p[:, 1]) + 0.07 * np.sin(p[:, 0] * k * 2.7 + 1.0)


def torn(p, length, rag):
    edge = length - 0.55 * np.abs(np.sin(p[:, 0] * 2.9 + 0.5)) - rag * np.abs(np.sin(p[:, 0] * 1.13 + 1.9))
    return p[:, 1] < edge


def cloth_front(p, n, s, t, size):
    """Dark red with golden stripes and a broad band of the Greek key."""
    x, y = p[:, 0], p[:, 1]
    shade = 0.62 + folds(p) - 0.016 * y
    colour = tone(CLOTH, shade)
    face = n[:, 2] < -0.5
    for at in (-2.15, -1.45):
        mix(colour, face & (np.abs(x - at) < 0.17), tone(GOLD, 0.42 + folds(p)))
    column = np.floor((x + 0.75) / 2.7 * 8).astype(int)
    row = np.floor(y / 0.3375).astype(int)
    big = np.array([[c == '1' for c in r] for r in ('11111111', '10000001', '10111101', '10100101', '10101101', '10100001', '10111111', '10000000')])
    on = (column >= 0) & (column < 8) & big[np.mod(row, 8), np.clip(column, 0, 7)]
    mix(colour, face & on, tone(GOLD, 0.34 + folds(p)))
    mix(colour, (np.abs(np.abs(x) - 2.68) < 0.14), tone(GOLD, 0.30 + folds(p)))
    return alpha(colour, torn(p, 10.2, 0.8))


def cloth_back(p, n, s, t, size):
    return alpha(tone(CLOTH, 0.52 + folds(p, 1.9, 0.7) - 0.02 * p[:, 1]), torn(p, 9.4, 1.7))


def flap(p, n, s, t, size):
    """Leather strips with rivets at his sides."""
    strip = np.mod(s / 1.15, 1)
    shade = 0.52 - 0.35 * (strip < 0.12) + 0.10 * np.sin(p[:, 1] * 2 + s) + rng.normal(0, 0.04, len(p))
    colour = tone(LEATHER, shade)
    if size[1] > 2:
        rivet = np.hypot(strip - 0.56, np.mod(p[:, 1], 2.4) / 1.15 - 0.6) < 0.16
        mix(colour, rivet, tone(GOLD, np.full(len(p), 0.7)))
        return alpha(colour, p[:, 1] < 5.9 - 1.1 * np.abs(strip - 0.56))
    return alpha(colour)


bone('cloth_front', 'hips', (0.3, 0.2, -2.75))
slab('cloth_front', (-2.8, 0, -0.35), (2.8, 10.3, 0), cloth_front, 5, bottom=(1.06, 1))
bone('cloth_back', 'hips', (0, 0.2, 2.75))
slab('cloth_back', (-3.7, 0, 0), (3.7, 9.5, 0.3), cloth_back, 4, bottom=(1.05, 1))
bone('cloth_right', 'hips', (-3.4, 0.2, 0))
shell('cloth_right', [(0, 1.45, 2.95), (3, 1.75, 3.15), (6, 1.95, 3.3)], (208, 332), flap, n=6, thick=0.25)
bone('cloth_left', 'hips', (3.4, 0.2, 0))
shell('cloth_left', [(0, 1.45, 2.95), (3, 1.75, 3.15), (6, 1.95, 3.3)], (28, 152), flap, n=6, thick=0.25)


# ------------------------------------------------------------------------------------------------ arms
def forged(p, n, s, t, size, coil=True):
    """The Golden Fleece: beaten gold with a bright rim, a coil like a ram's horn in the middle, and old blood."""
    x, y = s / size[0], t / size[1]
    if min(size) < 1:
        return alpha(tone(GOLD, 0.80 + rng.normal(0, 0.05, len(p))))
    rim = np.minimum(np.minimum(s, size[0] - s), np.minimum(t, size[1] - t))
    dx, dy = s - size[0] * 0.5, (t - size[1] * 0.52)
    far, turn = np.hypot(dx, dy), np.arctan2(dy, dx)
    wave = np.sin(far * 4.6 - turn) if coil else np.sin(t * 5.0)
    shade = 0.50 + 0.22 * wave * (rim > 0.45) - 0.10 * (rim > 0.45) + rng.normal(0, 0.03, len(p))
    shade = np.where(rim < 0.32, 0.90, np.where(rim < 0.48, 0.16, shade))
    colour = tone(GOLD, shade)
    blood = np.sin(s * 3.1 + 2) * np.sin(t * 2.3 + 1) + 0.6 * rng.random(len(p)) > 0.98 + 0.12 * t
    return alpha(mix(colour, blood & (rim > 0.3) & (n[:, 1] < 0.4), tone(RED, 0.45 + 0.3 * rng.random(len(p)))))


def band(p, n, s, t, size):
    y = t / max(0.01, size[1])
    return alpha(tone(GOLD, 0.62 + 0.25 * ((y < 0.2) | (y > 0.8)) - 0.35 * (np.abs(y - 0.5) < 0.07) + 0.08 * np.sin(s * 6)))


def bracer(p, n, s, t, size):
    """Bronze from the wrist to the elbow, with a red cloth under it."""
    if size[1] < 1:
        return alpha(tone(BRONZE, np.full(len(p), 0.5)))
    y = t / size[1]
    shade = 0.52 + 0.20 * np.sin(t * 4.2 + 0.7 * np.sin(s * 1.7)) + rng.normal(0, 0.03, len(p))
    shade = np.where((y < 0.10) | (y > 0.90), 0.86, shade)
    return alpha(tone(BRONZE, shade))


for name, side in (('right', -1), ('left', 1)):
    ARM = [
        ((side * 1.5, 0.3, 0), (1.3, 1.7, 1.9), 0.42), ((0, 2.9, -1.6), (1.1, 1.6, 1.0), 0.46), ((side * 0.4, 2.2, 1.6), (1.1, 1.9, 1.0), 0.40),
        ((side * 1.6, 2.6, -0.3), (0.7, 1.3, 0.28), -0.26), ((side * 0.6, 1.75, -1.6), (1.4, 0.26, 0.9), -0.20), ((0, 4.7, -1.2), (1.0, 0.4, 0.7), -0.12),
    ]

    def skin_arm(p, n, s, t, size, side=side, muscles=ARM):
        shade = 0.59 + carve(p, n, muscles, 1.5) - 0.10 * (n[:, 1] > 0.5)
        colour = tone(SKIN, shade + rng.normal(0, 0.018, len(p)))
        if side > 0:  # the hook round his left arm, and the end of the band over the shoulder
            around = np.degrees(np.arctan2(p[:, 0], -p[:, 2]))  # 0 in front, 90 outside, 180 behind
            q = np.stack([around / 38.0, p[:, 1]], 1)
            hook = near(q, [(0.75, 0.9), (0.55, 2.4), (0.9, 3.9), (2.1, 4.35), (3.2, 3.5), (3.5, 2.0), (3.1, 0.9)]) < 0.42
            over = (p[:, 1] < 0.1) & (np.abs(p[:, 2] + 0.25 - 0.5 * p[:, 0]) < 0.95)
            drawn = (hook | over) & (rng.random(len(p)) > 0.05)
            mix(colour, drawn, tone(RED, (shade - 0.25) * 1.05))
            return glowing(alpha(colour), drawn)
        return alpha(colour)

    bone(name + '_arm', 'torso', (6.1 * side, -9.0, 0.1))
    inwards = -0.45 * side
    loft(name + '_arm', [(-1.45, 0.5, 0.5, inwards, 0), (-1.2, 1.35, 1.35, inwards, 0), (-0.5, 1.85, 1.85, inwards * 0.6, 0), (0.6, 1.95, 1.95, 0, 0), (1.9, 1.62, 1.72, 0, 0),
                         (3.1, 1.52, 1.62, 0, 0), (4.4, 1.38, 1.45, 0, 0), (5.7, 1.25, 1.28, 0, 0)], skin_arm, n=14, bumps=ARM, fine=2)
    bone(name + '_forearm', name + '_arm', (0, 5.5, 0))
    LOW = [((side * 0.9, 1.1, -0.6), (0.9, 1.5, 1.0), 0.30), ((-side * 0.8, 1.2, 0.3), (0.8, 1.6, 1.0), 0.22)]

    def skin_forearm(p, n, s, t, size, muscles=LOW):
        shade = 0.70 + carve(p, n, muscles, 1.2)
        colour = tone(SKIN, shade)
        wrapped = p[:, 1] > 3.6
        return alpha(mix(colour, wrapped, tone(CLOTH, 0.55 + 0.3 * np.sin(p[:, 1] * 9 + s * 1.2))))

    loft(name + '_forearm', [(-0.5, 1.2, 1.2), (0.3, 1.4, 1.4), (1.4, 1.52, 1.52), (3.0, 1.25, 1.28), (4.4, 0.98, 1.05), (5.4, 0.88, 1.0)], skin_forearm, n=12, bumps=LOW)
    loft(name + '_forearm', [(0.35, 1.45, 1.45), (0.40, 1.85, 1.85), (1.5, 1.88, 1.88), (3.4, 1.55, 1.58), (4.55, 1.38, 1.42), (4.6, 1.0, 1.05)], bracer, n=12)
    loft(name + '_forearm', [(-0.05, 1.45, 1.45), (0.1, 1.72, 1.72), (0.45, 1.72, 1.72)], lambda p, n, s, t, size: alpha(tone(CLOTH, 0.7 + 0.2 * np.sin(s * 4))), n=12)

    def fist(p, n, s, t, size, side=side):
        """Fingers closed round a handle; the palm is wrapped in red cloth."""
        cloth = p[:, 1] < 6.35
        knuckle = np.mod((p[:, 2] + 1.15) / 0.575, 1)
        shade = 0.68 - 0.42 * (knuckle < 0.16) - 0.16 * (p[:, 1] > 7.3) + 0.10 * (n[:, 0] * side > 0.5)
        return alpha(mix(tone(SKIN, shade), cloth, tone(CLOTH, 0.62 + 0.3 * np.sin(p[:, 1] * 8 + p[:, 2] * 2))))

    slab(name + '_forearm', (-0.85, 5.1, -1.15), (0.85, 7.75, 1.15), fist, 5, top=(0.95, 0.85), bottom=(0.9, 0.95))
    inner = -side * 0.85
    slab(name + '_forearm', (min(inner, inner - side * 0.5), 5.7, -1.5), (max(inner, inner - side * 0.5), 7.2, -0.55), fist, 5, bottom=(1, 0.8))

# The armour on his right arm: the Golden Fleece.
bone('pauldron', 'right_arm', (0, 0, 0), (0, 0, 0.05))
COIL = [((-2.7, 1.0, 0), (0.9, 1.5, 1.5), 0.34)]
shell('pauldron', [(-2.6, 2.95, 2.95, 0.1, 0), (-1.7, 2.50, 2.50, 0.1, 0), (-0.4, 2.52, 2.55, 0, 0), (1.4, 2.42, 2.5, 0, 0), (2.9, 2.15, 2.25, 0, 0)], (186, 354), forged, n=12, density=5, bumps=COIL)
shell('pauldron', [(2.2, 2.45, 2.5, 0, 0), (3.6, 2.15, 2.2, 0, 0)], (215, 325), forged, n=6, density=5)
loft('right_arm', [(3.25, 1.5, 1.55), (3.3, 1.88, 1.92), (4.35, 1.80, 1.84), (4.4, 1.4, 1.45)], band, n=14)
bone('collar', 'body', (0, 0, 0))
shell('collar', [(-4.7, 2.55, 2.35, -1.6, 0.3), (-3.9, 2.35, 2.35, -1.75, 0.3), (-3.1, 3.2, 2.75, -2.1, 0.2), (-1.9, 3.9, 3.35, -2.0, 0.1)], (196, 344), forged, n=10, density=5)
bone('gauntlet', 'right_forearm', (0, 0, 0), (0, 0, 0.04))
shell('gauntlet', [(-1.5, 2.75, 2.75), (-0.4, 2.35, 2.35), (1.6, 2.25, 2.25), (3.2, 2.05, 2.0), (4.4, 2.1, 1.3)], (196, 344), forged, n=10, density=5, bumps=[((-2.3, 1.2, 0), (0.8, 1.2, 1.2), 0.30)])

# ------------------------------------------------------------------------------------------------ legs
for name, side in (('right', -1), ('left', 1)):
    THIGH = [
        ((side * 0.6, 3.2, -1.9), (1.0, 2.6, 0.9), 0.40), ((-side * 0.95, 5.4, -1.4), (0.6, 1.1, 0.8), 0.30), ((side * 1.3, 5.2, -1.1), (0.5, 1.2, 0.8), 0.24),
        ((-side * 0.35, 3.9, -2.0), (0.18, 2.2, 0.8), -0.20), ((0, 3.4, 1.9), (1.1, 2.4, 0.9), 0.36), ((0, 6.6, 1.5), (0.8, 0.5, 0.8), -0.18),
        ((0, 7.35, -1.6), (0.75, 0.62, 0.7), 0.34), ((0, 6.65, -1.7), (1.0, 0.22, 0.7), -0.20),  # the knee
    ]
    CALF = [((side * 0.45, 2.1, 1.5), (0.75, 1.7, 0.9), 0.46), ((-side * 0.5, 2.5, 1.45), (0.65, 1.7, 0.9), 0.38), ((0, 3.0, -1.4), (0.28, 3.0, 0.7), 0.20)]

    def skin_thigh(p, n, s, t, size, muscles=THIGH):
        shade = 0.58 + carve(p, n, muscles, 1.6)
        return alpha(tone(SKIN, shade + rng.normal(0, 0.018, len(p))))

    def shorts(p, n, s, t, size):
        wrap = np.sin(p[:, 1] * 3.6 + 0.35 * np.sin(s * 1.3) + 0.12 * s)
        return alpha(tone(LINEN, 0.60 + 0.24 * wrap + rng.normal(0, 0.03, len(p))), p[:, 1] < 3.35 + 0.25 * np.sin(s * 3.1))

    def skin_shin(p, n, s, t, size, muscles=CALF):
        return alpha(tone(SKIN, 0.62 + carve(p, n, muscles, 1.3)))

    def greave(p, n, s, t, size):
        """Bronze over leather: a ridge in front, laces behind."""
        if size[1] < 1.2:
            return alpha(tone(BRONZE, np.full(len(p), 0.6)))
        front, y = n[:, 2] < -0.35, p[:, 1]
        shade = 0.55 + 0.30 * np.exp(-(p[:, 0] / 0.32) ** 2) - 0.12 * np.abs(p[:, 0]) + 0.08 * np.sin(y * 3.4) + rng.normal(0, 0.03, len(p))
        plate = tone(BRONZE, np.where(np.abs(y - 0.95) < 0.2, 0.92, np.where(np.abs(np.mod(y, 1.9) - 0.3) < 0.10, 0.18, shade)))
        hide = tone(LEATHER, 0.50 + 0.14 * np.sin(y * 5 + s) + rng.normal(0, 0.03, len(p)))
        laces = (n[:, 2] > 0.75) & (np.abs(np.abs(p[:, 0]) - np.abs(np.mod(y, 1.0) - 0.5)) < 0.12)
        mix(hide, laces, tone(LINEN, np.full(len(p), 0.35)))
        edge = np.abs(n[:, 2] + 0.35) < 0.09
        colour = np.where(front[:, None], plate, hide)
        return alpha(mix(colour, edge, tone(GOLD, np.full(len(p), 0.60))))

    def strap(p, n, s, t, size):
        return alpha(tone(LEATHER, 0.30 + 0.35 * (np.mod(s, 0.9) < 0.2)))

    bone(name + '_leg', 'hips', (2.15 * side, 1.4, 0))
    loft(name + '_leg', [(-1.0, 1.9, 2.1), (0.6, 2.12, 2.28), (2.4, 2.05, 2.2), (4.4, 1.75, 1.9), (6.2, 1.42, 1.55), (7.4, 1.32, 1.42), (8.1, 1.2, 1.25)], skin_thigh, n=14, bumps=THIGH, fine=2)
    loft(name + '_leg', [(-0.9, 2.1, 2.3), (0.6, 2.42, 2.58), (2.2, 2.38, 2.52), (3.7, 2.14, 2.28)], shorts, n=14)
    bone(name + '_shin', name + '_leg', (0, 7.5, 0))
    loft(name + '_shin', [(-0.5, 1.25, 1.3), (0.5, 1.28, 1.32), (1.8, 1.40, 1.48, 0, 0.1), (3.4, 1.22, 1.32, 0, 0.1), (5.0, 0.92, 1.0), (6.6, 0.82, 0.95), (7.4, 0.86, 1.1)], skin_shin, n=12, bumps=CALF, fine=2)
    loft(name + '_shin', [(0.55, 1.5, 1.6, 0, -0.05), (0.62, 1.88, 2.05, 0, -0.05), (1.8, 1.82, 2.02, 0, 0.12), (3.4, 1.60, 1.80, 0, 0.08), (5.2, 1.28, 1.42, 0, -0.02), (6.3, 1.30, 1.42, 0, -0.05), (6.35, 0.95, 1.05)],
         greave, n=14, bumps=[((0, 3.0, -1.9), (0.35, 3.0, 0.8), 0.22)])
    shell(name + '_shin', [(-0.95, 1.15, 1.62, 0, -0.15), (-0.2, 1.5, 1.95, 0, -0.12), (0.7, 1.75, 2.2, 0, -0.05)], (122, 238), forged, n=6, density=5, thick=0.25)
    loft(name + '_shin', [(1.45, 1.8, 2.0, 0, 0.1), (1.5, 2.08, 2.28, 0, 0.1), (1.95, 2.04, 2.26, 0, 0.1), (2.0, 1.7, 1.9, 0, 0.1)], strap, n=14)
    loft(name + '_shin', [(4.75, 1.3, 1.45), (4.8, 1.52, 1.68), (5.2, 1.48, 1.64), (5.25, 1.2, 1.35)], strap, n=14)

    def sole(p, n, s, t, size):
        return alpha(tone(LEATHER, 0.22 + 0.2 * (n[:, 1] < -0.5)))

    def instep(p, n, s, t, size):
        z = p[:, 2]
        straps = (np.abs(np.mod(z + 0.1, 1.15) - 0.5) < 0.27) & (z < 0.9)
        shade = 0.70 - 0.10 * np.abs(p[:, 0]) - 0.14 * (np.abs(n[:, 0]) > 0.6)
        return alpha(mix(tone(SKIN, shade), straps, tone(LEATHER, 0.62 + rng.normal(0, 0.05, len(p)))))

    def toe(p, n, s, t, size):
        nail = (n[:, 1] < -0.5) & (p[:, 2] < -3.62)
        return alpha(tone(SKIN, 0.68 + 0.16 * nail - 0.2 * (np.abs(n[:, 0]) > 0.5)))

    foot = name + '_foot'
    bone(foot, name + '_shin', (0, 7.2, 0))  # stays flat on the ground whatever the knee does
    block(foot, [(-0.92, -0.85, 1.35), (0.92, -0.85, 1.35), (0.88, -0.85, -0.9), (-0.88, -0.85, -0.9), (-0.98, 0.75, 1.55), (0.98, 0.75, 1.55), (1.12, 0.75, -1.0), (-1.12, 0.75, -1.0)], instep, 5)
    block(foot, [(-0.88, -0.85, -0.9), (0.88, -0.85, -0.9), (1.08, 0.25, -2.95), (-1.08, 0.25, -2.95), (-1.12, 0.75, -1.0), (1.12, 0.75, -1.0), (1.22, 0.75, -2.95), (-1.22, 0.75, -2.95)], instep, 5)
    slab(foot, (-1.2, 0.7, -3.6), (1.2, 0.9, 1.65), sole, 4)
    left = -1.2
    for i, wide in enumerate((0.72, 0.46, 0.44, 0.41, 0.37) if side < 0 else (0.37, 0.41, 0.44, 0.46, 0.72)):  # the big toe is on the inside
        inner = i if side < 0 else 4 - i
        x0 = left if side > 0 else -left - wide
        # the right foot is laid out from his left to his right
        slab(foot, (x0 + 0.02, 0.22 + 0.03 * inner, -3.98 + 0.20 * inner), (x0 + wide - 0.02, 0.75, -2.9), toe, 6, top=(0.85, 0.9))
        left += wide


# ------------------------------------------------------------------------------------------------ the sheet
def pack():
    """Puts all the patches on the sheet, the tallest first, with a border so that no colour bleeds in from next door."""
    sheet = np.zeros((SHEET, SHEET, 4))
    x = y = row = 0
    for patch in sorted(patches, key=lambda p: (-p['h'], -p['w'])):
        w, h = patch['w'], patch['h']
        if x + w + 2 > SHEET:
            x, y, row = 0, y + row, 0
        if y + h + 2 > SHEET:
            raise SystemExit('the sheet is too small')
        colour = patch['fill']()
        sheet[y:y + h + 2, x:x + w + 2] = np.pad(colour, ((1, 1), (1, 1), (0, 0)), mode='edge')
        for owner, corners, uvs, normals in patch['quads']:
            quads.append((owner, corners, [((x + 1 + u * w) / SHEET, (y + 1 + v * h) / SHEET) for u, v in uvs], normals))
        x += w + 2
        row = max(row, h + 2)
    print('sheet used down to', y + row, 'of', SHEET)
    return Image.fromarray(np.clip(np.round(sheet), 0, 255).astype('uint8'), 'RGBA')


def save_mesh(path):
    names = [b['name'] for b in bones]
    with open(path, 'wb') as f:
        f.write(struct.pack('>i', len(bones)))
        for b in bones:
            text = b['name'].encode()
            f.write(struct.pack('>H', len(text)) + text + struct.pack('>i6f', names.index(b['parent']) if b['parent'] else -1, *b['pivot'], *b['rot']))
        f.write(struct.pack('>i', len(quads)))
        for owner, corners, uvs, normals in quads:
            f.write(struct.pack('>h', names.index(owner)))
            for c, uv, n in zip(corners, uvs, normals):
                f.write(struct.pack('>8f', *c, *uv, *n))


# ------------------------------------------------------------------------------------------------ a look at him without the game
def turn(rot):
    a, b, c = rot
    rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    rz = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return rz @ ry @ rx


def place(name, pose, cache):
    if name not in cache:
        b = next(b for b in bones if b['name'] == name)
        r, t = turn([p + q for p, q in zip(b['rot'], pose.get(name, (0, 0, 0)))]), np.array(b['pivot'])
        if b['parent']:
            pr, pt = place(b['parent'], pose, cache)
            r, t = pr @ r, pr @ t + pt
        cache[name] = (r, t)
    return cache[name]


def preview(sheet, yaw, pitch=0.10, scale=21, pose=None, size=(560, 800), centre=(0, 7)):
    tex, cache = np.asarray(sheet).astype(float), {}
    image = np.zeros((size[1], size[0], 3))
    image[:] = (112, 122, 134)
    depth = np.full((size[1], size[0]), 1e9)
    view = turn((pitch, 0, 0)) @ turn((0, yaw, 0))
    lamps = [np.array([0.2, -1.0, -0.7]), np.array([-0.2, -1.0, 0.7])]
    for owner, corners, uvs, normals in quads:
        r, t = place(owner, pose or {}, cache)
        points = np.array([view @ (r @ c + t) for c in corners])
        spin = view @ r
        flat = np.stack([(points[:, 0] - centre[0]) * scale + size[0] / 2, (points[:, 1] - centre[1]) * scale + size[1] / 2], 1)
        light = np.array([min(1.0, 0.45 + 0.6 * sum(max(0.0, float(spin @ n @ (l / np.linalg.norm(l)))) for l in lamps)) for n in normals])
        for tri in ((0, 1, 2), (0, 2, 3)):
            a, b, c = flat[list(tri)]
            det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(det) < 1e-9:
                continue
            x0, x1 = max(0, int(min(a[0], b[0], c[0]))), min(size[0], int(max(a[0], b[0], c[0])) + 2)
            y0, y1 = max(0, int(min(a[1], b[1], c[1]))), min(size[1], int(max(a[1], b[1], c[1])) + 2)
            if x0 >= x1 or y0 >= y1:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
            dx, dy = gx + 0.5 - a[0], gy + 0.5 - a[1]
            u = (dx * (c[1] - a[1]) - dy * (c[0] - a[0])) / det
            v = (dy * (b[0] - a[0]) - dx * (b[1] - a[1])) / det
            ok = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
            gx, gy, u, v = gx[ok], gy[ok], u[ok], v[ok]
            w = np.stack([1 - u - v, u, v], 1)
            z = w @ points[list(tri), 2]
            st = w @ np.array([uvs[i] for i in tri])
            colour = tex[np.clip((st[:, 1] * SHEET).astype(int), 0, SHEET - 1), np.clip((st[:, 0] * SHEET).astype(int), 0, SHEET - 1)]
            ok = (z < depth[gy, gx]) & (colour[:, 3] > 0)
            gx, gy = gx[ok], gy[ok]
            depth[gy, gx] = z[ok]
            image[gy, gx] = np.minimum(255, colour[ok, :3] * (w[ok] @ light[list(tri)])[:, None])
    return Image.fromarray(image.astype('uint8'), 'RGB')


STANCE = {'right_foot': (-0.02, 0, 0), 'left_foot': (-0.12, 0, 0), 'right_arm': (0.05, 0, 0.20), 'left_arm': (0.05, 0, -0.20), 'right_forearm': (-0.35, 0, 0), 'left_forearm': (-0.35, 0, 0),
          'right_leg': (-0.10, 0.14, 0.07), 'left_leg': (0.06, -0.14, -0.07), 'right_shin': (0.12, 0, 0), 'left_shin': (0.06, 0, 0)}

if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'textures', 'entity'), exist_ok=True)
    picture = pack()
    # What burns in his rage goes on a picture of its own.
    sheet = np.asarray(picture).copy()
    burning = np.zeros_like(sheet)
    lit = sheet[..., :3].astype(float).max(-1) / 170.0
    for mark, hot in ((TATTOO, (255, 46, 22)), (EYE, (255, 120, 40))):
        there = sheet[..., 3] == mark
        burning[there] = [(*hot, 255)]
        burning[there, 3] = np.clip(150 + 105 * lit[there], 0, 255)
    print((sheet[..., 3] == TATTOO).sum(), 'points of the tattoo,', (sheet[..., 3] == EYE).sum(), 'of the eyes')
    Image.fromarray(burning, 'RGBA').save(os.path.join(OUT, 'textures', 'entity', 'kratos_rage.png'))
    sheet[sheet[..., 3] > 250, 3] = 255
    picture = Image.fromarray(sheet, 'RGBA')
    picture.save(os.path.join(OUT, 'textures', 'entity', 'kratos.png'))
    save_mesh(os.path.join(OUT, 'kratos_model.bin'))
    print(len(bones), 'bones,', len(quads), 'quads')
    if os.environ.get('FACE'):
        looks = [preview(picture, yaw, tilt, 104, STANCE, (620, 800), (0, -7.3)) for yaw, tilt in ((0.0, 0.0), (0.45, 0.10), (-0.5, 0.05), (1.45, 0.0))]
        wide = Image.new('RGB', (sum(v.width for v in looks), looks[0].height))
        for i, v in enumerate(looks):
            wide.paste(v, (i * 620, 0))
        wide.save(os.environ['FACE'])
    if os.environ.get('PREVIEW'):
        looks = [preview(picture, yaw, pose=STANCE) for yaw in (0.5, -0.5, 3.6)] + [preview(picture, 0.35, 0.02, 88, STANCE, (640, 800), (0, -7.4))]
        wide = Image.new('RGB', (sum(v.width for v in looks), looks[0].height))
        at = 0
        for v in looks:
            wide.paste(v, (at, 0))
            at += v.width
        wide.save(os.environ['PREVIEW'])
