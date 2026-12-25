"""One of the Blades of Chaos, modelled after the photograph of the real one and painted, in the same way as the axe (leviathan.py).

Everything is measured in the points of that photograph: x to the cutting edge, y down along the handle, z to the side.
Run it from the folder of the mod: python3 tools/blades.py      (PREVIEW=picture.png to have a look at it)
"""
import math
import os

import numpy as np
from PIL import Image

import leviathan as L
from leviathan import along, away, blend, curve, draw_lines, knots, lit, noise, patch, signs, step, walk

OUT = os.environ.get('BLADE_OUT') or L.OUT
LENGTH = 1.32  # of the whole blade, in blocks
TOP = np.array([80.5, 262.0])
SHORT, SLIM = 0.86, 0.86  # the handle is so much shorter and thinner than in the photograph


def low(q):
    """A place on the handle, after it has been made shorter."""
    q = np.asarray(q, float)
    return np.where(q[..., 1:2] > TOP[1], TOP + (q - TOP) * SHORT, q)


HAND = low(np.array([71.5, 303.0]))  # where his fist is
RING = low(np.array([58.0, 368.0]))  # where the chain is fastened
LEAN = math.radians(10.7)  # so far the handle leans in the photograph

EDGE = curve([(62, 21), (77, 24), (93, 31), (109, 41), (124, 54), (139, 71), (152, 90), (163, 110), (172, 129), (180, 147)])
INNER = curve([(62, 21), (71, 31), (80, 44), (87, 58), (90, 72), (88.5, 88), (85, 103), (79, 113), (69, 119.5)])[:-1].tolist() + curve([(69, 119.5), (78, 127), (82, 140), (84, 155), (87, 170), (88, 190), (88, 215)]).tolist()
INNER = np.array(INNER)
NOTCH = curve([(180, 147), (169, 137), (158, 131.5), (149, 131), (143.5, 138), (142.5, 150), (145, 161), (149, 171)])
LOWER = curve([(149, 171), (139, 175.5), (133, 186), (130.5, 200), (127, 210), (124, 226)])
OUTER = np.concatenate([NOTCH[:-1], LOWER])

HEAD = np.array(curve([(61, 243), (57.5, 229), (58, 215), (62, 201), (67, 189), (72, 176), (81, 162), (87, 167), (90, 180), (91, 196), (99, 207), (106, 219), (113, 229), (112, 241), (105, 251), (90, 256), (73, 253), (61, 243)], 6))

FINE = 3.0
X0, Y0, X1, Y1 = 54.0, 16.0, 186.0, 262.0
W, H = int((X1 - X0) * FINE), int((Y1 - Y0) * FINE)
ROUND, LONG = 150, 330
L.SHEET_W, L.SHEET_H = 760, H + 14
GOLD_AT = (W + 20, 380)
GRIP_AT = (W + 14, 10)
CLAW_AT = (W + 176, 10)
CLAW_W, CLAW_H = 120, 200
STEEL, SILVER, GOLD, DARK = np.array([50, 50, 58.]), np.array([176, 182, 194.]), np.array([196, 144, 64.]), np.array([62, 36, 12.])


def plane(p):
    return ((p[0] - X0) * FINE + 4) / L.SHEET_W, ((p[1] - Y0) * FINE + 4) / L.SHEET_H


def outline(p):
    """How far it is to each of the edges."""
    return away(p, EDGE)[0], away(p, INNER)[0], away(p, OUTER)[0]


def thick(p):
    e, i, o = outline(np.asarray(p, float))
    near = np.minimum(np.minimum(e / 8.0, i / 12.0), o / 11.0)
    return 0.10 + 3.3 * np.clip(near, 0, 1) ** 0.85 + 1.0 * step(np.asarray(p)[..., 1], 150, 230)


def sheet(grid):
    z = thick(grid)
    for side in (1, -1):
        for i in range(grid.shape[0] - 1):
            for j in range(grid.shape[1] - 1):
                four = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                L.quads.append(([(*grid[c], side * z[c]) for c in four], [plane(grid[c]) for c in four], (*grid[i, j], -side * 50.0)))


def share_of(line, point):
    far = walk(line)
    return far[np.argmin(np.hypot(*(line - np.asarray(point, float)).T))] / far[-1]


def steel():
    """The body as rows from one side to the other, and the barb as a piece of its own."""
    cut, corner = np.array([157.5, 100.0]), np.array([149.0, 131.0])
    right = np.concatenate([OUTER[::-1][:np.argmin(np.hypot(*(OUTER[::-1] - corner).T)) + 1], EDGE[::-1][np.argmin(np.hypot(*(EDGE[::-1] - cut).T)):]])
    left = INNER[::-1]
    keys = [((88, 215), (124, 226)), ((86.5, 168), (131, 196)), ((83, 146), (149, 171)), ((79, 129), (142.5, 150)), ((69, 119.5), (149, 131)), ((82, 109), (157.5, 100)), ((89, 88), (143, 77)), ((88.5, 65), (118, 48.5)), ((79, 43), (92, 30.5)), ((62, 21), (62, 21))]
    a, b = [share_of(left, k[0]) for k in keys], [share_of(right, k[1]) for k in keys]
    rows = np.concatenate([np.linspace(i, i + 1, 5)[:-1] for i in range(len(keys) - 1)] + [[len(keys) - 1.0]])
    at_l, at_r = along(left, np.interp(rows, range(len(a)), a)), along(right, np.interp(rows, range(len(b)), b))
    u = np.array([0, 0.03, 0.08, 0.15, 0.24, 0.36, 0.5, 0.64, 0.76, 0.85, 0.92, 0.97, 1.0])[None, :, None]
    sheet(at_l[:, None] * (1 - u) + at_r[:, None] * u)
    top = EDGE[np.argmin(np.hypot(*(EDGE - cut).T)):]
    low = NOTCH[:np.argmin(np.hypot(*(NOTCH - corner).T)) + 1][::-1]
    v = np.array([0, 0.06, 0.16, 0.32, 0.5, 0.68, 0.84, 0.94, 1.0])[:, None, None]
    t, b2 = along(top, np.linspace(0, 1, 13))[None], along(low, np.linspace(0, 1, 13))[None]
    sheet(t * (1 - v) + b2 * v)


def dragon():
    """The head as a relief: high in the middle, round to the rim. Cells, cut off where the outline is."""
    size = 2.6
    lo, hi = HEAD.min(0) - size, HEAD.max(0) + size
    xs, ys = np.arange(lo[0], hi[0] + size, size), np.arange(lo[1], hi[1] + size, size)
    p = np.stack(np.meshgrid(xs, ys), -1)
    d = away(p, HEAD)[0]
    inner = np.array([[L.inside(x, y) for x, y in row] for row in p]) if hasattr(L, 'inside') else np.array([[within(q, HEAD) for q in row] for row in p])
    d = np.where(inner, d, -d)

    def high(q):
        near = max(0.0, away(np.asarray(q)[None], HEAD)[0][0])
        dome = 11.5 * math.sqrt(max(0.0, 1 - (1 - min(1.0, near / 17.0)) ** 2))
        ridge = 2.2 * math.exp(-(away(np.asarray(q)[None], CREST)[0][0] / 3.0) ** 2) * min(1.0, near / 6.0)
        return 2.4 + dome * (0.55 + 0.45 * float(step(np.asarray(q)[1], 160, 205))) + ridge
    memory = {}

    def z(q):
        key = (round(q[0], 2), round(q[1], 2))
        if key not in memory:
            memory[key] = high(q)
        return memory[key]
    for i in range(len(ys) - 1):
        for j in range(len(xs) - 1):
            ring = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            cell, cuts = [], []
            for a, b in zip(ring, ring[1:] + ring[:1]):
                if d[a] >= 0:
                    cell.append(tuple(p[a]))
                if (d[a] >= 0) != (d[b] >= 0):
                    t = d[a] / (d[a] - d[b])
                    on = tuple(p[a] + (p[b] - p[a]) * t)
                    cell.append(on)
                    cuts.append(on)
            if len(cell) < 3:
                continue
            pieces = [cell[:4] if len(cell) >= 4 else cell + cell[-1:]] + ([[cell[0], cell[3], cell[4], cell[-1]]] if len(cell) > 4 else [])
            for side in (1, -1):
                for four in pieces:
                    L.quads.append(([(*q, side * z(q)) for q in four], [plane(q) for q in four], (*four[0], -side * 60.0)))
            if len(cuts) == 2:
                a, b = cuts
                L.quads.append(([(*a, -z(a)), (*b, -z(b)), (*b, z(b)), (*a, z(a))], [plane(a)] * 4, (84.0, 216.0, 0.0)))


def within(q, line):
    hit = False
    for (x0, y0), (x1, y1) in zip(line, np.roll(line, -1, 0)):
        if (y0 > q[1]) != (y1 > q[1]) and q[0] < (x1 - x0) * (q[1] - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


CREST = curve([(64, 236), (63, 220), (67, 204), (73, 190), (79, 175)])
EYE = np.array([74.0, 214.0])


def gold_uv(at=(0, 0)):
    return ((GOLD_AT[0] + 40 + at[0]) / L.SHEET_W, (GOLD_AT[1] + 40 + at[1]) / L.SHEET_H)


def horn(path, halves, side=(0.0, 0.0, 1.0)):
    c = np.array(path, float)
    L.claw(c, halves, np.array(side), gold_uv())


def smooth(path, halves, sides=12, claw=False, closed=False):
    """Plain polished gold, round, and round at its end."""
    c = np.array(path, float)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    way = np.gradient(c, axis=0)
    if closed:
        way[0] = way[-1] = way[0] + way[-1]
    def uv(k, t):
        if claw:
            return (CLAW_AT[0] + 2 + (CLAW_W - 4) * t) / L.SHEET_W, (CLAW_AT[1] + 2 + (CLAW_H - 4) * far[k] / far[-1]) / L.SHEET_H
        back = (far[k] * 1.6) % 156  # to and fro, so that there is no seam
        return (GOLD_AT[0] + 6 + 126 * t) / L.SHEET_W, (GOLD_AT[1] + 6 + min(back, 156 - back)) / L.SHEET_H
    rings = []
    for q, w, h in zip(c, way, halves):
        w = w / np.linalg.norm(w)
        side = np.cross(w, [0, 0, 1.0])
        side = side / np.linalg.norm(side) if np.linalg.norm(side) > 1e-3 else np.array([1.0, 0, 0])
        up = np.cross(side, w)
        rings.append([q + h * (math.cos(a) * side + math.sin(a) * up) for a in np.linspace(0, 2 * math.pi, sides + 1)])
    for k in range(len(rings) - 1):
        for j in range(sides):
            uvs = [uv(k, j / sides), uv(k, (j + 1) / sides), uv(k + 1, (j + 1) / sides), uv(k + 1, j / sides)]
            L.quads.append(([tuple(rings[k][j]), tuple(rings[k][j + 1]), tuple(rings[k + 1][j + 1]), tuple(rings[k + 1][j])], uvs, tuple((c[k] + c[k + 1]) / 2)))


def ribbed(path, halves, sides=10):
    """A tube with scales on it."""
    c = np.array(path, float)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    uv = lambda r, t: ((GOLD_AT[0] + 4 + 130 * t) / L.SHEET_W, (GOLD_AT[1] + 100 + (far[r] * 2.2) % 200) / L.SHEET_H)
    way = np.gradient(c, axis=0)
    rings = []
    for q, w, h in zip(c, way, halves):
        w = w / np.linalg.norm(w)
        side = np.cross(w, [0, 0, 1.0])
        side /= np.linalg.norm(side)
        up = np.cross(side, w)
        rings.append([q + h * (math.cos(a) * side + math.sin(a) * up) for a in np.linspace(0, 2 * math.pi, sides + 1)])
    for r in range(len(rings) - 1):
        for k in range(sides):
            L.quads.append(([tuple(rings[r][k]), tuple(rings[r][k + 1]), tuple(rings[r + 1][k + 1]), tuple(rings[r + 1][k])], [uv(r, k / sides), uv(r, (k + 1) / sides), uv(r, (k + 1) / sides) if False else ((GOLD_AT[0] + 4 + 130 * (k + 1) / sides) / L.SHEET_W, uv(r, 0)[1] + 2.2 * (far[r + 1] - far[r]) / L.SHEET_H), ((GOLD_AT[0] + 4 + 130 * k / sides) / L.SHEET_W, uv(r, 0)[1] + 2.2 * (far[r + 1] - far[r]) / L.SHEET_H)], tuple((c[r] + c[r + 1]) / 2)))


def flat(points, z=0.0):
    return [(x, y, z) for x, y in points]


def tail():
    one = curve([(103, 240), (108, 250), (117, 258), (128, 261), (139, 256), (146, 245), (149, 234), (152, 222)], 5)
    two = curve([(102, 238), (109, 230), (118, 223), (129, 222), (139, 228), (145, 239), (146, 254), (143, 272)], 5)
    n = len(one)
    fat = lambda n: 6.0 * (1 - np.linspace(0, 1, n) ** 2.2) ** 0.8 + 0.25
    ribbed(np.c_[one, np.linspace(0, -3.4, n)], fat(n))
    ribbed(np.c_[two, np.linspace(0, 3.4, len(two))], fat(len(two)))
    for line, z, outside in ((one, -1.6, 1), (two, 1.6, -1)):
        way = np.gradient(line, axis=0)
        way /= np.linalg.norm(way, axis=1)[:, None]
        for k in range(7, len(line) - 8, 3):  # the spines of its back
            out = np.array([-way[k][1], way[k][0]]) * outside
            root = line[k] + out * 4.0
            tip = root + out * 6.5 - way[k] * 3.4
            horn([(*root, z), (*(root * 0.45 + tip * 0.55 + out * 0.8), z), (*tip, z)], [1.7, 1.0, 0.2])


def fangs():
    for side in (1, -1):
        # The claws lie close together along the inner side of the steel and end in sharp points.
        for root, tip, z, fat in (((73, 190), (74.5, 157), 4.4, 3.3), ((79, 191), (80, 148), 6.2, 3.7), ((85.5, 195), (87.5, 154), 6.6, 3.5), ((91, 203), (96, 168), 6.0, 3.1)):
            root, tip = np.array(root, float), np.array(tip, float)
            line = curve([root + np.array([-0.6, 7.0]), root, root * 0.5 + tip * 0.5 + np.array([-1.9, 0.0]), tip * 0.85 + root * 0.15 + np.array([-1.0, 0.0]), tip], 4)
            t = np.linspace(0, 1, len(line))
            smooth(np.c_[line, side * (z + 1.8 * np.sin(np.pi * np.minimum(1, t * 1.2)) - 3.6 * t ** 2.2)], fat * (1 - t ** 1.7) + 0.08, 10, claw=True)
        # The crest: blades that lie back along the outline, one over the other.
        for a, tip, z, fat in (((70, 190), (57.5, 197), 5.6, 3.0), ((65, 201), (51.5, 209), 6.6, 3.4), ((62, 213), (48.5, 223), 7.0, 3.6), ((62, 226), (49.5, 238), 6.8, 3.4), ((66, 238), (56, 250), 6.0, 2.9)):
            a, b = np.array(a, float), np.array(tip, float)
            line = curve([a + (a - b) * 0.25, a, (a + b) / 2 + np.array([-1.0, -1.6]), b], 4)
            t = np.linspace(0, 1, len(line))
            smooth(np.c_[line, side * (z - 5.2 * t ** 1.4)], fat * (1 - t ** 2.0) + 0.08, 9, claw=True)
        # The brow over the eye.
        line = curve([(82, 204), (76, 206), (69, 212), (65, 220)], 4)
        smooth(np.c_[line, side * np.linspace(11.4, 12.0, len(line))], 1.6 * np.sin(np.linspace(0.2, 2.95, len(line))) + 0.1, 8)


def claws():
    """Rolled out: from the root down to the point. Dark between them at the root, worn bright at the point, grooves along it."""
    y, x = np.mgrid[0:CLAW_H, 0:CLAW_W]
    t, turn = y / (CLAW_H - 1.0), x / CLAW_W
    cloudy = noise(CLAW_H, CLAW_W, (30, 30), 61)
    groove = np.exp(-((((turn * 6) % 1.0) - 0.5) / 0.10) ** 2) * (1 - step(t, 0.45, 0.80))
    colour = GOLD * (0.62 + 0.62 * step(t, 0.05, 0.85) + 0.30 * cloudy)[..., None]
    colour = blend(colour, 0.70 * (1 - step(t, 0.02, 0.30)), DARK)
    colour = blend(colour, 0.65 * groove, DARK)
    return lit(colour, 1.2 * cloudy - 2.2 * groove, np.full(t.shape, 1.0), 1.0)


def handle():
    axis = low(np.array([(83.0, 249.0), (82.2, 252.5), (81.5, 256), (80.8, 260), (80.2, 264), (79, 270), (77.8, 276), (76.6, 283), (76, 287), (75.4, 290), (74.2, 297), (73.6, 300), (72, 309), (70, 320), (68, 330), (66.2, 338), (65.4, 341.5), (64.9, 344), (64.4, 346.5), (63.9, 349), (63.4, 352), (62.6, 356)]))
    halves = np.array([12.5, 14.0, 14.2, 12.4, 10.6, 10.3, 10.5, 10.6, 11.4, 11.7, 11.7, 11.2, 11.0, 11.2, 11.0, 10.8, 11.8, 10.9, 12.0, 11.0, 12.2, 9.5]) * SLIM
    far = walk(axis)
    uv = lambda r, t: ((GRIP_AT[0] + t * (ROUND - 1)) / L.SHEET_W, (GRIP_AT[1] + far[r] / far[-1] * (LONG - 1)) / L.SHEET_H)
    L.tube(np.c_[axis, np.zeros(len(axis))], halves, uv, 20, 2.0, 0.90, (True, True))
    # The ring for the chain: heavy below, slim where it meets the cap.
    turn = np.linspace(0, 2 * math.pi, 31)
    ring = [(RING[0] + 12.0 * math.sin(a), RING[1] - 12.0 * math.cos(a), 0.0) for a in turn]
    smooth(ring, 4.0 + 1.5 * (1 - np.cos(turn)) / 2, 12, closed=True)
    # Two shoulders that end in round knobs.
    for points in ([(66, 354), (56, 356), (47, 353), (41.5, 346.5), (39.5, 341)], [(62, 356), (70, 360), (77, 360.5), (83, 357), (87, 354.5)]):
        line = curve(low(np.array(points)), 5)
        t = np.linspace(0, 1, len(line))
        smooth(np.c_[line, np.zeros(len(line))], np.where(t < 0.66, 4.6 - 1.4 * np.sin(np.pi * t / 0.66), 4.6 * np.sqrt(np.clip(1 - ((t - 0.80) / 0.205) ** 2, 0.002, 1))), 12)


def picture():
    y, x = np.mgrid[0:H, 0:W]
    p = np.stack([x / FINE + X0, y / FINE + Y0], -1)
    e, i, o = outline(p)
    cloudy = noise(H, W, (40, 40), 31) + 0.6 * noise(H, W, (14, 14), 32)
    s = away(p, EDGE)[1]
    brushed = noise(H, W, (2.2, 70), 33) * 0.35 + noise(H, W, (2.0, 2.0), 34) * 0.14
    sheen = np.sin((p[..., 0] * 0.8 + p[..., 1]) * 0.045 + 1.2 * cloudy)
    colour = STEEL * (1.0 + 0.62 * cloudy + 0.24 * brushed)[..., None]
    colour = colour * (1.0 + 0.70 * step(p[..., 1], 170, 60) + 0.30 * sheen)[..., None]
    height = 0.25 * brushed
    shine = np.full((H, W), 0.45)
    bevel = np.zeros((H, W))
    for d, wide, power in ((o, 11.0, 0.95), (i, 12.0, 0.95), (e, 8.0, 1.08)):  # all of it is ground, the crescent the most
        b = 1 - step(d, wide - 0.7, wide + 0.3)
        ground = SILVER * (power * (0.60 + 0.42 * (1 - np.clip(d / wide, 0, 1)) + 0.16 * brushed + 0.10 * cloudy + 0.10 * sheen))[..., None]
        ground = blend(ground, 1 - step(d, 0.5, 1.7), (250, 252, 255))
        ground = blend(ground, 0.55 * step(d, wide - 1.9, wide - 0.4), (70, 72, 84))
        colour = colour * (1 - b)[..., None] + ground * b[..., None]
        bevel = np.maximum(bevel, b)
        shine = np.maximum(shine, 0.8 * b)
    # Burnt where it comes out of the fire.
    colour = blend(colour, 0.35 * step(p[..., 1], 175, 235), (58, 34, 26))
    hub, two, three = (116.5, 101), (101.5, 154), (98, 178)
    lines = [curve(b, 8) for b in (
        [(94, 206), (95.5, 190), three], [three, (99, 166), two], [two, (105, 136), (107, 119), hub], [hub, (119.5, 84), (117.5, 66), (108, 52), (97, 45)],
        [hub, (110, 97), (104, 96)], [hub, (112, 90), (107, 80)], [hub, (124, 92), (129, 77)], [hub, (126, 97), (134, 90), (135, 83)], [hub, (127, 98), (134, 101), (142, 97)], [hub, (120, 107), (124, 111)], [hub, (115, 108), (116, 114)],
        [two, (113, 147), (120, 138), (122, 128)], [two, (112, 150), (124, 151)], [two, (110, 158), (117, 161)], [three, (104, 180), (109, 180)], [three, (92, 170), (91, 156), (94, 143), (94, 133), (88, 126)], [(112, 57), (118, 58)], [(107, 119), (101, 117)])]
    marks = signs(*hub, 0.3, 'diamond', 4.6) + signs(*two, 0.2, 'diamond', 3.8) + signs(*three, 0.2, 'diamond', 3.8) + signs(96, 44, 0.0, 'diamond', 2.4) + signs(129, 74.5, 0.1, 'star', 2.8) + signs(135, 81, 0.6, 'fork', 3.4) + signs(143, 97, 1.6, 'cross', 3.2) \
        + signs(125, 113, 2.4, 'fork', 2.8) + signs(103, 96, 1.5, 'cross', 2.8) + signs(106, 78.5, 5.8, 'fork', 3.0) + signs(122, 126, 0.2, 'star', 3.0) + signs(126, 151, 1.6, 'cross', 3.0) + signs(118.5, 161.5, 2.0, 'fork', 3.0) + signs(111, 180, 1.6, 'fork', 3.0) \
        + signs(92.5, 156, 0.0, 'diamond', 2.4) + signs(94, 143, 0.0, 'star', 2.6) + signs(87.5, 125, 5.4, 'fork', 2.8) + signs(99, 116.5, 1.5, 'fork', 2.6) + signs(119, 67, 1.2, 'cross', 2.6)
    strokes = []
    for share, kind in ((0.16, 'n'), (0.27, 'x'), (0.38, 'z'), (0.49, 'diamond'), (0.60, 's'), (0.71, 'y'), (0.82, 'm'), (0.92, 'x')):
        q, r = along(EDGE, [share, share + 0.01])
        way = (r - q) / np.linalg.norm(r - q)
        spot = q + np.array([-way[1], way[0]]) * 4.6
        strokes += signs(spot[0], spot[1], math.atan2(way[1], way[0]), kind, 2.2)
    tree, small = list(lines) + marks, strokes
    cut = np.maximum(draw_lines(p, tree, 1.5), draw_lines(p, small, 0.8))
    colour = blend(colour, cut, (26, 8, 6))
    height -= 2.6 * cut
    light = np.maximum(np.maximum(0.55 * draw_lines(p, tree, 0.8), 0.95 * draw_lines(p, tree, 0.05)), 0.75 * draw_lines(p, small, 0.2))
    # The dragon: scales, a jaw, an eye.
    d = away(p, HEAD)[0]
    inner = np.zeros((H, W), bool)
    for (x0, y0), (x1, y1) in zip(HEAD, np.roll(HEAD, -1, 0)):
        with np.errstate(divide='ignore', invalid='ignore'):
            hit = ((y0 > p[..., 1]) != (y1 > p[..., 1])) & (p[..., 0] < (x1 - x0) * (p[..., 1] - y0) / ((y1 - y0) or 1e-9) + x0)
        inner ^= hit
    mask = np.where(inner | (d < 1.6), 1.0, 0.0)
    gold = GOLD * (0.92 + 0.5 * cloudy)[..., None]
    row = np.floor(p[..., 1] / 4.0)
    sx, sy = (p[..., 0] / 4.6 + 0.5 * (row % 2)) % 1.0 - 0.5, (p[..., 1] / 4.0) % 1.0
    scale = np.clip(1.0 - np.hypot(sx * 1.5, sy - 0.1), 0, 1)
    where = step(p[..., 0], 82, 90) * step(p[..., 1], 206, 214)
    relief = 2.4 * scale * where
    for line, deep, wide in ((curve([(88, 176), (86, 192), (90, 206), (98, 218), (106, 230)]), -4.2, 1.5), (curve([(80, 172), (76, 188), (76, 202), (82, 212), (84, 224), (78, 234)]), -3.0, 1.0), (curve([(72, 184), (67, 200), (64, 216), (66, 232)]), -2.6, 0.9),
                             (curve([(92, 212), (90, 226), (80, 240), (66, 244)]), -3.0, 1.1), (curve([(104, 238), (92, 247), (74, 248)]), -3.0, 1.1), (CREST, 2.6, 1.8), (curve([(83, 176), (81, 190), (84, 202)]), 1.6, 1.2), (curve([(94, 206), (86, 214), (86, 224), (94, 226), (96, 219), (91, 218)]), -2.4, 0.7), (curve([(70, 246), (66, 240), (68, 233), (75, 233), (77, 239)]), -2.2, 0.7),
                             (curve([(80, 178), (79, 192), (82, 201)]), -2.6, 0.7), (curve([(94, 200), (99, 210), (108, 224)]), -2.8, 0.8), (curve([(88, 244), (98, 241), (106, 233)]), -2.2, 0.7)):
        band = np.exp(-(away(p, line)[0] / wide) ** 2)
        relief += deep * band
        gold = blend(gold, 0.72 * band * (deep < 0), DARK)
    q = p - EYE
    lid = 1.32 * np.hypot(q[..., 0] * 0.75 + q[..., 1] * 0.45, (q[..., 1] * 0.85 - q[..., 0] * 0.45) * 1.7)
    socket = 1 - step(lid, 6.0, 7.2)
    gold = blend(gold, 0.85 * socket, DARK)
    relief += 2.6 * np.exp(-((lid - 7.6) / 1.1) ** 2) - 2.0 * socket
    ball = 1 - step(lid, 3.8, 4.6)
    gold = blend(gold, ball, (170, 24, 14))
    gold = blend(gold, 1 - step(np.hypot(q[..., 0] + 1.0, q[..., 1] + 1.0), 0.6, 1.4), (255, 190, 150))
    gold = gold * (1 - 0.45 * (1 - step(d, 0.4, 4.0)))[..., None]
    colour = blend(colour, mask, 0) + gold * mask[..., None]
    height = height * (1 - mask) + relief * mask
    shine = shine * (1 - mask) + 1.0 * mask * (1 - ball)
    light = np.maximum(light * (1 - mask), 0.55 * ball * mask)
    # The shadow of the head on the steel.
    colour = colour * (1 - 0.5 * (1 - mask) * (1 - step(d, 0.5, 7.0)))[..., None]
    return lit(colour, height * FINE * 0.42, shine, 1.0), light


def grip_picture():
    """Rolled out: down along the handle, round it to the right. Leather in turns, two bands of gold, a leaf of gold at the lower end."""
    y = np.linspace(249, 352, LONG)[:, None] * np.ones((1, ROUND))
    turn = np.linspace(0, 1, ROUND, endpoint=False)[None] * np.ones((LONG, 1))
    off = np.abs((turn + 0.25) % 0.5 - 0.25) * 64.0
    cloudy, grain = noise(LONG, ROUND, (22, 22), 41), noise(LONG, ROUND, (3, 5), 42)
    wound = ((y + 11.0 * turn) / 11.0) % 1.0
    colour = np.array([58, 27, 24.]) * (0.95 + 0.45 * cloudy + 0.35 * grain)[..., None]
    height = 1.1 * np.sin(np.pi * wound) ** 0.4 + 0.5 * grain
    colour = blend(colour, 0.65 * (1 - step(np.minimum(wound, 1 - wound), 0.01, 0.05)), (16, 6, 6))
    shine = np.full((LONG, ROUND), 0.42)
    gold = GOLD * (0.95 + 0.4 * cloudy)[..., None]
    leaf = 1 - step(off - 7.4 * np.clip(1 - ((y - 341) / 19.0) ** 2, 0, 1) ** 0.62, -0.4, 0.6)
    slant = y - 270.0 - 9.0 * (np.abs(turn - 0.5) * 2 - 0.5)
    band = np.maximum.reduce([1 - step(y, 261, 262), (1 - step(np.abs(slant), 2.9, 3.6)), step(y, 286, 287) * (1 - step(y, 300, 301)), step(y, 339.5, 340.5), leaf * (y > 322)])
    weave = knots(turn * 2 * math.pi * 5, (y - 293.5) / 6.0) * (np.abs(y - 293.5) < 6.0)
    ribs = np.where(y > 320, 1.5 * np.sin(1.9 * y - 1.3 * off) * (y < 341) - 1.6 * np.exp(-(off / 0.7) ** 2) * (y < 341), 0.0) + 1.2 * np.sin(y * 2.4) * (y < 262) + 1.5 * np.exp(-((np.abs(slant) - 2.4) / 0.6) ** 2) * (np.abs(y - 270) < 11)
    colour = colour * (1 - band)[..., None] + gold * band[..., None]
    colour = blend(colour, band * (np.abs(y - 293.5) < 5.6) * (1 - np.clip(1.5 * weave, 0, 1)), DARK)
    colour = blend(colour, 0.4 * band * (ribs < -0.7), DARK)
    height = height * (1 - band) + band * (2.6 + ribs + 2.2 * weave)
    shine = shine * (1 - band) + band
    return lit(colour, height, shine, 1.0)


def scales():
    y, x = np.mgrid[0:310, 0:138]
    row = np.floor(y / 9.0)
    sx, sy = (x / 14.0 + 0.5 * (row % 2)) % 1.0 - 0.5, (y / 9.0) % 1.0
    high = 3.4 * np.clip(1.0 - np.hypot(sx * 1.5, sy - 0.05), 0, 1) * (y > 96)
    cloudy = noise(310, 138, (20, 20), 51)
    worn, scratch = noise(310, 138, (9, 9), 52), noise(310, 138, (2, 16), 53)
    plain = y <= 96
    colour = GOLD * (0.94 + 0.45 * cloudy + plain * (0.45 * worn + 0.22 * scratch))[..., None]
    colour = blend(colour, 0.55 * plain * step(-worn - 0.5 * cloudy, 0.25, 0.8), DARK)
    return lit(blend(colour, 0.5 * (high < 0.5) * (y > 96), DARK), high + plain * (1.6 * cloudy + 1.3 * worn + 0.5 * scratch), np.full(high.shape, 1.0), 1.0)


def finish():
    """Into the measures of the game: his hand is at 0, the blade points up, the edge looks to -x; the handle stands upright."""
    unit = LENGTH * 16.0 / 364.0
    c, s = math.cos(LEAN), math.sin(LEAN)

    def upright(q):
        q = np.asarray(q, float)
        x, y = q[..., 0] - HAND[0], q[..., 1] - HAND[1]
        return np.stack([-(x * c + y * s), -(-x * s + y * c), q[..., 2]], -1) * unit
    flat3 = upright(np.array([q[0] for q in L.quads], float))
    back, uvs = upright(np.array([q[2] for q in L.quads], float)), np.array([q[1] for q in L.quads], float)
    face = np.cross(flat3[:, 2] - flat3[:, 0], flat3[:, 3] - flat3[:, 1])
    turned = np.einsum('ij,ij->i', face, flat3.mean(1) - back) < 0
    flat3[turned], uvs[turned], face[turned] = flat3[turned][:, ::-1], uvs[turned][:, ::-1], -face[turned]
    size = np.linalg.norm(face, axis=1, keepdims=True)
    keep = size[:, 0] > 1e-7
    flat3, face, uvs = flat3[keep], (face / np.maximum(size, 1e-12))[keep], uvs[keep]
    around, keys = {}, np.round(flat3 * 400).astype(int)
    for i in range(len(flat3)):
        for k in range(4):
            around.setdefault(tuple(keys[i, k]), []).append(i)
    normals = np.zeros_like(flat3)
    for i in range(len(flat3)):
        for k in range(4):
            near = face[around[tuple(keys[i, k])]]
            n = near[near @ face[i] > 0.70].sum(0)
            normals[i, k] = n / np.linalg.norm(n)
    ring = upright(np.array([*RING, 0.0]))
    print('the blade: %d quads, the ring is at %.2f %.2f, the tip at %.2f (sixteenths)' % (len(flat3), ring[0], ring[1], flat3[..., 1].max()))
    return flat3, uvs, normals


if __name__ == '__main__':
    L.quads = []
    steel()
    dragon()
    fangs()
    tail()
    handle()
    skin, bright = np.zeros((L.SHEET_H, L.SHEET_W, 3)), np.zeros((L.SHEET_H, L.SHEET_W))
    skin[4:4 + H, 4:4 + W], bright[4:4 + H, 4:4 + W] = picture()
    skin[GRIP_AT[1]:GRIP_AT[1] + LONG, GRIP_AT[0]:GRIP_AT[0] + ROUND] = grip_picture()
    skin[CLAW_AT[1]:CLAW_AT[1] + CLAW_H, CLAW_AT[0]:CLAW_AT[0] + CLAW_W] = claws()
    skin[GOLD_AT[1]:GOLD_AT[1] + 310, GOLD_AT[0]:GOLD_AT[0] + 138] = scales()
    bright = np.clip(bright, 0, 1)
    full = np.dstack([skin, np.full(skin.shape[:2], 255.0)])
    fire = np.dstack([np.full(bright.shape, 255.0), 70 + 160 * bright ** 1.6, 16 + 110 * bright ** 4, 255 * bright ** 1.1])
    folder = os.path.join(OUT, 'textures', 'entity')
    os.makedirs(folder, exist_ok=True)
    Image.fromarray(np.round(np.clip(full, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'chaos.png'))
    Image.fromarray(np.round(np.clip(fire, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(folder, 'chaos_glow.png'))
    mesh = finish()
    L.save_mesh(os.path.join(OUT, 'chaos.bin'), *mesh)
    lit_ones = []
    for i, uv in enumerate(mesh[1]):
        x0, y0 = np.floor(uv.min(0) * (L.SHEET_W, L.SHEET_H)).astype(int)
        x1, y1 = np.ceil(uv.max(0) * (L.SHEET_W, L.SHEET_H)).astype(int) + 1
        if bright[max(0, y0):y1, max(0, x0):x1].max(initial=0.0) > 0.04:
            lit_ones.append(i)
    L.save_mesh(os.path.join(OUT, 'chaos_glow.bin'), *(part[lit_ones] for part in mesh))
    # For the inventory: both of them crossed, small.
    key = np.array([70.0, 72.0, 78.0])
    one = L.look(*mesh, full, fire, 0.0, 28, (600, 600), (0.0, 6.0))
    alpha = np.where(np.abs(one - key).max(-1) < 1.0, 0.0, 255.0)
    big = Image.fromarray(np.dstack([np.minimum(255, one * 1.12), alpha]).astype('uint8'), 'RGBA')
    icon = Image.new('RGBA', (600, 600), (0, 0, 0, 0))
    icon.alpha_composite(big.rotate(40, Image.BICUBIC).transpose(Image.FLIP_LEFT_RIGHT))
    icon.alpha_composite(big.rotate(40, Image.BICUBIC))
    box = icon.getbbox()
    side = max(box[2] - box[0], box[3] - box[1]) + 8
    square = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    square.alpha_composite(icon.crop(box), ((side - box[2] + box[0]) // 2, (side - box[3] + box[1]) // 2))
    square.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, 'textures', 'item', 'blades_icon.png'))
    if os.environ.get('PREVIEW'):
        middle = (mesh[0][..., 1].max() + mesh[0][..., 1].min()) / 2
        looks = [L.look(*mesh, full, fire, yaw, 58, (w, 1300), (cx, middle)) for yaw, w, cx in ((0.0, 640, -2.0), (0.8, 520, -1.2))]
        looks.append(L.look(*mesh, full, fire, 0.35, 135, (900, 1300), (-1.2, 6.6), 0.10))
        Image.fromarray(np.concatenate(looks, 1).astype('uint8'), 'RGB').save(os.environ['PREVIEW'])
