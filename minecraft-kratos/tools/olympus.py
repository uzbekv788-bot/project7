"""The Blade of Olympus, modelled after the drawing of it from the front and from the side, and painted.

Everything is measured in the points of that drawing: x from the middle outwards, y down from the tip, z to the side. The blade is
split by a long slit, gold inside and steel round it; the guard is a body of gold with a bearded face, somebody who holds up the
blade, and horns on all sides. The game reads the finished mesh (olympus.bin) and two pictures, the sword and what shines on it.
Run it from the folder of the mod: python3 tools/olympus.py      (PREVIEW=picture.png to have a look at it)
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import leviathan as smith
from leviathan import blend, curve, lit, noise, step, tube, walk

OUT = os.environ.get('SWORD_OUT') or smith.OUT
LENGTH = 2.35  # of the whole sword, in blocks
HAND = 686.0  # where his hand is on the haft
LOW = 752.0  # the end of it
quads = smith.quads
quads.clear()

GOLD, DEEP, PALE, STEEL, BRIGHT = np.array([208, 156, 64.]), np.array([78, 42, 16.]), np.array([246, 212, 128.]), np.array([132, 142, 160.]), np.array([224, 232, 242.])


# ---------------------------------------------------------------------------------------------------------------- lines
def through(*points):
    y, v = np.array(points, float).T
    return lambda at: np.interp(at, y, v)


outer = through((0, 0), (3, 2.4), (12, 9), (26, 19.5), (44, 28), (62, 33.6), (85, 37.5), (110, 39.5), (170, 40), (250, 40), (330, 39), (358, 39.5), (372, 43), (381, 32), (392, 26), (403, 23.5), (420, 26), (440, 33), (452, 41), (459, 46.5), (464, 43.5), (480, 32.6), (501, 18.4))
inner = through((0, 0), (193, 0), (198, 2.8), (206, 5.6), (218, 7.8), (235, 9.2), (252, 9.6), (380, 9.6), (402, 9), (462, 8.5), (482, 13.0), (501, 18.0))
thick = through((0, .6), (12, 2.6), (40, 5.4), (100, 7.6), (250, 9.2), (372, 10.4), (392, 9.4), (430, 11), (464, 12), (484, 8), (501, 1.5))
wide = through((545, 20), (556, 32), (568, 38), (580, 39), (592, 36), (604, 33), (616, 30), (628, 25), (638, 17), (646, 12.5), (654, 11.5))
deep = through((545, 10), (556, 19), (570, 27), (586, 32), (602, 32), (616, 28), (630, 20), (640, 12), (648, 7), (654, 6))
haft = through((640, 11), (652, 12), (664, 10.2), (690, 9.4), (704, 10), (712, 11.5), (722, 9.5), (734, 6.5), (742, 4), (748, 2), (752, .4))


# ---------------------------------------------------------------------------------------------------------------- the picture
FINE = 3
X0, X1, Y1 = -48, 48, 660
W, H = (X1 - X0) * FINE, Y1 * FINE
STRIP = 330, 120  # the haft unrolled: along it, and round it
SHEET_W, SHEET_H = W + 8 + 128, H + 4
smith.SHEET_W, smith.SHEET_H = SHEET_W, SHEET_H
HAFT_AT, HORN_AT, STEEL_AT, GOLD_AT, BALL_AT, HOOD_AT = ((W + 6, y) for y in (4, 360, 700, 920, 1140, 1280))


def plane(p):
    return ((p[0] - X0) * FINE + 0.5) / SHEET_W, (p[1] * FINE + 0.5) / SHEET_H


def capsule(x, y, a, b, r, s=None):
    """How deep one is inside a thick line that may get thinner: 1 in its middle, 0 at its edge and outside."""
    s = r if s is None else s
    way = np.array(b, float) - a
    t = np.clip(((x - a[0]) * way[0] + (y - a[1]) * way[1]) / max(1e-9, way @ way), 0, 1)
    d = np.hypot(x - a[0] - t * way[0], y - a[1] - t * way[1]) / (r + (s - r) * t)
    return np.sqrt(np.clip(1 - d * d, 0, 1))


def spiral(middle, start, turns, size, grow=0.14, side=1):
    a = np.linspace(0, turns * 2 * math.pi, int(26 * turns))
    r = size * np.exp(-grow * a)
    return [(middle[0] + side * v * math.cos(start + k), middle[1] + v * math.sin(start + k)) for k, v in zip(a, r)]


def wire(x, y, lines, w):
    """Threads of metal laid upon it."""
    high = np.zeros_like(x)
    for line in lines:
        for a, b in zip(line, line[1:]):
            box = (np.abs(x - (a[0] + b[0]) / 2) < abs(a[0] - b[0]) / 2 + w + 1) & (np.abs(y - (a[1] + b[1]) / 2) < abs(a[1] - b[1]) / 2 + w + 1)
            if box.any():
                high[box] = np.maximum(high[box], capsule(x[box], y[box], a, b, w))
    return high


def ornament(x, y):
    """The scrolls at the foot of the gold, and the knots on the prongs below."""
    lines = [spiral((25, 352), 2.6, 1.9, 9.5), spiral((21, 334), -0.6, 1.7, 7.5, side=-1), spiral((24, 369), 0.4, 1.5, 7), [(16, 322), (17, 340), (15, 360), (19, 378)], [(29, 322), (31, 338), (32, 352)],
             spiral((17, 447), 2.4, 1.6, 7.5), spiral((20, 428), -0.8, 1.5, 6.5, side=-1), spiral((16, 412), 0.6, 1.3, 5), [(12, 404), (15, 420), (12, 436), (14, 456)], [(20, 407), (22, 420), (27, 436), (30, 450)]]
    return wire(np.abs(x), y, lines, 1.15)


def relief(x, y):
    """The head of a god: how far everything in his face stands out."""
    a = np.abs(x)
    high = np.zeros_like(x)

    def put(more, value):
        nonlocal high
        high = np.maximum(high, more * value)
    put(capsule(x, y, (0, 582), (0, 612), 23, 17), 6.0)
    # Hair and beard are curls, row over row.
    some = np.random.default_rng(8)
    for i in range(150):
        turn, far = some.uniform(-1.75, 1.5), some.uniform(0.80, 1.45)
        px, py = 24 * far * math.cos(turn), 600 + 34 * far * math.sin(turn)
        if py < 556 or py > 640 or px < 0:
            continue
        put(capsule(a, y, (px, py), (px + some.uniform(-2, 3), py + some.uniform(1, 5)), some.uniform(2.4, 3.6), 1.6), some.uniform(4.6, 7.4))
    for i in range(6):  # the parting over the forehead
        put(capsule(a, y, (1.5 + 3.6 * i, 572 + 0.5 * i * i), (7 + 4.4 * i, 562 + 1.6 * i * i), 2.6, 1.6), 8.0 - 0.5 * (i % 2))
    put(capsule(x, y, (0, 566), (0, 590), 2.6, 3.0), 8.6)
    put(capsule(a, y, (3.5, 597), (17.5, 591.5), 3.9, 2.8), 10.8)  # the brow
    put(capsule(x, y, (0, 594), (0, 613), 2.7, 4.3), 13.0)
    put(capsule(a, y, (3.2, 613.5), (3.6, 614.0), 2.6), 11.4)
    put(capsule(a, y, (13.5, 608), (15.5, 615), 5.0, 3.4), 9.4)  # the cheeks
    put(capsule(a, y, (2.0, 619.5), (15.0, 627.5), 3.4, 1.7), 11.6)
    put(capsule(x, y, (-3.5, 625.5), (3.5, 625.5), 2.0), 9.6)
    for i in range(8):
        t = i / 7.0
        put(capsule(a, y, (1.4 + 17.0 * t, 630 - 11 * t * t), (1.0 + 9.5 * t, 660 - 9 * t), 2.6, 1.3), 9.8 - 1.8 * (i % 2) - 1.5 * t)
    high -= 4.6 * capsule(a, y, (7.4, 602.4), (13.2, 601.0), 2.9)
    high += 2.0 * capsule(a, y, (9.4, 602.0), (11.0, 601.8), 1.7)
    return high


def picture():
    x, y = np.meshgrid((np.arange(W) + 0.5) / FINE + X0, (np.arange(H) + 0.5) / FINE)
    a = np.abs(x)
    out, slit = outer(y), inner(y)
    d = np.minimum(out - a, 60)  # from the edge, straight across
    lean = np.sqrt(1 + np.gradient(outer(np.arange(H) / FINE), 1 / FINE)[:, None] ** 2)
    d = d / np.minimum(lean, 3.2)
    e = np.where(y < 193, a + (193 - y) * 0.02, a - slit)
    grain = noise(H, W, (90, 4), 31) + 0.5 * noise(H, W, (40, 2), 32)
    wear = 0.55 * noise(H, W, (120, 22), 33) + 0.35 * noise(H, W, (36, 12), 34) + 0.5 * grain
    # Steel all round it, brighter towards the edge.
    colour = blend(np.ones((H, W, 1)) * STEEL * (1 + 0.22 * grain + 0.20 * wear)[..., None], step(9.5 - d, 0, 7), BRIGHT * 0.96)
    height = -0.20 * np.clip(9.5 - d, 0, 9.5) + 0.5 * grain
    shine = np.full((H, W), 0.9)
    # The gold in it. It begins in a point below the tip and ends at the first barbs; on the prongs it begins again.
    ridge = np.where(y < 205, 2.4, 3.4)
    top = step(d, 10.2, 11.4) * step(e, ridge, ridge + 1.0) * step(y, 26, 30) * (1 - step(y + 0.35 * (a - 20), 380, 383))
    foot = step(d, 4.2, 5.4) * step(e, 2.6, 3.6) * step(y + 0.45 * (a - 20), 400, 403) * (1 - step(y - 0.25 * (a - 15), 458, 461))
    gold = np.maximum(top, foot)
    high = ornament(x, y)
    plain = blend(np.ones((H, W, 1)) * GOLD * (1.02 + 0.12 * wear + 0.05 * grain)[..., None], np.clip(-wear * 0.35 - 0.05, 0, 0.2), DEEP * 1.8)
    # It is brightest in its middle, and darker towards the point and the scrolls.
    plain = blend(plain, 0.75 * np.exp(-((y - 210) / 90.0) ** 2) * (0.55 + 0.45 * np.cos((a - 24) / 9.0)), PALE * 1.03)
    plain = blend(plain, 0.30 * (1 - step(y, 40, 130)), GOLD * 0.72)
    ground = step(y, 316, 330) * (1 - step(y, 392, 396)) + step(y, 398, 404)
    plain = blend(plain, np.clip(ground * (1 - 1.6 * high), 0, 1) * 0.62, DEEP)
    plain = blend(plain, step(high, 0.15, 0.6), PALE)
    colour = blend(colour, gold, plain)
    height = height * (1 - gold) + gold * (-1.1 + 1.1 * high + 0.5 * wear)
    rim = np.clip(step(d, 8.2, 9.2) * (1 - step(d, 10.2, 11.0)) * step(y, 22, 26) * (1 - step(y, 384, 388)), 0, 1)
    colour, height = blend(colour, rim, BRIGHT), height + 0.7 * rim
    middle = (1 - step(a, 1.4, 2.4)) * step(y, 18, 30) * (1 - step(y, 192, 196))
    colour, height = blend(colour, middle, BRIGHT), height + 1.2 * middle
    # The head.
    low = step(y, 520, 524)
    out_there = relief(x, y)
    body = blend(np.ones((H, W, 1)) * GOLD * (1 + 0.20 * wear)[..., None], np.clip(1.0 - out_there / 6.4, 0, 1) * 0.82, DEEP)
    body = blend(body, np.clip((out_there - 7.5) / 5.0, 0, 0.7), PALE)
    colour = blend(colour, low, body)
    height = height * (1 - low) + low * out_there * 0.95
    shine = shine * (1 - low) + low * 0.75
    done = lit(colour, height, shine, 1.15)
    # What shines: along the slit, in the scrolls and at the edges, like the sky.
    light = np.exp(-np.clip(e, 0, 99) / 2.4) * step(y, 60, 200) * (1 - low) * 0.9
    light = np.maximum(light, 0.62 * high * gold)
    light = np.maximum(light, 0.55 * np.exp(-np.clip(d, 0, 99) / 1.5) * (1 - low) * step(y, 0, 4))
    light = np.maximum(light, low * 1.0 * capsule(a, y, (8.0, 602.2), (12.6, 601.2), 2.3))
    return done, light


def patchwork(sheet, bright):
    w, h = STRIP[1], STRIP[0]
    x, y = np.meshgrid(np.linspace(0, 1, w, endpoint=False), np.linspace(640, LOW, h))
    wear = noise(h, w, (30, 12), 41)
    front = np.abs(np.cos(x * 2 * math.pi))  # 1 in the middle of either side
    # Steel down the middle between two bands of gold, and a leaf of gold in the steel.
    seam = 0.72 + 0.16 * step(y, 676, 690) - 0.5 * step(y, 706, 712)
    middle = step(front, seam, seam + 0.05) * (1 - step(y, 712, 716))
    leaf = step(front, 0.955, 0.975) * step(y, 682, 690) * (1 - step(y, 704, 708))
    colour = blend(np.ones((h, w, 1)) * GOLD * (1 + 0.3 * wear)[..., None], middle, BRIGHT * 0.94)
    colour = blend(colour, leaf, GOLD * 0.9)
    line = np.exp(-((front - seam) / 0.03) ** 2) * (1 - step(y, 712, 716))
    colour = blend(colour, np.clip(line, 0, 1) * 0.75, DEEP * 0.7)
    ax, ay = HAFT_AT
    sheet[ay:ay + h, ax:ax + w] = lit(colour, 1.6 * middle - 1.2 * line + wear, np.full((h, w), 0.9))
    bright[ay:ay + h, ax:ax + w] = 0.45 * line
    x, y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, 320))
    wear = noise(320, w, (30, 12), 42)
    ax, ay = HORN_AT  # steel above, gold below, and steel at the point
    up = np.sin(x * 2 * math.pi)
    steel = np.maximum(step(up, 0.05, 0.35), step(y + 0.10 * wear, 0.74, 0.86))
    rim = np.exp(-((up - 0.2) / 0.10) ** 2) * (1 - step(y, 0.74, 0.86))
    colour = blend(blend(np.ones((320, w, 1)) * GOLD * (1 + 0.3 * wear)[..., None], steel, BRIGHT), rim * 0.7, DEEP)
    sheet[ay:ay + 320, ax:ax + w] = lit(colour, wear - 1.5 * rim, np.full((320, w), 0.9))
    bright[ay:ay + 320, ax:ax + w] = 0.5 * step(y, 0.70, 1.0) + 0.25 * steel
    ax, ay = STEEL_AT
    wear = noise(200, w, (60, 5), 43)
    sheet[ay:ay + 200, ax:ax + w] = np.ones((200, w, 1)) * STEEL * (1 + 0.3 * wear)[..., None]
    bright[ay:ay + 200, ax:ax + w] = 0.75
    x, y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, 200))
    ax, ay = GOLD_AT  # skin of gold, with sinews in it
    wear = noise(200, w, (24, 9), 44)
    sinew = np.sin(x * 7 * 2 * math.pi + 2.0 * np.sin(y * 9)) * 0.5 + np.sin(y * 38) * 0.3
    sheet[ay:ay + 200, ax:ax + w] = lit(blend(np.ones((200, w, 1)) * GOLD * 1.06 * (1 + 0.25 * wear)[..., None], np.clip(-sinew - 0.35, 0, 0.4), DEEP * 1.7), 0.7 * sinew + wear, np.full((200, w), 0.8))
    ax, ay = BALL_AT
    sheet[ay:ay + 120, ax:ax + w] = np.ones((120, w, 1)) * BRIGHT * (0.92 + 0.12 * noise(120, w, (20, 20), 45))[..., None]
    ax, ay = HOOD_AT  # a face that looks out of its hood
    u, v = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, 200))
    k = np.abs(u)
    skin = 0.9 * capsule(k, v, (0.0, -0.30), (0.0, 0.42), 0.52, 0.34)
    skin = np.maximum(skin, 1.35 * capsule(k, v, (0.06, -0.20), (0.40, -0.26), 0.10, 0.07))
    skin = np.maximum(skin, 1.55 * capsule(k, v, (0.0, -0.20), (0.0, 0.14), 0.07, 0.11))
    skin = np.maximum(skin, 1.25 * capsule(k, v, (0.0, 0.34), (0.16, 0.36), 0.08, 0.05)) - 1.1 * capsule(k, v, (0.16, -0.08), (0.30, -0.10), 0.09) - 0.9 * capsule(k, v, (0.0, 0.27), (0.14, 0.28), 0.04)
    hood = step(np.hypot(u / 0.92, (v + 0.02) / 0.98), 0.70, 0.76)
    colour = blend(np.ones((200, w, 1)) * DEEP * 1.55 * (0.7 + 0.5 * np.clip(skin, 0, 2))[..., None], hood, GOLD * 1.05)
    sheet[ay:ay + 200, ax:ax + w] = lit(colour, 7 * skin * (1 - hood) + 9 * hood, np.full((200, w), 0.6))


# ---------------------------------------------------------------------------------------------------------------- the mesh
def blade():
    rows = np.unique(np.concatenate([np.array([0, 1.5, 3, 7, 12, 19, 26, 35, 44, 53, 62, 74, 85, 97, 110, 140, 170, 193, 198, 206, 218, 235, 252, 290, 330, 345, 358, 366, 372, 376, 381, 386, 392, 398, 403, 411, 420, 430, 440, 447, 452, 456, 459, 461.5, 464, 472, 480, 488, 495, 501])]))
    grid, z = [], []
    for y in rows:
        o, i, t = float(outer(y)), float(inner(y)), float(thick(y))
        w = max(1e-3, o - i)
        off = np.array([0, 2.5, 7.0, 9.6, 11.2, 16, 22, 1e9, 1e9])
        off = np.minimum(off * min(1.0, w / 30.0), w)
        off[7], off[8] = max(off[6], w - 2.6), w
        x = o - off
        d = off / max(0.25, min(1.0, w / 30.0))
        high = t * (0.10 + 0.90 * np.clip(d / 9.6, 0, 1) ** 0.85)
        high = np.where((d > 10.6) & (off < w - 1.5), high - 1.3 * min(1.0, t / 6.0), high)
        grid.append(np.stack([x, np.full(9, y)], -1))
        z.append(high)
    grid, z = np.array(grid), np.array(z)
    for sx in (1, -1):
        for sz in (1, -1):
            for i in range(len(rows) - 1):
                for j in range(8):
                    four = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                    quads.append(([(sx * grid[c][0], grid[c][1], sz * z[c]) for c in four], [plane((sx * grid[c][0], grid[c][1])) for c in four], (sx * grid[i, j][0], grid[i, j][1], -sz * 60.0)))
        for i in range(len(rows) - 1):
            for j, to in ((0, -40.0), (8, 40.0)):  # the edge itself, and the wall of the slit
                if j == 8 and rows[i] < 193:
                    continue
                a, b = grid[i, j], grid[i + 1, j]
                u = (STEEL_AT[0] + 60) / SHEET_W, (STEEL_AT[1] + 100) / SHEET_H
                quads.append(([(sx * a[0], a[1], -z[i, j]), (sx * a[0], a[1], z[i, j]), (sx * b[0], b[1], z[i + 1, j]), (sx * b[0], b[1], -z[i + 1, j])], [u if j else plane((sx * (a[0] - 0.6), a[1]))] * 4, (sx * (a[0] + (to if j == 0 else 40.0)), a[1], 0.0)))


def guard():
    rows, turns = np.linspace(545, 654, 48), 36
    ring = []
    for y in rows:
        w, t = float(wide(y)), float(deep(y))
        line = []
        for k in range(turns + 1):
            a = math.pi * (k / turns - 0.5)
            s, c = math.sin(a), math.cos(a)
            f = (abs(s) ** 2.3 + abs(c) ** 2.3) ** (-1 / 2.3)
            x = w * s * f
            line.append((x, y, t * c * f + float(relief(np.array([x]), np.array([y]))[0]) * 0.62 * min(1.0, c * 2.2)))
        ring.append(line)
    for side in (1, -1):
        for i in range(len(rows) - 1):
            for k in range(turns):
                four = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
                quads.append(([(ring[r][q][0], ring[r][q][1], side * ring[r][q][2]) for r, q in four], [plane(ring[r][q]) for r, q in four], (0.0, rows[i], 0.0)))


def patch(at, high):
    return lambda i, t: ((at[0] + 4 + 112 * t) / SHEET_W, (at[1] + 4 + (high - 8) * min(1.0, i / 12.0)) / SHEET_H)


def limb(points, radii, flat=1.0, at=None, high=200, n=4, sides=8):
    """Through these points, as thick as that."""
    p = np.array(points, float)
    k = np.linspace(0, len(p) - 1, (len(p) - 1) * n + 1)
    path = np.stack([np.interp(k, np.arange(len(p)), p[:, i]) for i in range(3)], -1)
    if len(p) > 2:  # rounder
        for _ in range(2):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    path += np.linspace(0, 1e-4, len(path))[:, None]
    tube(path, np.interp(k, np.arange(len(p)), radii), patch(at or GOLD_AT, high), sides=sides, flat=flat, ends=(True, True))


def ball(middle, radii, uv, rows=8, sides=12):
    middle, radii = np.array(middle, float), np.array(radii, float)

    def at(i, k):
        a, b = math.pi * i / rows, 2 * math.pi * k / sides
        return np.array([math.sin(a) * math.sin(b), -math.cos(a), math.sin(a) * math.cos(b)])
    for i in range(rows):
        for k in range(sides):
            four = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]
            quads.append(([tuple(middle + radii * q) for q in four], [uv(q) for q in four], tuple(middle)))


def smooth_ball(at, high):
    return lambda q: ((at[0] + 60 + 9 * q[0]) / SHEET_W, (at[1] + high / 2 + 9 * q[1]) / SHEET_H)


def figures():
    """Three of them on either side hold up the blade; hoods with a face in them look outwards."""
    gold, steel = smooth_ball(GOLD_AT, 200), smooth_ball(BALL_AT, 120)
    for sz in (1, -1):
        # The one in the middle: head, chest, belly, and both arms at the prongs.
        ball((0, 506, sz * 9), (5.0, 6.4, 5.2), gold)
        limb([(0, 512, sz * 9), (0, 519, sz * 10), (0, 528, sz * 10.5), (0, 540, sz * 11), (0, 552, sz * 13), (0, 562, sz * 17)], [4.5, 10.8, 10.2, 6.6, 7.4, 6], 0.72, sides=12)
        for sx in (1, -1):
            ball((sx * 5.0, 519, sz * 15.5), (5.0, 4.4, 3.2), gold)
            limb([(sx * 8, 516, sz * 10), (sx * 13.5, 504, sz * 10), (sx * 11.5, 484, sz * 10), (sx * 9.5, 466, sz * 9)], [4.4, 3.9, 3.2, 2.5])
            ball((sx * 9.5, 465, sz * 9), (3.2, 3.6, 3.2), gold)
            # Those at the sides, with their backs bent under it.
            ball((sx * 28, 531, sz * 17), (4.6, 5.6, 4.8), gold)
            limb([(sx * 28, 536, sz * 16), (sx * 29.5, 544, sz * 17), (sx * 30.5, 554, sz * 18), (sx * 27, 566, sz * 19), (sx * 23, 576, sz * 21)], [5.0, 10.4, 9.6, 6.6, 6.0], 0.8, sides=12)
            limb([(sx * 23, 541, sz * 17), (sx * 18.5, 531, sz * 16), (sx * 21, 515, sz * 13), (sx * 23, 496, sz * 9)], [4.2, 3.7, 3.0, 2.3])
            limb([(sx * 35, 542, sz * 16), (sx * 38, 531, sz * 14), (sx * 32, 516, sz * 11), (sx * 27, 500, sz * 8)], [4.0, 3.5, 2.9, 2.2])
    for sx in (1, -1):
        def face(q, sx=sx):
            return (HOOD_AT[0] + 60 + 56 * q[2]) / SHEET_W, (HOOD_AT[1] + 100 + 96 * q[1]) / SHEET_H
        ball((sx * 38, 491, 0), (12.5, 20, 13), face, 12, 16)
        limb([(sx * 24, 470, 0), (sx * 34, 469, 0), (sx * 44, 473, 0), (sx * 52, 480, 0), (sx * 55, 473, 0)], [3, 6, 6.5, 4, .4], 1.5)  # the hood runs out into a point
        limb([(sx * 40, 474, 11), (sx * 49, 484, 11), (sx * 50, 498, 9), (sx * 43, 511, 5)], [2.6, 3.0, 2.8, 1.2])
        limb([(sx * 40, 474, -11), (sx * 49, 484, -11), (sx * 50, 498, -9), (sx * 43, 511, -5)], [2.6, 3.0, 2.8, 1.2])
        limb([(sx * 30, 512, 0), (sx * 34, 530, 0), (sx * 33, 556, 0)], [7, 9, 12], 1.1, sides=12)  # what is behind them all
        ball((sx * 12.0, 725, 0), (5.2, 7.0, 5.2), steel)
    limb([(0, 548, 0), (0, 560, 0), (0, 572, 0)], [10, 14, 16], sides=12)
    ball((0, 717, 5.5), (5.6, 10, 4.2), steel)
    ball((0, 717, -5.5), (5.6, 10, 4.2), steel)
    ball((0, 742, 0), (6.4, 6.4, 5.4), steel)


def horns():
    def horn(line, r, flat, blunt=0.3, sides=12):
        n = 10
        p = np.array(line, float)
        way = curve([q[:2] for q in p], 4)
        far = np.linspace(0, 1, n + 1)
        path = np.stack([np.interp(far, np.linspace(0, 1, len(way)), way[:, k]) for k in (0, 1)] + [np.interp(far, np.linspace(0, 1, len(p)), p[:, 2])], -1)
        halves = [max(blunt, r * (1 - (k / n) ** 1.35)) for k in range(n + 1)]
        for sx in (1, -1):
            # Its steel looks upwards on both sides.
            tube(path * (sx, 1, 1), halves, lambda i, t: ((HORN_AT[0] + 4 + 112 * ((t if sx > 0 else 1 - t) % 1.0)) / SHEET_W, (HORN_AT[1] + 4 + 310 * i / n) / SHEET_H), sides=sides, flat=flat, ends=(False, True))
    horn([(28, 527, 0), (42, 533, 0), (54, 528, 0), (59, 512, 0)], 7.5, 0.85)
    horn([(30, 566, 0), (50, 562, 0), (65, 555, 0), (77, 545, 0)], 13.0, 0.75)
    horn([(26, 609, 0), (44, 609, 0), (60, 610.5, 0), (74, 611.5, 0)], 13.5, 0.75, 1.6)
    horn([(18, 628, 0), (25, 635, 0), (31, 640, 0), (36, 644, 0)], 7.0, 0.8)
    for sx in (1, -1):  # feathers under the upper ones
        for i in range(6):
            t = i / 5.0
            limb([(sx * (30 + 2 * t), 566 + 5 * t, 0), (sx * (52 - 8 * t), 568 + 14 * t, 0), (sx * (72 - 24 * t), 563 + 32 * t, 0)], [3.6, 4.2, .5], 1.9 - 0.5 * t)


def finish():
    unit = LENGTH * 16.0 / LOW
    corners = np.array([q[0] for q in quads], float)
    flat = np.stack([corners[..., 0], HAND - corners[..., 1], corners[..., 2]], -1) * unit
    back = np.array([q[2] for q in quads], float)
    back = np.stack([back[:, 0], HAND - back[:, 1], back[:, 2]], -1) * unit
    uvs = np.array([q[1] for q in quads], float)
    face = np.cross(flat[:, 2] - flat[:, 0], flat[:, 3] - flat[:, 1])
    turned = np.einsum('ij,ij->i', face, flat.mean(1) - back) < 0
    flat[turned], uvs[turned], face[turned] = flat[turned][:, ::-1], uvs[turned][:, ::-1], -face[turned]
    size = np.linalg.norm(face, axis=1, keepdims=True)
    keep = size[:, 0] > 1e-7
    flat, face, uvs = flat[keep], (face / np.maximum(size, 1e-12))[keep], uvs[keep]
    around, keys = {}, np.round(flat * 400).astype(int)
    for i in range(len(flat)):
        for c in range(4):
            around.setdefault(tuple(keys[i, c]), []).append(i)
    normals = np.zeros_like(flat)
    for i in range(len(flat)):
        for c in range(4):
            near = face[around[tuple(keys[i, c])]]
            n = near[near @ face[i] > 0.74].sum(0)
            normals[i, c] = n / np.linalg.norm(n)
    print('the sword: %d quads, one point is %.4f, the tip is %.2f and the end %.2f from the hand (sixteenths), the blade begins at %.2f' % (len(flat), unit, HAND * unit, (LOW - HAND) * unit, (HAND - 470) * unit))
    return flat, uvs, normals


if __name__ == '__main__':
    blade()
    guard()
    figures()
    horns()
    line = [(0.0, y, 0.0) for y in np.concatenate([np.arange(644, 749, 3.0), [749, 750.5, 752]])]
    tube(line, [float(haft(p[1])) for p in line], lambda i, t: ((HAFT_AT[0] + STRIP[1] * min(t, 0.995)) / SHEET_W, (HAFT_AT[1] + (line[i][1] - 640) / (LOW - 640) * (STRIP[0] - 2)) / SHEET_H), sides=20, flat=0.52)
    sheet, bright = np.zeros((SHEET_H, SHEET_W, 3)), np.zeros((SHEET_H, SHEET_W))
    sheet[:H, :W], bright[:H, :W] = picture()
    sheet[H:, :W] = sheet[H - 1, :W]
    patchwork(sheet, bright)
    skin = np.dstack([sheet, np.full(sheet.shape[:2], 255.0)])
    soft = np.asarray(Image.fromarray((np.clip(bright, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.0)), float) / 255.0
    bright = np.clip(np.maximum(bright, 0.8 * soft), 0, 1)
    sky = np.dstack([70 + 170 * bright ** 2, 200 + 52 * bright, np.full(bright.shape, 255.0), 255 * bright ** 1.15])
    folder = os.path.join(OUT, 'textures', 'entity')
    os.makedirs(folder, exist_ok=True)
    Image.fromarray(np.round(np.clip(skin, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'olympus.png'))
    Image.fromarray(np.round(np.clip(sky, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'olympus_glow.png'))
    mesh = finish()
    smith.save_mesh(os.path.join(OUT, 'olympus.bin'), *mesh)
    shining = []
    for i, uv in enumerate(mesh[1]):
        x0, y0 = np.floor(uv.min(0) * (SHEET_W, SHEET_H)).astype(int)
        x1, y1 = np.ceil(uv.max(0) * (SHEET_W, SHEET_H)).astype(int) + 1
        if bright[max(0, y0):y1, max(0, x0):x1].max(initial=0.0) > 0.05:
            shining.append(i)
    print(len(shining), 'of them shine')
    smith.save_mesh(os.path.join(OUT, 'olympus_glow.bin'), *(part[shining] for part in mesh))
    if os.environ.get('PREVIEW'):
        middle = (mesh[0][..., 1].max() + mesh[0][..., 1].min()) / 2
        looks = [smith.look(*mesh, skin, sky * (1, 1, 1, s), yaw, 34, (w, 1330), (0, middle)) for yaw, w, s in ((0.0, 420, 0.0), (0.0, 420, 0.7), (1.571, 300, 0.0), (0.7, 420, 0.4))]
        looks.append(smith.look(*mesh, skin, sky * (1, 1, 1, 0.3), 0.35, 92, (820, 1330), (0, 3.2), 0.12))
        Image.fromarray(np.concatenate(looks, 1).astype('uint8'), 'RGB').save(os.environ['PREVIEW'])
