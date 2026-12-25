"""Draws the Leviathan Axe after the photographs and turns it into a model of little cuboids. 

The head: a crescent with a hook at its upper end and a long beard, a silver edge with runes, a band of golden knots, dark
steel with a tree of runes, a small blade on the other side. The haft: long, red wood with black weaving, and at its end a
carved golden horn. Run it from the folder of the mod: python3 tools/make_leviathan.py
"""
import json
import math
import os
import random

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'kratos')
SIZE, W, H = 256, 160, 136
# "grip" is the one he has: the first blade, a long grip and a short horn. "head" had a bigger blade, "haft" a longer horn.
KIND = os.environ.get('KIND', 'grip')
LOW = {'grip': 76, 'head': 58, 'haft': 72}[KIND]  # the haft goes so far below the line the head is drawn on
HORN = {'grip': 28, 'head': 47, 'haft': 47}[KIND]
K = {'grip': 1.08, 'head': 1.22, 'haft': 1.0}[KIND]  # how much bigger the head is than in the first drawing
UNIT = 0.21  # one pixel in sixteenths of a block
CX = 80
random.seed(21)

SILVER = [(118, 122, 130), (152, 156, 164), (186, 190, 197), (218, 221, 226), (244, 246, 250)]
STEEL = [(30, 33, 39), (42, 46, 54), (55, 60, 69), (70, 76, 86), (92, 99, 110)]
GOLD = [(62, 42, 16), (104, 74, 28), (150, 112, 46), (192, 150, 70), (226, 190, 108), (248, 222, 156)]
WOOD = [(48, 16, 12), (78, 26, 18), (110, 40, 26), (142, 58, 36), (170, 80, 50)]
BLACK = [(20, 16, 15), (34, 28, 26)]

grid, glow = {}, {}


def put(x, y, colour, thick):
    if 0 <= x < W and -LOW <= y < H:
        grid[(x, y)] = (colour, thick)


def inside(x, y, points):
    hit = False
    for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def smooth(points, n=8):
    """A curve through all of them."""
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = points[max(0, i - 1)], points[i], points[i + 1], points[min(len(points) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [points[-1]]


def placed(points):
    """From the first drawing, whose haft stood at x = 64 and whose eye was at y = 98."""
    return [(CX + (x - 64) * K, 98 + (y - 98) * K) for x, y in points]


def nearest(x, y, line):
    """How far it is to the line, and how far along the line that is."""
    best, along, walked = 99.0, 0.0, 0.0
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        dx, dy = x1 - x0, y1 - y0
        length = math.hypot(dx, dy) or 1e-6
        t = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / length ** 2))
        d = math.hypot(x - x0 - t * dx, y - y0 - t * dy)
        if d < best:
            best, along = d, walked + t * length
        walked += length
    return best, along


# The big blade: along the edge from the hook at the top to the point of the beard, and back along its hollow side.
EDGE = smooth(placed([(12.4, 126.4), (10.9, 119.0), (9.8, 111.0), (9.2, 101.0), (9.6, 90.0), (11.6, 79.0), (15.4, 68.5), (20.6, 58.6), (29.6, 48.6)]))
UPPER = smooth(placed([(59.0, 105.0), (49.0, 104.4), (40.0, 105.4), (31.0, 108.6), (23.0, 113.4), (16.6, 118.4), (12.4, 126.4)]))
HOLLOW = smooth(placed([(29.6, 48.6), (28.6, 58.0), (30.8, 67.6), (35.0, 75.6), (40.6, 82.4), (48.0, 87.6), (59.0, 90.6)]))
BIG = EDGE + HOLLOW[1:] + UPPER[:-1]
# The small one behind it.
EDGE2 = smooth(placed([(89.0, 110.6), (91.2, 104.0), (91.8, 97.0), (90.4, 89.6), (87.4, 84.0)]))
SMALL = EDGE2 + smooth(placed([(87.4, 84.0), (83.4, 90.0), (77.0, 93.0), (70.0, 93.6)]))[1:] + smooth(placed([(70.0, 102.6), (77.0, 103.4), (83.6, 106.2), (89.0, 110.6)]))[:-1]

RUNES = ['101 111 010', '110 101 100', '010 111 010', '100 110 011', '011 010 110', '101 010 101', '110 010 011', '010 101 111']


def knots(d, s, middle):
    """Two golden strands that twist round each other."""
    wave = 1.75 * math.sin(s * math.tau / 10.5)
    one, two = abs(d - middle - wave), abs(d - middle + wave)
    if min(one, two) < 0.95:
        over = math.cos(s * math.tau / 10.5) > 0
        return GOLD[5 if (one < two) == over else 3]
    return GOLD[0]


def big_blade():
    for y in range(H):
        for x in range(W):
            if not inside(x + 0.5, y + 0.5, BIG):
                continue
            d, s = nearest(x + 0.5, y + 0.5, EDGE)
            d, s = d / K ** 0.8, s / K ** 0.8
            rim = min(nearest(x + 0.5, y + 0.5, UPPER)[0], nearest(x + 0.5, y + 0.5, HOLLOW)[0])
            grain = random.random()
            if d < 5.6:  # ground to a razor: a white line, the polished bevel, the dark line where it begins
                colour = ((255, 255, 255) if d < 1.1 else (224, 233, 243) if d < 2.1 else (196, 208, 222) if d < 3.0 else (104, 114, 130) if d < 3.7 else (158, 168, 182) if d < 4.7 else (134, 143, 157))
                if d >= 3.7 and grain > 0.86:
                    colour = (176, 186, 199)
                thick = 1 if d < 2.1 else 2 if d < 3.7 else 3
            elif d < 6.6 or 12.4 <= d < 13.4:
                colour, thick = GOLD[4 if grain > 0.25 else 3], 6
            elif d < 12.4:
                colour, thick = knots(d, s, 9.5), 5
            elif rim < 1.7:
                colour, thick = GOLD[4 if rim < 0.9 else 3], 6
            else:
                near = d - 13.4
                tooth = near < 3.4 and abs((s % 11.0) - 5.5) < (3.4 - near) * 0.75
                brushed = 2 + (math.sin(x * 0.9 + y * 0.35) > 0.5) - (math.sin(x * 0.37 - y * 0.8) > 0.6) + (grain > 0.93)
                colour, thick = (GOLD[3], 5) if tooth else (STEEL[max(0, min(4, brushed))], 4)
            put(x, y, colour, thick)
    # runes along the silver edge
    total = sum(math.dist(a, b) for a, b in zip(EDGE, EDGE[1:]))
    for k in range(8):
        want, walked = total * (0.13 + 0.095 * k), 0.0
        for a, b in zip(EDGE, EDGE[1:]):
            step = math.dist(a, b)
            if walked + step >= want:
                nx, ny = (b[1] - a[1]) / step, -(b[0] - a[0]) / step
                if nx * (CX - 19 - a[0]) + ny * (95 - a[1]) < 0:
                    nx, ny = -nx, -ny
                px, py = a[0] + nx * 4.4 * K ** 0.8, a[1] + ny * 4.4 * K ** 0.8
                for j, row in enumerate(RUNES[k].split()):
                    for i, c in enumerate(row):
                        spot = (int(px) - 1 + i, int(py) + 1 - j)
                        if c == '1' and spot in grid and grid[spot][1] <= 3:
                            glow[spot] = 0.62
                break
            walked += step


def small_blade():
    for y in range(H):
        for x in range(W):
            if (x, y) in grid or not inside(x + 0.5, y + 0.5, SMALL):
                continue
            d, s = nearest(x + 0.5, y + 0.5, EDGE2)
            if d < 3.8:
                put(x, y, (255, 255, 255) if d < 1.0 else (220, 230, 241) if d < 1.9 else (108, 118, 134) if d < 2.6 else (160, 170, 184), 1 if d < 1.9 else 2 if d < 2.6 else 3)
            elif d < 4.8:
                put(x, y, GOLD[4], 6)
            else:
                knot = math.sin(x * 0.85 + 1.5 * math.sin(y * 0.6)) * math.sin(y * 0.8 + 1.3 * math.sin(x * 0.55))
                put(x, y, GOLD[1 if knot < -0.25 else 4 if knot > 0.3 else 3], 6)


def line(points, heat):
    points = [(round(x), round(y)) for x, y in points]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = int(max(abs(x1 - x0), abs(y1 - y0), 1))
        for i in range(steps + 1):
            spot = (round(x0 + (x1 - x0) * i / steps), round(y0 + (y1 - y0) * i / steps))
            if spot in grid and grid[spot][1] == 4:
                glow[spot] = max(glow.get(spot, 0.0), heat)


def knot_at(x, y, heat):
    line([(x - 1, y), (x, y + 1), (x + 1, y), (x, y - 1), (x - 1, y)], heat)


def tree():
    """The runes grow out of the eye of the axe like the branches of a tree."""
    root, first, second = (55, 97), (45, 95), (36, 98)
    for path, heat in (([root, first], 1.0), ([first, second], 1.0), ([second, (31, 103)], 0.9), ([(31, 103), (27, 106)], 0.85), ([second, (29, 98)], 0.95), ([(29, 98), (26, 100)], 0.85), ([second, (31, 93), (26, 92)], 0.9),
                       ([first, (39, 88), (33, 82)], 0.95), ([(33, 82), (28, 84)], 0.8), ([(33, 82), (30, 75)], 0.9), ([(30, 75), (27, 71)], 0.85), ([(39, 88), (40, 84)], 0.7), ([first, (42, 101), (38, 103)], 0.85), ([root, (51, 101), (48, 102)], 0.7)):
        line(placed(path), heat)
    for spot in (first, second, (33, 82), (39, 88), (30, 75)):
        knot_at(*placed([spot])[0], 1.0)
    for x, y in ((27, 106), (26, 100), (26, 92), (28, 84), (27, 71), (40, 84), (38, 103), (48, 102)):  # three twigs at every end
        x, y = (round(v) for v in placed([(x, y)])[0])
        line([(x - 1, y), (x + 1, y)], 0.75)
        line([(x, y - 1), (x, y + 1)], 0.75)


RING = HORN + 1 - LOW  # where the haft ends and the horn begins


def bent(y):
    """The haft swings a little, and the horn at its end swings back, away from the blade."""
    if y >= 88:
        return 0.0
    if y >= RING:
        return -2.3 * math.sin((y - RING) / (88.0 - RING) * math.pi)
    t = (RING - y) / HORN
    return 0.19 * HORN * t ** 1.8 - 0.05 * HORN * math.sin(t * math.pi)


def round_row(y, half, paint, deep, middle=None):
    middle = CX + bent(y) if middle is None else middle
    for x in range(int(middle - half) - 1, int(middle + half) + 2):
        a = (x + 0.5 - middle) / half
        if abs(a) < 1.0:
            put(x, y, paint(a, y), max(2, round(deep * math.sqrt(1.0 - a * a * 0.82))))


def haft():
    def wood(a, y):
        shade = 2 + (a < -0.25) - (a > 0.35) - (a > 0.75) + (random.random() > 0.82) - (math.sin(y * 0.7 + a * 5) > 0.8)
        return WOOD[max(0, min(4, shade))]

    def woven(a, y):  # black strands cross each other over the red wood, and a golden pin sits in every crossing
        x = a * 5.0
        one, two = (y + 1.7 * x) % 17.0, (y - 1.7 * x) % 17.0
        if min(one, 17.0 - one) < 1.2 and min(two, 17.0 - two) < 1.2:
            return GOLD[4]
        if min(one, 17.0 - one) < 2.4 or min(two, 17.0 - two) < 2.4:
            return BLACK[1 if a < -0.2 else 0]
        return wood(a, y)

    def ring(a, y):
        return GOLD[max(0, min(5, 4 - (a > 0.2) - (a > 0.65) + (a < -0.6) - (y % 2)))]

    def horn(a, y):  # deep lines run along it, as in an antler, and wind round it
        groove = math.sin(a * 6.0 + y * 0.10 + 0.7 * math.sin(y * 0.16))
        return GOLD[max(0, min(5, 3 + (a < -0.35) - (a > 0.45) + (groove > 0.6) - 2 * (groove < -0.5)))]

    for y in range(1 - LOW, RING + 1):
        t = (y + LOW - 1) / HORN
        round_row(y, 0.52 + 4.6 * t ** 0.85, horn, 1.0 + 9.4 * t ** 0.85)  # thinner and thinner, down to a point
    for y in range(RING, 66):
        round_row(y, 5.0, woven if RING + 20 <= y < 57 else wood, 9.5)
    for y in range(66, 90):
        round_row(y, 5.2, wood, 9.5)
    for start in (RING, RING + 15, 58):
        for y in range(start, start + 5):  # straight on both sides, so that nothing sticks out
            round_row(y, 6.0, ring, 12 if y in (start, start + 4) else 11, round(CX + bent(start + 2)))
    # A golden plate runs down from the head, with two rings in it.
    for y in range(64, 90):
        half = 3.6 if y > 72 else 3.6 * (y - 63) / 9.0
        for x in range(CX - 7, CX + 7):
            a = x + 0.5 - CX - bent(y)
            if abs(a) < half:
                rim = abs(a) > half - 1.0
                put(x, y, GOLD[4 if rim else 2 if (x + y) % 3 else 3], 12 if rim else 11)
    for cy in (76, 84):
        for x in range(CX - 3, CX + 3):
            for y in range(cy - 3, cy + 3):
                far = math.hypot(x + 0.5 - CX - bent(cy), y + 0.5 - cy)
                if far < 1.6:
                    put(x, y, BLACK[0], 10)
                    glow[(x, y)] = 0.75
                elif far < 2.8:
                    put(x, y, GOLD[5 if x < CX else 3], 13)


def eye():
    for y in range(89, 108):  # the block of gold that holds it all
        for x in range(CX - 8, CX + 8):
            corner = abs(x + 0.5 - CX) + max(0, abs(y + 0.5 - 98) - 5.5) * 0.9
            if corner < 8.6:
                rim = corner > 7.2 or y in (89, 107)
                put(x, y, GOLD[4 if rim else 3 if (x * 3 + y) % 5 else 2], 14 if rim else 13)
    for y in range(90, 107):  # and the disk on it, with a cross
        for x in range(CX - 9, CX + 9):
            dx, dy = x + 0.5 - CX, y + 0.5 - 98
            far = math.hypot(dx, dy)
            if far < 5.8:
                cross = min(abs(dx), abs(dy)) < 0.9 and far < 4.0
                put(x, y, GOLD[5 if 4.6 < far and dx < dy else 3 if far > 4.6 else 1 if far > 3.8 else 2], 16)
                if cross:
                    glow[(x, y)] = 0.95
    for side in (-1, 1):  # two claws that close above it
        for k in range(26):
            t = k / 25.0
            x, y = CX + side * (4.6 + 2.4 * math.sin(t * math.pi * 0.9) - 4.2 * t ** 2.2), 107.0 + 9.5 * t
            for i in range(-1, 2 if t < 0.7 else 1):
                put(int(x + i * 0.7), int(y), GOLD[5 if side < 0 and i < 0 else 3 if t < 0.8 else 4], max(3, round(9 - 5 * t)))
    for y in range(107, 111):
        for x in range(CX - 3, CX + 3):
            put(x, y, WOOD[2 if y < 110 else 3], 7)


def greedy(cells):
    left = dict(cells)
    while left:
        x, y = min(left, key=lambda p: (p[1], p[0]))
        key = left[(x, y)]
        w = 1
        while left.get((x + w, y)) == key:
            w += 1
        h = 1
        while all(left.get((x + i, y + h)) == key for i in range(w)):
            h += 1
        for i in range(w):
            for j in range(h):
                del left[(x + i, y + j)]
        yield x, y, w, h, key


def element(x, y, w, h, thick, texture, extra=None):
    u = lambda px: px * 16.0 / SIZE
    x0, x1, y0, y1 = (round(v, 4) for v in (8 + (x - CX) * UNIT, 8 + (x + w - CX) * UNIT, (y + LOW) * UNIT - 16, (y + LOW + h) * UNIT - 16))
    z = thick * UNIT / 2
    y += LOW
    front = [u(x), u(SIZE - y - h), u(x + w), u(SIZE - y)]
    back = [front[2], front[1], front[0], front[3]]
    one = u(1)
    faces = {'south': front, 'north': back, 'west': [front[0], front[1], front[0] + one, front[3]], 'east': [front[2] - one, front[1], front[2], front[3]],
             'up': [front[0], front[1], front[2], front[1] + one], 'down': [front[0], front[3] - one, front[2], front[3]]}
    cube = {'from': [x0, y0, round(8 - z, 4)], 'to': [x1, y1, round(8 + z, 4)], 'faces': {side: {'uv': [round(v, 4) for v in uv], 'texture': texture} for side, uv in faces.items()}}
    if extra:
        cube.update(extra)
    return cube


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')


big_blade()
small_blade()
tree()
haft()
eye()

item = os.path.join(OUT, 'textures', 'item')
os.makedirs(item, exist_ok=True)
skin = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
for (x, y), (colour, _) in grid.items():
    skin.putpixel((x, SIZE - 1 - y - LOW), colour + (255,))
skin.save(os.path.join(item, 'leviathan.png'))
FRAMES = 8
frost = Image.new('RGBA', (SIZE, SIZE * FRAMES), (0, 0, 0, 0))
for frame in range(FRAMES):
    for (x, y), power in glow.items():
        cold = power * (0.82 + 0.18 * math.sin(frame * math.pi / 4 - y * 0.3))
        frost.putpixel((x, frame * SIZE + SIZE - 1 - y - LOW), (int(40 + 170 * cold ** 3), int(120 + 125 * cold), 255, 255))
frost.save(os.path.join(item, 'leviathan_glow.png'))
save_json(os.path.join(item, 'leviathan_glow.png.mcmeta'), {'animation': {'frametime': 3, 'interpolate': True}})
elements = [element(x, y, w, h, thick, '#axe') for x, y, w, h, thick in greedy({p: v[1] for p, v in grid.items()})]
light = {'forge_data': {'block_light': 15, 'sky_light': 15}}
glowing = [element(x, y, w, h, thick + 0.5, '#glow', light) for x, y, w, h, thick in greedy({p: grid[p][1] for p in glow if p in grid})]
save_json(os.path.join(OUT, 'models', 'item', 'leviathan.json'), {'textures': {'axe': 'kratos:item/leviathan', 'glow': 'kratos:item/leviathan_glow', 'particle': 'kratos:item/leviathan'}, 'elements': elements + glowing})
print('the axe:', len(elements), 'cuboids and', len(glowing), 'glowing ones')
if os.environ.get('AXE'):
    big = Image.new('RGBA', (SIZE, SIZE), (70, 72, 78, 255))
    big.alpha_composite(skin)
    big.alpha_composite(frost.crop((0, 0, SIZE, SIZE)))
    big.crop((6, 256 - LOW - H, 126, 256)).resize((120 * 6, (LOW + H) * 6), Image.NEAREST).save(os.environ['AXE'])
