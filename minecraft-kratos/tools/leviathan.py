"""The Leviathan Axe, modelled after the photograph of the real one and painted.

Everything is measured in the points of that photograph: x to the edge, y down along the haft, z to the side. The head is a
curved plate that gets thinner towards the edge, the haft a bent tube that ends in a sharp golden beak. The game reads the
finished mesh (leviathan.bin) and two pictures, the axe and what glows on it.
Run it from the folder of the mod: python3 tools/leviathan.py      (PREVIEW=picture.png to have a look at it)
"""
import math
import os
import struct

import numpy as np
from PIL import Image

OUT = os.environ.get('AXE_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'resources', 'assets', 'kratos')
rng = np.random.default_rng(3)

LENGTH = 1.74  # of the whole axe, in blocks
MIDDLE = 188.0  # where the haft stands
HAND = 610.0  # where his hand is: near the end of the haft
SHRINK = 0.70  # the haft is that much shorter than in the photograph between these two
FROM, TO = 300.0, 565.0


# ---------------------------------------------------------------------------------------------------------------- lines
def curve(points, n=10):
    """Through all of them."""
    p = [np.array(q, float) for q in points]
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-1]])


def walk(line):
    return np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])


def along(line, share):
    """The points at these shares of its length."""
    far = walk(line)
    return np.stack([np.interp(np.asarray(share) * far[-1], far, line[:, k]) for k in range(line.shape[1])], -1)


UPPER = curve([(203, 160), (222, 162), (246, 164), (274, 166), (302, 165), (326, 162), (342, 159), (356, 159), (367, 163)])
EDGE = curve([(367, 163), (359, 167), (354, 174), (353, 184), (357, 196), (360, 210), (359, 230), (354, 250), (345, 272), (332, 294), (315, 317), (293, 339), (264, 362)])
HOLLOW = curve([(203, 196), (216, 197), (231, 200), (246, 208), (259, 222), (267, 240), (270, 260), (269, 282), (264, 304), (256, 326), (252, 339), (264, 362)])
NECK = np.array([(203.0, 160.0), (203.0, 196.0)])
SMALL_UPPER = curve([(173, 158), (152, 157), (130, 155), (108, 153), (90, 149)])
SMALL_EDGE = curve([(90, 149), (87, 158), (91, 170), (99, 183), (110, 195), (121, 204), (134, 212)])
SMALL_HOLLOW = curve([(173, 194), (160, 193), (147, 194), (139, 199), (134, 212)])
SMALL_NECK = np.array([(173.0, 158.0), (173.0, 194.0)])


# ---------------------------------------------------------------------------------------------------------------- the mesh
quads = []  # four corners, four uvs, and a place behind it


def patch(top, bottom, left, right, rows, shares):
    """A sheet between four lines: down in rows, across at these shares, 0 at the haft and 1 at the edge."""
    u, v = np.asarray(shares)[None, :, None], np.linspace(0, 1, rows + 1)[:, None, None]
    t, b, l, r = along(top, shares)[None], along(bottom, shares)[None], along(left, v[:, 0, 0])[:, None], along(right, v[:, 0, 0])[:, None]
    return (1 - v) * t + v * b + (1 - u) * l + u * r - ((1 - u) * (1 - v) * top[0] + u * (1 - v) * top[-1] + (1 - u) * v * bottom[0] + u * v * bottom[-1])


def away(points, line):
    """How far they are from a line, and how far along it that is."""
    points = np.asarray(points, float)
    best, at, gone = np.full(points.shape[:-1], 1e9), np.zeros(points.shape[:-1]), 0.0
    for a, b in zip(line, line[1:]):
        way = b - a
        length = math.hypot(*way) or 1e-9
        t = np.clip(((points - a) @ way) / length ** 2, 0, 1)
        d = np.hypot(points[..., 0] - a[0] - t * way[0], points[..., 1] - a[1] - t * way[1])
        nearer = d < best
        best, at = np.where(nearer, d, best), np.where(nearer, gone + t * length, at)
        gone += length
    return best, at


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


BEVEL, BAND = 13.0, 27.0


def thickness(p, edge, haft, scale=1.0):
    d, _ = away(p, edge)
    d = d / scale
    ground = 0.12 + 3.0 * np.clip(d / BEVEL, 0, 1) ** 0.9
    body = 3.1 + 0.9 * step(d, BEVEL, BEVEL + 1.5) - 1.0 * step(d, BAND - 1.0, BAND + 1.0)
    near = 1.0 - np.clip(np.abs(p[..., 0] - haft) / 60.0, 0, 1)
    return np.where(d < BEVEL, ground, body) + 5.2 * near ** 2 * step(d, 4.0, 40.0)


def plate(top, edge, bottom, neck, rows, shares, scale=1.0):
    grid = patch(top, bottom, neck, edge, rows, shares)
    z = thickness(grid, edge, neck[0][0], scale)
    for side in (1, -1):
        for i in range(grid.shape[0] - 1):
            for j in range(grid.shape[1] - 1):
                four = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)][::side]
                quads.append(([(*grid[c], side * z[c]) for c in four], [plane(grid[c]) for c in four], (*grid[i, j], -side * 50.0)))
    for i, turn in ((0, 1), (grid.shape[0] - 1, -1)):  # the narrow sides
        for j in range(grid.shape[1] - 1):
            a, b = grid[i, j], grid[i, j + 1]
            inner = plane(a * 0.5 + b * 0.5 + (grid[abs(i - 1) if i else 1, j] - a) * 0.12)
            four = [(*a, -z[i, j]), (*b, -z[i, j + 1]), (*b, z[i, j + 1]), (*a, z[i, j])][::turn]
            quads.append((four, [inner] * 4, (*grid[grid.shape[0] // 2, j], 0.0)))


def tube(centres, halves, uv, sides=20, square=2.0, flat=1.0, ends=(False, False)):
    """A bent tube. Halves are its half widths; uv(row, turn) says where on the picture that is, turn from 0 to 1."""
    centres = np.asarray(centres, float)
    way = np.gradient(centres, axis=0)
    way /= np.linalg.norm(way, axis=1)[:, None]
    rings = []
    for c, w, h in zip(centres, way, halves):
        out = np.array([-w[1], w[0], 0.0]) if len(c) == 3 and abs(w[2]) < 0.99 else np.array([1.0, 0, 0])
        out /= np.linalg.norm(out)
        up = np.cross(w, out)
        ring = []
        for k in range(sides + 1):
            a = 2 * math.pi * k / sides
            if square > 4:  # more of them at the corners
                a -= 0.17 * math.sin(4 * a) * -1.0
            x, z = math.sin(a), math.cos(a)
            f = (abs(x) ** square + abs(z) ** square) ** (-1 / square)
            ring.append(c + out * (x * f * h) + up * (z * f * h * flat))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(sides):
            four = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
            quads.append(([tuple(rings[r][q]) for r, q in four], [uv(r, q / sides) for r, q in four], tuple((centres[i] + centres[i + 1]) / 2)))
    for i, wanted in ((0, ends[0]), (len(rings) - 1, ends[1])):
        if wanted:
            for k in range(0, sides, 2):
                four = [tuple(rings[i][k]), tuple(rings[i][k + 1]), tuple(rings[i][min(sides, k + 2)]), tuple(centres[i])]
                quads.append((four, [uv(i, 0.5)] * 4, tuple(centres[len(rings) // 2])))


# ---------------------------------------------------------------------------------------------------------------- the picture
FINE = 2.0
X0, Y0, X1, Y1 = 82.0, 124.0, 372.0, 368.0  # what the photograph shows of the head
HEAD_W, HEAD_H = int((X1 - X0) * FINE), int((Y1 - Y0) * FINE)
ROUND = 176  # round the haft
LONG = 1200
SHEET_W, SHEET_H = 1216, HEAD_H + ROUND + 24
GOLD_AT = (HEAD_W + 40, 20)  # a piece of plain gold, and one of wood
WOOD_AT = (HEAD_W + 240, 20)


def plane(p):
    return ((p[0] - X0) * FINE + 2) / SHEET_W, ((p[1] - Y0) * FINE + 2) / SHEET_H


def noise(h, w, size, seed):
    small = np.random.default_rng(seed).random((max(2, int(h / size[0]) + 2), max(2, int(w / size[1]) + 2)))
    y, x = np.linspace(0, small.shape[0] - 1.001, h), np.linspace(0, small.shape[1] - 1.001, w)
    i, j = y.astype(int), x.astype(int)
    fy, fx = (y - i)[:, None], (x - j)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = small[np.ix_(i, j)] * (1 - fx) + small[np.ix_(i, np.minimum(j + 1, small.shape[1] - 1))] * fx
    b = small[np.ix_(np.minimum(i + 1, small.shape[0] - 1), j)] * (1 - fx) + small[np.ix_(np.minimum(i + 1, small.shape[0] - 1), np.minimum(j + 1, small.shape[1] - 1))] * fx
    return a * (1 - fy) + b * fy - 0.5


def lit(base, height, shine, power=1.0):
    """Carved into it: light from the upper left, dark in the hollows, and a glint on what is metal."""
    gy, gx = np.gradient(height)
    n = np.stack([-gx * power, -gy * power, np.ones_like(height)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    sun = np.array([-0.45, -0.60, 0.66])
    sun /= np.linalg.norm(sun)
    bright = np.clip(n @ sun, 0, 1) / sun[2]
    half = sun + np.array([0, 0, 1.0])
    half /= np.linalg.norm(half)
    glint = np.clip(n @ half, 0, 1) ** 24
    flat = half[2] ** 24
    return np.clip(base * (0.30 + 0.70 * bright)[..., None] + 255 * (shine * (glint - flat))[..., None] * 0.55, 0, 255)


def blend(colour, where, other):
    return colour * (1 - where[..., None]) + np.asarray(other, float) * where[..., None]


GOLD, DARK_GOLD, STEEL, SILVER, WOOD = np.array([200, 152, 72.]), np.array([70, 44, 16.]), np.array([74, 80, 92.]), np.array([186, 196, 208.]), np.array([98, 37, 25.])


def knots(s, t, turns=1.0):
    """Two ribbons that wind round each other. s runs along the band, t across it from -1 to 1: how high, and where nothing is."""
    a, b, c = 0.62 * np.sin(s), 0.62 * np.sin(s + 2.09), 0.62 * np.sin(s + 4.19)
    slope = np.sqrt(1 + (0.62 * np.cos(s) * turns) ** 2)
    high = np.zeros_like(s)
    for k, line in enumerate((a, b, c)):
        d = np.abs(t - line) / slope
        over = 0.75 + 0.25 * np.sin(2 * s + k * 2.09)
        high = np.maximum(high, over * (1 - step(d, 0.13, 0.26)))
    return high


glows = {}


def draw_lines(p, lines, wide):
    near = np.full(p.shape[:2], 1e9)
    for line in lines:
        line = np.array(line, float)
        lo, hi = line.min(0) - 6, line.max(0) + 6
        box = (p[..., 0] > lo[0]) & (p[..., 0] < hi[0]) & (p[..., 1] > lo[1]) & (p[..., 1] < hi[1])
        near[box] = np.minimum(near[box], away(p[box], line)[0])
    return 1 - step(near, wide * 0.5, wide * 0.5 + 0.7)


def signs(x, y, angle, kind, size):
    """A rune: strokes round a place, turned."""
    kinds = {
        'diamond': [[(0, -1), (0.7, 0), (0, 1), (-0.7, 0), (0, -1)]],
        'fork': [[(0, 1), (0, -1)], [(-0.7, -0.9), (0, 0), (0.7, -0.9)]],
        'cross': [[(0, 1), (0, -1)], [(-0.8, 0), (0.8, 0)], [(-0.5, -0.8), (0.5, -0.8)]],
        'star': [[(math.cos(a), math.sin(a)), (-math.cos(a), -math.sin(a))] for a in (0, math.pi / 3, 2 * math.pi / 3)],
        'n': [[(-0.5, 1), (-0.5, -1), (0.5, 1), (0.5, -1)]], 'y': [[(0, 1), (0, 0), (0.7, -1)], [(0, 0), (-0.7, -1)]],
        'm': [[(-0.7, 1), (-0.7, -1), (0.7, 0.1)], [(0.7, 1), (0.7, -1), (-0.7, 0.1)]], 'h': [[(0.3, -1), (-0.5, 0), (0.5, 0), (-0.3, 1)]],
        's': [[(0.5, -1), (-0.4, -0.3), (0.4, 0.3), (-0.5, 1)]], 'z': [[(-0.5, -1), (0.5, -1), (-0.5, 1), (0.5, 1)]], 'x': [[(-0.7, -1), (0.7, 1)], [(0.7, -1), (-0.7, 1)]]}
    c, s = math.cos(angle), math.sin(angle)
    return [[(x + size * (a * c - b * s), y + size * (a * s + b * c)) for a, b in stroke] for stroke in kinds[kind]]


def head_picture():
    y, x = np.mgrid[0:HEAD_H, 0:HEAD_W]
    p = np.stack([x / FINE + X0, y / FINE + Y0], -1)
    big = p[..., 0] > MIDDLE
    colour, height, shine, light = np.zeros(p.shape[:2] + (3,)), np.zeros(p.shape[:2]), np.zeros(p.shape[:2]), np.zeros(p.shape[:2])
    cloudy = noise(HEAD_H, HEAD_W, (26, 26), 1) + 0.6 * noise(HEAD_H, HEAD_W, (9, 9), 2)
    for where, edge, upper, hollow, k in ((big, EDGE, UPPER, HOLLOW, 1.0), (~big, SMALL_EDGE, SMALL_UPPER, SMALL_HOLLOW, 0.72)):
        d, s = away(p, edge)
        d = d / k
        rim = np.minimum(away(p, upper)[0], away(p, hollow)[0])
        brushed = noise(HEAD_H, HEAD_W, (2.2, 2.2), 5) * 0.5 + np.sin(s * 5.1 + 3 * np.sin(s * 1.7)) * 0.10
        # Steel: worn, darker in the middle, and black where it meets the gold.
        plate_colour = STEEL * (1.0 + 0.55 * cloudy + 0.16 * brushed)[..., None]
        plate_colour = plate_colour * (1.0 + 0.35 * step(d, BAND + 26, BAND + 2))[..., None]
        h = np.zeros_like(d) + 0.4 * brushed
        # The ground edge: brighter and brighter, and white where it cuts.
        ground = SILVER * (0.74 + 0.36 * (1 - np.clip(d / BEVEL, 0, 1)) + 0.10 * brushed + 0.10 * cloudy)[..., None]
        ground = blend(ground, 1 - step(d, 0.8, 2.6), (250, 253, 255))
        ground = blend(ground, 0.45 * step(d, BEVEL - 2.4, BEVEL - 0.3), (96, 106, 122))
        c = np.where((d < BEVEL)[..., None], ground, plate_colour)
        # The band of knots.
        middle = (d - (BEVEL + BAND) / 2) / ((BAND - BEVEL) / 2 - 2.0)
        weave = knots(s / (4.6 * k), middle, 1.0)
        band = step(d, BEVEL, BEVEL + 0.8) * (1 - step(d, BAND - 0.8, BAND))
        border = band * step(np.abs(middle), 0.98, 1.10)
        gold = GOLD * (0.94 + 0.35 * cloudy)[..., None]
        c = blend(c, band, DARK_GOLD * 0.8)
        c = blend(c, band * np.maximum(np.clip(weave * 1.6, 0, 1), border), gold)
        h += band * (2.4 * weave + 2.2 * border)
        # Teeth of gold that point inwards.
        tooth = np.abs((s / (30 * k)) % 1.0 - 0.5) * 30 * k
        teeth = (1 - step(tooth + (d - BAND) * 0.72, 5.2, 6.4)) * step(d, BAND - 0.5, BAND + 0.3)
        # A golden rim along the back and the hollow.
        lip = (1 - step(rim, 2.4, 3.2)) * step(d, BEVEL * 0.9, BEVEL + 0.5)
        c = blend(c, np.maximum(teeth, lip), gold)
        h += 2.0 * np.maximum(teeth, lip)
        shade = 1 - 0.45 * (1 - step(np.abs(d - BAND - 1.2), 0.2, 2.6)) * (1 - teeth) - 0.30 * (1 - step(np.abs(rim - 4.0), 0.2, 2.2)) * step(d, BAND, BAND + 2)
        c = c * shade[..., None]
        colour[where], height[where] = c[where], h[where]
        metal = np.where(d < BEVEL, 0.8, 0.5) + 0.7 * np.maximum(band, np.maximum(teeth, lip))
        shine[where] = metal[where]
    # The small blade is full of golden serpents.
    d, s = away(p, SMALL_EDGE)
    inside = (~big) & (d > BAND * 0.72) & (p[..., 0] < 171)
    fall = 175.0 + 0.10 * (171.0 - p[..., 0])
    snake = np.maximum(knots(p[..., 0] / 7.0, (p[..., 1] - fall + 8.5) / 9.5), knots(p[..., 0] / 7.0 + 1.0, (p[..., 1] - fall - 8.5) / 9.5))
    snake = np.maximum(snake, knots(p[..., 0] / 7.0 + 0.4, (p[..., 1] - fall - 25.5) / 9.5))
    colour[inside] = blend(np.broadcast_to(np.array([58, 44, 26.]), colour.shape).copy(), snake, GOLD * 0.96)[inside]
    height[inside] = (2.2 * snake)[inside]
    # The tree of runes: from the haft into the plate, and out to the teeth.
    hub = (286, 195)
    branches = [curve(b, 8) for b in (
        [(206, 178), (222, 178), (240, 183), (262, 189), hub], [hub, (302, 186), (318, 184)], [hub, (304, 197), (321, 204)], [hub, (306, 209), (318, 228)], [hub, (305, 222), (307, 252)],
        [hub, (299, 232), (291, 268), (284, 288)], [hub, (281, 214), (283, 238)], [(240, 183), (252, 176), (268, 175)], [(262, 189), (262, 202), (268, 211)], [(222, 178), (232, 190), (244, 193)], [hub, (292, 180), (299, 173)])]
    marks = signs(*hub, 0.4, 'diamond', 5.5) + signs(323, 184, 1.5, 'fork', 5) + signs(325, 205, 1.7, 'cross', 5) + signs(321, 232, 2.4, 'fork', 5) + signs(307, 257, 3.0, 'cross', 5.5) \
        + signs(282, 293, 3.3, 'fork', 5.5) + signs(284, 243, 3.1, 'star', 4.6) + signs(272, 174.5, 1.5, 'cross', 4.2) + signs(270, 214, 2.7, 'fork', 4.2) + signs(302, 169.5, 0.5, 'star', 3.6) \
        + signs(240, 183, 0.0, 'diamond', 5.0) + signs(222, 178, 0.0, 'diamond', 3.4) + signs(302, 231, 0.2, 'diamond', 3.4) + signs(294, 256, 0.2, 'diamond', 3.0)
    tree = draw_lines(p, list(branches) + marks, 0.9)
    # And those on the edge.
    strokes = []
    for share, kind in ((0.21, 'x'), (0.32, 'z'), (0.43, 's'), (0.54, 'h'), (0.65, 'm'), (0.77, 'y'), (0.89, 'n')):
        q, r = along(EDGE, [share, share + 0.01])
        way = (r - q) / np.linalg.norm(r - q)
        at = q + np.array([-way[1], way[0]]) * 7.4
        strokes += signs(at[0], at[1], math.atan2(way[1], way[0]), kind, 3.6)
    runes = draw_lines(p, strokes, 1.0)
    cut = np.maximum(draw_lines(p, list(branches) + marks, 2.0), draw_lines(p, strokes, 1.6))
    colour = blend(colour, cut, (16, 26, 42))
    height -= 2.6 * cut
    light = np.maximum(np.maximum(0.5 * tree, 0.95 * draw_lines(p, list(branches) + marks, 0.1)), 0.62 * runes)
    # The block of gold the haft goes through, with the disk and its four leaves.
    q = p - np.array([MIDDLE, 176.0])
    block = (np.abs(q[..., 0]) < 32) & (np.abs(q[..., 0]) < 16 + 14 * step(np.abs(q[..., 0]) + 0 * q[..., 1], 16, 17))
    block &= p[..., 0] < 219
    block &= p[..., 0] > 170
    far = np.hypot(q[..., 0], q[..., 1])
    gold = GOLD * (0.96 + 0.40 * cloudy)[..., None]
    colour[block] = gold[block]
    height[block] = (0.6 * cloudy)[block]
    shine[block] = 1.1
    seam = (1 - step(np.abs(p[..., 0] - 219), 0.4, 1.6)) * big
    frame = np.maximum(np.abs(p[..., 0] - 212) - 4.6, np.abs(q[..., 1] - 1.0) - 14.5)
    height += 1.8 * (1 - step(np.abs(frame), 0.5, 1.4)) * big
    twist = knots(q[..., 1] / 3.0, (p[..., 0] - 212) / 4.2) * (frame < -0.8) * big
    colour = blend(colour, (frame < -0.8) * big * (1 - np.clip(1.5 * twist, 0, 1)) * 0.9, DARK_GOLD)
    height += 2.0 * twist
    colour = blend(colour, 0.7 * seam * (np.abs(q[..., 1]) < 20), DARK_GOLD)
    ring = (1 - step(np.abs(far - 12.4), 0.9, 1.8)) + 0.8 * (1 - step(np.abs(far - 9.2), 0.3, 1.0))
    angle = np.arctan2(q[..., 1], q[..., 0])
    leaf = (1 - step(np.abs(far - 5.2 - 0.8 * np.cos(4 * angle)), 0.5, 1.3)) * (np.abs(np.sin(2 * angle)) > 0.22)
    height += 2.4 * ring + 2.0 * leaf - 2.2 * (far < 8) * (1 - leaf)
    colour = blend(colour, 0.55 * ((far < 11.2) & (far > 9.8)) + 0.5 * (far < 8.0) * (1 - leaf), DARK_GOLD)
    cross = np.minimum(np.abs(q[..., 0]), np.abs(q[..., 1]))
    core = (1 - step(cross, 0.7, 1.4)) * (1 - step(far, 3.4, 4.4))
    light = np.maximum(light * ~block, core)
    return lit(colour, height * FINE * 0.5, shine, 1.0), light


def haft_picture(length, stations):
    """Rolled out: along it to the right, round it downwards. A turn of 0 looks to the side, 1/4 is to the edge."""
    w, h = LONG, ROUND
    s = np.arange(w)[None] / w * length
    y = np.interp(s, stations[:, 0], stations[:, 1])  # the place in the photograph
    y = np.broadcast_to(y, (h, w))
    turn = np.broadcast_to((np.arange(h)[:, None] + 0.5) / h, (h, w))
    off = np.abs((turn + 0.25) % 0.5 - 0.25) * 88.0  # from the middle of either side
    signed = ((turn + 0.25) % 0.5 - 0.25) * 88.0
    grain = noise(h, w, (3.0, 60), 11) + 0.7 * noise(h, w, (6.5, 130), 12) + 0.5 * noise(h, w, (1.6, 26), 13)
    cloudy = noise(h, w, (24, 30), 14)
    colour = WOOD * (1.0 + 0.75 * grain + 0.3 * cloudy)[..., None]
    height, shine, light = 0.9 * grain, np.full((h, w), 0.30), np.zeros((h, w))
    gold = GOLD * (0.95 + 0.4 * cloudy)[..., None]

    def lay(where, high=2.0, dark=0.0):
        nonlocal colour, height, shine
        colour = blend(colour, where, DARK_GOLD * (1 - dark) if dark else gold)
        height = height * (1 - where) + high * where
        shine = shine * (1 - where) + 1.1 * where

    def line(d, wide):
        return 1 - step(np.abs(d), wide, wide + 0.9)

    # The plate below the head: two cups, then a long oval of knots.
    half = 9.5 * np.sqrt(np.clip(1 - np.clip((y - 262) / 36.0, 0, 1) ** 2.4, 0, 1))
    inside = 1 - step(off - half, -0.6, 0.6)
    inside = inside * (y > 190) * (y < 298)
    lay(inside, 1.6)
    lay(inside * line(off - half + 1.3, 0.5) * (y > 196), 2.8)
    knot = knots((y - 247) / 5.0, signed / 7.4) * inside * (y > 248) * (y < 293)
    colour = blend(colour, inside * (y > 248) * (y < 293) * (off < half - 2.5) * (1 - np.clip(knot * 1.5, 0, 1)), DARK_GOLD)
    height += 2.2 * knot
    for cy in (212, 235):
        far = np.hypot(signed, y - cy)
        cup = 1 - step(far, 7.4, 8.2)
        colour = blend(colour, 0.65 * cup * step(8.0 - far, 0.2, 5.0), DARK_GOLD)
        height += 2.6 * line(far - 8.0, 0.8) - 2.4 * (1 - step(far, 3.0, 7.0))
        sign = line(signed, 0.4) * (np.abs(y - cy) < 4) if cy == 212 else np.maximum(line(np.abs(signed) + np.abs(y - cy) - 3.4, 0.3), 0)
        light = np.maximum(light, np.maximum(sign, line(y - cy, 0.4) * (off < 4) if cy == 212 else 0))
    # Two bands that cross in a V.
    for shift in (0.0, 5.0):
        lay(line(y - 300 - shift - 1.15 * np.clip(22 - off, 0, 22), 1.3) * (y > 292), 2.6)
    # Gold that parts and meets again all the way down, with long windows of wood in it.
    window = np.zeros((h, w))
    for shift, spans in ((0.0, ((322, 377), (381, 446), (450, 509), (513, 555))), (22.0, ((308, 348), (352, 412), (416, 478), (482, 536), (540, 574)))):
        side = np.abs((signed + shift + 22) % 44 - 22)
        for a, b in spans:
            t = np.clip((y - a) / (b - a), 0, 1)
            wide = 10.3 * np.clip(1 - np.abs(2 * t - 1) ** 2.6, 0, 1) ** 0.85
            window = np.maximum(window, (1 - step(side - wide, -0.7, 0.3)) * (y > a) * (y < b))
    fold = 1.15 * np.clip(22 - off, 0, 22)
    vines = (1 - window) * step(y, 306 + fold, 307 + fold) * (y < 556)
    lay(vines, 2.3)
    colour = colour * (1 - 0.35 * window * (y < 556) * (y > 308))[..., None] + colour * (0.35 * window * (y < 556) * (y > 308))[..., None] * 0.9
    for cy, shift in ((379, 0), (448, 0), (511, 0), (350, 22), (414, 22), (480, 22)):
        far = np.abs(y - cy) * 0.8 + np.abs((signed + shift + 22) % 44 - 22)
        colour = blend(colour, 0.8 * line(far - 3.0, 0.35) * vines, DARK_GOLD)
        height -= 1.6 * line(far - 3.0, 0.35) * vines
    # The leather and the ring above the beak.
    ring = step(y, 554, 555.5) * (1 - step(y, 579, 580.5))
    lay(ring, 2.0)
    weave = knots(turn * 2 * math.pi * 5, (y - 567) / 7.6) * (np.abs(y - 567) < 9)
    colour = blend(colour, ring * (np.abs(y - 567) < 8.0) * (1 - np.clip(weave * 1.5, 0, 1)), DARK_GOLD * 0.8)
    height += 2.2 * weave * ring + 1.8 * ring * (line(y - 557, 0.9) + line(y - 577, 0.9))
    # The beak: carved lines that run down to the point, and an eye.
    beak = step(y, 588 + 9 * np.cos(turn * 4 * math.pi), 590 + 9 * np.cos(turn * 4 * math.pi))
    lay(beak, 1.6)
    sweep = np.sin((off * 0.34 + (y - 600) * 0.075 * np.sin(turn * 2 * math.pi)) * 2.2 + 1.4 * np.sin((y - 600) * 0.05))
    low = step(-sweep, 0.45, 0.85) * beak
    far = np.hypot(signed * 1.0, y - 668)
    eye = (1 - step(far, 11.0, 12.0)) * beak
    low = low * (1 - eye)
    colour = blend(colour, 0.75 * low, DARK_GOLD)
    height -= 1.8 * low
    circles = np.clip(line(far - 10.0, 0.7) + line(far - 6.2, 0.6) + (1 - step(far, 1.8, 2.8)), 0, 1)
    colour = blend(colour, 0.7 * eye * (1 - circles), DARK_GOLD)
    height += 2.0 * eye * circles
    return lit(colour, height * 1.0, shine, 1.0), light


# ---------------------------------------------------------------------------------------------------------------- putting it together
def build():
    shares = np.concatenate([np.linspace(0, 0.80, 15), np.linspace(0.84, 1.0, 8)])
    plate(UPPER, EDGE, HOLLOW, NECK, 34, shares)
    plate(SMALL_UPPER, SMALL_EDGE, SMALL_HOLLOW, SMALL_NECK, 14, np.concatenate([np.linspace(0, 0.7, 7), np.linspace(0.78, 1.0, 6)]), 0.72)
    # The haft: a slow bend, swollen where it is held, and the beak at its end.
    line = curve([(188, 150), (188, 200), (188.5, 260), (192, 330), (195, 400), (193, 470), (189, 540), (186, 600), (186, 650), (189, 682), (198, 707), (213, 724), (232, 733)], 12)
    ways = walk(line)
    half = np.interp(ways, np.interp([150, 200, 280, 300, 340, 400, 455, 510, 552, 556, 566, 578, 583, 610, 640, 668], line[:, 1], ways),
                     [12.6, 12.8, 13.6, 14.2, 12.2, 12.8, 13.4, 13.6, 12.6, 14.4, 14.7, 14.4, 12.6, 13.0, 14.2, 15.0])
    end = np.interp(668, line[:, 1], ways)
    share = np.clip((ways - end) / (ways[-1] - end), 0, 1)
    half = half * (1 - share ** 1.5) ** 0.9 + 0.12
    stations = np.stack([ways, line[:, 1] + np.clip(ways - end, 0, None) * 0.0], -1)
    total = ways[-1]
    plain = lambda at: ((at[0] + 30) / SHEET_W, (at[1] + 30) / SHEET_H)
    v = lambda r, t: ((4 + ways[r] / total * (LONG - 1)) / SHEET_W, (HEAD_H + 12 + t * (ROUND - 1)) / SHEET_H)
    tube(np.c_[line, np.zeros(len(line))], half, v, 22, 2.0, 0.92)
    # The block round it, and its disks.
    ys = np.array([155, 157, 161, 176, 191, 195, 197.0])
    wide = np.array([14.0, 15.6, 16.6, 17.2, 16.6, 15.6, 14.0])
    face = lambda r, t: plane((MIDDLE + wide[r] * 0.96 * math.sin(t * 2 * math.pi), ys[r]))
    tube(np.c_[np.full(7, MIDDLE), ys, np.zeros(7)], wide, face, 24, 9.0, 0.80, (True, True))
    for side in (1, -1):
        rings = [np.array([(MIDDLE + r * math.sin(a), 176 + r * math.cos(a), side * z) for a in np.linspace(0, 2 * math.pi, 21)]) for r, z in ((13.6, 13.0), (13.2, 15.4), (10.8, 15.4), (9.6, 14.6), (0.0, 14.6))]
        for a, b in zip(rings, rings[1:]):
            for k in range(20):
                four = [a[k], a[k + 1], b[k + 1], b[k]][::side]
                quads.append(([tuple(c) for c in four], [plane(c) for c in four], (MIDDLE, 176.0, 0.0)))
    # The wooden knob above it, held by four claws.
    knob = np.array([(156, 11.5), (150, 11.8), (145, 10.6), (141, 7.6), (139, 3.0), (138.6, 0.1)])
    tube(np.c_[np.full(6, MIDDLE), knob[:, 0], np.zeros(6)][::-1], knob[::-1, 1], lambda r, t: ((WOOD_AT[0] + 10 + 70 * t) / SHEET_W, (WOOD_AT[1] + 10 + 8 * r) / SHEET_H), 14)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        out = np.array([math.cos(a), 0, math.sin(a)])
        path = curve([(13.0, 158), (16.6, 150), (17.2, 141), (13.6, 133), (7.0, 127), (3.4, 125.5)], 4)
        centres = np.array([out * r + np.array([MIDDLE, y, 0]) for r, y in path])
        claw(centres, np.linspace(3.1, 0.45, len(path)), np.cross(out, [0, 1, 0]), plain(GOLD_AT))


ICE_W, ICE_H = 256, 256


def frozen():
    """The blade of ice that grows over the steel: the same shape, further out, with a broken edge. A mesh of its own."""
    global quads
    kept, quads = quads, []
    rough = np.random.default_rng(12)

    def outwards(line, far, tooth):
        way = np.gradient(line, axis=0)
        way /= np.linalg.norm(way, axis=1)[:, None]
        side = np.stack([way[:, 1], -way[:, 0]], -1)
        n = len(line)
        jag = np.interp(np.arange(n), np.arange(0, n + 6, 6), rough.random(len(np.arange(0, n + 6, 6))))
        fade = np.minimum(1.0, np.minimum(np.arange(n), np.arange(n)[::-1]) / 12.0 + 0.45)
        return line + side * ((far + tooth * jag) * fade)[:, None]
    edge = outwards(EDGE, 17.0, 17.0)
    if edge[len(edge) // 2, 0] < EDGE[len(EDGE) // 2, 0]:
        edge = 2 * EDGE - edge
    upper = np.array(UPPER) - np.stack([np.zeros(len(UPPER)), 9.0 * np.linspace(0, 1, len(UPPER)) ** 0.6 + 5.0 * np.abs(np.sin(np.arange(len(UPPER)) * 0.55))], -1)
    hollow = np.array(HOLLOW) + np.stack([-7.0 * np.sin(np.linspace(0, 3.14, len(HOLLOW))), 3.0 + 4.0 * np.abs(np.sin(np.arange(len(HOLLOW)) * 0.5))], -1)
    upper[-1], hollow[-1] = edge[0], edge[-1]
    neck = np.array([upper[0], hollow[0]])
    lo, hi = np.array([200.0, 130.0]), np.array([410.0, 400.0])
    place = lambda p: tuple(np.clip((np.asarray(p)[:2] - lo) / (hi - lo), 0.004, 0.996))
    grid = patch(upper, hollow, neck, edge, 24, np.linspace(0, 1, 13))
    d, _ = away(grid, edge)
    z = 0.4 + 6.4 * np.clip(d / 26.0, 0, 1) ** 0.7 + 1.5 * (rough.random(d.shape) - 0.3) * (d > 2)
    for side in (1, -1):
        for i in range(grid.shape[0] - 1):
            for j in range(grid.shape[1] - 1):
                four = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                quads.append(([(*grid[c], side * z[c]) for c in four], [place(grid[c]) for c in four], (*grid[i, j], -side * 50.0)))
    mesh = finish()
    quads = kept
    # Clear in the middle, white at the edge, with cracks and facets in it.
    y, x = np.mgrid[0:ICE_H, 0:ICE_W]
    p = np.stack([x / ICE_W, y / ICE_H], -1) * (hi - lo) + lo
    far = away(p, edge)[0]
    seeds = rough.random((90, 2)) * (hi - lo) + lo
    near = np.sort(np.stack([np.hypot(p[..., 0] - q[0], p[..., 1] - q[1]) for q in seeds]), 0)
    crack = 1 - step(near[1] - near[0], 0.5, 2.6)
    which = np.argmin(np.stack([np.hypot(p[..., 0] - q[0], p[..., 1] - q[1]) for q in seeds]), 0)
    facet = rough.random(90)[which]
    rim = 1 - step(far, 2.0, 24.0)
    white = np.clip(0.30 + 0.35 * facet + 0.5 * crack + 0.75 * rim, 0, 1)
    colour = np.array([96, 172, 232.0]) * (1 - white[..., None]) + np.array([246, 252, 255.0]) * white[..., None]
    alpha = 255 * np.clip(0.34 + 0.20 * facet + 0.35 * crack + 0.45 * rim, 0, 0.96)
    return mesh, np.dstack([colour, alpha])


def claw(centres, halves, side, uv):
    way = np.gradient(centres, axis=0)
    rings = []
    for c, w, h in zip(centres, way, halves):
        w = w / np.linalg.norm(w)
        up = np.cross(side, w)
        rings.append([c + h * (math.cos(a) * side + math.sin(a) * up) for a in np.linspace(0, 2 * math.pi, 7)])
    for a, b in zip(rings, rings[1:]):
        for k in range(6):
            quads.append(([tuple(a[k]), tuple(a[k + 1]), tuple(b[k + 1]), tuple(b[k])], [uv] * 4, tuple((a[0] + a[3] + b[0] + b[3]) / 4)))


def finish():
    """Into the measures of the game: his hand is at 0, y points up, the edge looks to -x, sixteenths of a block; and the normals."""
    def shorter(y):
        return y - (1 - SHRINK) * np.clip(y - FROM, 0, TO - FROM)
    low, high = shorter(733.0), 125.5
    unit = LENGTH * 16.0 / (low - high)
    hand = shorter(HAND)
    corners = np.array([q[0] for q in quads], float)
    flat = np.stack([-(corners[..., 0] - MIDDLE), hand - shorter(corners[..., 1]), corners[..., 2]], -1) * unit
    back = np.array([q[2] for q in quads], float)
    back = np.stack([-(back[:, 0] - MIDDLE), hand - shorter(back[:, 1]), back[:, 2]], -1) * unit
    uvs = np.array([q[1] for q in quads], float)
    face = np.cross(flat[:, 2] - flat[:, 0], flat[:, 3] - flat[:, 1])
    turned = np.einsum('ij,ij->i', face, flat.mean(1) - back) < 0  # these look inwards: the other way round with them
    flat[turned], uvs[turned], face[turned] = flat[turned][:, ::-1], uvs[turned][:, ::-1], -face[turned]
    size = np.linalg.norm(face, axis=1, keepdims=True)
    keep = size[:, 0] > 1e-7
    flat, face, uvs = flat[keep], (face / np.maximum(size, 1e-12))[keep], uvs[keep]
    around = {}
    keys = np.round(flat * 400).astype(int)
    for i in range(len(flat)):
        for c in range(4):
            around.setdefault(tuple(keys[i, c]), []).append(i)
    normals = np.zeros_like(flat)
    for i in range(len(flat)):
        for c in range(4):
            near = face[around[tuple(keys[i, c])]]
            near = near[near @ face[i] > 0.80]
            n = near.sum(0)
            normals[i, c] = n / np.linalg.norm(n)
    head = (hand - 176.0) * unit
    print('the axe: %d quads, one point is %.4f, the head is %.2f and the lower end %.2f above the hand (sixteenths)' % (len(flat), unit, head, (hand - low) * unit))
    return flat, uvs, normals


def save_mesh(path, flat, uvs, normals):
    with open(path, 'wb') as f:
        f.write(struct.pack('>i', 1) + struct.pack('>H', 3) + b'axe' + struct.pack('>i6f', -1, *[0.0] * 6) + struct.pack('>i', len(flat)))
        for corners, uv, normal in zip(flat, uvs, normals):
            f.write(struct.pack('>h', 0))
            for c, t, n in zip(corners, uv, normal):
                f.write(struct.pack('>8f', *c, *t, *n))


def look(flat, uvs, normals, sheet, glow, yaw, scale, size, middle, tilt=0.0, wind=False):
    """A look at it without the game."""
    a, b = math.cos(yaw), math.sin(yaw)
    e, f = math.cos(tilt), math.sin(tilt)
    turn = np.array([[1, 0, 0], [0, e, -f], [0, f, e]]) @ np.array([[a, 0, b], [0, 1, 0], [-b, 0, a]])
    points, spin = flat @ turn.T, normals @ turn.T
    image, depth = np.full((size[1], size[0], 3), (70.0, 72.0, 78.0)), np.full((size[1], size[0]), -1e9)
    screen = np.stack([(points[..., 0] - middle[0]) * scale + size[0] / 2, (middle[1] - points[..., 1]) * scale + size[1] / 2], -1)
    lamps = [np.array([-0.35, 0.75, 0.75]), np.array([0.5, 0.35, 0.5])]
    shade = np.minimum(1.0, 0.42 + sum(k * np.clip(spin @ (l / np.linalg.norm(l)), 0, 1) for k, l in zip((0.62, 0.25), lamps)))
    wrong = 0
    for q in range(len(flat)):
        for tri in ((0, 1, 2), (0, 2, 3)):
            p, z, uv, s = screen[q][list(tri)], points[q][list(tri), 2], uvs[q][list(tri)], shade[q][list(tri)]
            det = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[1, 1] - p[0, 1]) * (p[2, 0] - p[0, 0])
            if abs(det) < 1e-9:
                continue
            x0, x1, y0, y1 = max(0, int(p[:, 0].min())), min(size[0], int(p[:, 0].max()) + 2), max(0, int(p[:, 1].min())), min(size[1], int(p[:, 1].max()) + 2)
            if x0 >= x1 or y0 >= y1:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
            dx, dy = gx + 0.5 - p[0, 0], gy + 0.5 - p[0, 1]
            u, v = (dx * (p[2, 1] - p[0, 1]) - dy * (p[2, 0] - p[0, 0])) / det, (dy * (p[1, 0] - p[0, 0]) - dx * (p[1, 1] - p[0, 1])) / det
            ok = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
            gx, gy, w = gx[ok], gy[ok], np.stack([1 - u - v, u, v], -1)[ok]
            far = w @ z
            ok = far > depth[gy, gx]
            gx, gy, w = gx[ok], gy[ok], w[ok]
            depth[gy, gx] = far[ok]
            st = w @ uv
            i, j = np.clip((st[:, 1] * SHEET_H).astype(int), 0, SHEET_H - 1), np.clip((st[:, 0] * SHEET_W).astype(int), 0, SHEET_W - 1)
            g = glow[i, j, 3:4] / 255.0
            image[gy, gx] = np.minimum(255, sheet[i, j, :3] * (w @ s)[:, None] * (1 - g) + glow[i, j, :3] * g)
    return image


if __name__ == '__main__':
    build()
    line_length = LONG
    sheet, bright = np.zeros((SHEET_H, SHEET_W, 3)), np.zeros((SHEET_H, SHEET_W))
    head, head_light = head_picture()
    sheet[2:2 + HEAD_H, 2:2 + HEAD_W], bright[2:2 + HEAD_H, 2:2 + HEAD_W] = head, head_light
    line = curve([(188, 150), (188, 200), (188.5, 260), (192, 330), (195, 400), (193, 470), (189, 540), (186, 600), (186, 650), (189, 682), (198, 707), (213, 724), (232, 733)], 12)
    ways = walk(line)
    haft, haft_light = haft_picture(ways[-1], np.stack([ways, line[:, 1]], -1))
    y = HEAD_H + 12
    sheet[y:y + ROUND, 4:4 + LONG], bright[y:y + ROUND, 4:4 + LONG] = haft, haft_light
    sheet[y - 6:y, 4:4 + LONG], sheet[y + ROUND:y + ROUND + 6, 4:4 + LONG] = haft[:1], haft[-1:]
    g = noise(90, 150, (14, 14), 21)
    sheet[GOLD_AT[1]:GOLD_AT[1] + 90, GOLD_AT[0]:GOLD_AT[0] + 150] = lit(GOLD * (1 + 0.3 * g)[..., None], g * 2, np.full(g.shape, 1.0))
    g = noise(90, 150, (60, 3), 22) + 0.6 * noise(90, 150, (30, 1.6), 23)
    sheet[WOOD_AT[1]:WOOD_AT[1] + 90, WOOD_AT[0]:WOOD_AT[0] + 150] = lit(WOOD * (1 + 0.7 * g)[..., None], g * 2, np.full(g.shape, 0.3))
    skin = np.dstack([sheet, np.full(sheet.shape[:2], 255.0)])
    bright = np.clip(bright, 0, 1)
    frost = np.dstack([90 + 130 * bright ** 3, 190 + 55 * bright, np.full(bright.shape, 255.0), 255 * bright ** 1.2])
    folder = os.path.join(OUT, 'textures', 'entity')
    os.makedirs(folder, exist_ok=True)
    Image.fromarray(np.round(np.clip(skin, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'leviathan.png'))
    Image.fromarray(np.round(np.clip(frost, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'leviathan_glow.png'))
    mesh = finish()
    save_mesh(os.path.join(OUT, 'leviathan.bin'), *mesh)
    # Of what shines only the pieces that have something shining on them.
    shining = []
    for i, uv in enumerate(mesh[1]):
        x0, y0 = np.floor(uv.min(0) * (SHEET_W, SHEET_H)).astype(int)
        x1, y1 = np.ceil(uv.max(0) * (SHEET_W, SHEET_H)).astype(int) + 1
        if bright[max(0, y0):y1, max(0, x0):x1].max(initial=0.0) > 0.04:
            shining.append(i)
    print(len(shining), 'of them shine')
    save_mesh(os.path.join(OUT, 'leviathan_glow.bin'), *(part[shining] for part in mesh))
    ice, picture = frozen()
    save_mesh(os.path.join(OUT, 'leviathan_ice.bin'), *ice)
    Image.fromarray(np.round(np.clip(picture, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'leviathan_ice.png'))
    if os.environ.get('PREVIEW'):
        middle = (mesh[0][..., 1].max() + mesh[0][..., 1].min()) / 2
        looks = [look(*mesh, skin, frost, yaw, 47, (w, 1360), (cx, middle)) for yaw, w, cx in ((0.0, 760, -1.6), (0.9, 560, -1.0))]
        looks.append(look(*mesh, skin, frost, 0.35, 105, (900, 1360), (-2.8, mesh[0][..., 1].max() - 5.4), 0.12))
        Image.fromarray(np.concatenate(looks, 1).astype('uint8'), 'RGB').save(os.environ['PREVIEW'])
