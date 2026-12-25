"""Draws the Blades of Chaos and their chain, and turns the drawing into a 3D model made of little cuboids.

Every pixel of the drawing is 1/40 of a block. Beside its colour it has a thickness, so the handle comes out round, the
guard thick and the edge thin. Run it from the folder of the mod: python3 tools/make_art.py
"""
import json
import math
import os
import random

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'kratos')
W, H = 40, 59  # the drawing: the long cutting edge is on the left, the claw of the tip at the upper right
random.seed(5)

STEEL = [(26, 22, 24), (38, 33, 34), (52, 45, 45), (68, 59, 57), (88, 77, 73)]
SILVER = [(112, 112, 118), (150, 151, 157), (188, 190, 195), (222, 224, 228), (246, 247, 250)]
GOLD = [(58, 33, 14), (104, 63, 22), (156, 102, 34), (206, 149, 56), (243, 201, 104), (255, 232, 160)]
LEATHER = [(40, 14, 12), (66, 22, 18), (92, 32, 24), (120, 46, 32)]
CX = 17  # the middle of the handle
UNIT = 0.4  # one pixel of the drawing, in sixteenths of a block

# From the photographs: a cleaver with a claw for a tip, a long round edge that ends in a point, and barbs below it.
EDGE = [(31.0, 46.6), (27.5, 46.2), (23.5, 45.3), (19.5, 43.8), (15.5, 41.6), (12.0, 38.8), (9.0, 35.4), (6.9, 31.8), (5.4, 28.4), (4.6, 26.4)]
BARBS = [(7.2, 27.6), (9.6, 27.9), (11.4, 26.6), (11.0, 24.9), (9.4, 23.2), (11.8, 23.6), (12.8, 22.4), (12.4, 20.8), (12.8, 18.5)]
SPINE = [(20.4, 18.5), (20.2, 22.0), (19.8, 25.5), (20.6, 29.0), (21.9, 32.6), (23.7, 36.2), (26.0, 39.8), (28.6, 43.2), (31.0, 46.6)]


def grown(points):
    return [(CX + (x - 16) * 1.38, 18.5 + (y - 18.5) * 1.40) for x, y in points]


EDGE, BARBS, SPINE = grown(EDGE), grown(BARBS), grown(SPINE)

# (colour, thickness in half pixels) for every pixel, and how hot the glowing ones are; y grows upwards
grid = {}
glow = {}


def put(x, y, colour, thick):
    if 0 <= x < W and 0 <= y < H:
        grid[(x, y)] = (colour, thick)


def inside(x, y, points):
    hit = False
    for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def distance(x, y, line):
    best = 99.0
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - x0 - t * dx, y - y0 - t * dy))
    return best


def blade():
    shape = EDGE + BARBS + SPINE[:-1]
    for y in range(H):
        for x in range(W):
            if not inside(x + 0.5, y + 0.5, shape):
                continue
            edge, barb, spine = (distance(x + 0.5, y + 0.5, line) for line in (EDGE, BARBS, SPINE))
            grain = random.random()
            if edge < 4.2:
                colour, thick = SILVER[4 if edge < 1.0 else 3 if edge < 2.2 else 2 if edge < 3.3 else 0], 1 if edge < 2.0 else 2
                if 1.0 <= edge < 3.3 and grain > 0.88:
                    colour = SILVER[1]
            elif barb < 1.9:
                colour, thick = SILVER[3 if barb < 1.0 else 1], 1
            elif spine < 1.5:
                colour, thick = SILVER[2 if grain > 0.4 else 1], 2
            else:
                shade = 1 + (grain > 0.45) + (math.sin(x * 0.7 - y * 0.45) > 0.55) + (grain > 0.93)
                colour, thick = STEEL[shade], 3
            put(x, y, colour, thick)


def line(points, heat):
    """A thin groove full of fire."""
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(steps + 1):
            spot = (round(x0 + (x1 - x0) * i / steps), round(y0 + (y1 - y0) * i / steps))
            if spot in grid and grid[spot][1] == 3:
                glow[spot] = max(glow.get(spot, 0.0), heat)


def runes():
    """Like a map of the stars: thin branches that spread from two knots, with a mark at every end."""
    line([(18, 24), (18, 31)], 0.95)
    line([(18, 31), (13, 36)], 0.75)
    line([(18, 31), (17, 41)], 0.85)
    line([(18, 31), (23, 38)], 0.9)
    line([(23, 38), (22, 46)], 0.75)
    line([(23, 38), (30, 49)], 0.95)
    for x, y in ((18, 31), (23, 38)):  # knots
        line([(x - 1, y), (x + 1, y)], 1.0)
        line([(x, y - 1), (x, y + 1)], 1.0)
    for x, y in ((13, 36), (17, 41), (22, 46), (30, 49)):
        line([(x - 1, y + 1), (x + 1, y - 1)], 0.7)
    line([(16, 27), (20, 27)], 0.7)


# A golden beast that has sunk its teeth into the blade. Its horn curls round to the back.
BEAST = {
    27: '............t.....t.....................',
    26: '............t..t..tt....................',
    25: '...........tt..t..3t....................',
    24: '...........t4.t4..34....................',
    23: '...........443t43344....................',
    22: '..........4433443343....................',
    21: '..........433333222334..................',
    20: '..........432ee22333333..444............',
    19: '.........4332eee2333223443344...........',
    18: '.........4322ee22332233333.344..........',
    17: '........44332222332223322...33..........',
    16: '.......44.33322233222322....23..........',
    15: '......443..233323322321.....23..........',
    14: '......43...12233222321.....122..........',
    13: '.....44.....12223321.21...122...........',
    12: '.....3.......122221...2112222...........',
    11: '..............1221......1122............',
}


def guard():
    for y, row in BEAST.items():
        for x, c in enumerate(row):
            if c in '. ':
                continue
            if c == 'e':
                put(x, y, (190, 24, 16), 8)
                glow[(x, y)] = 0.45
            elif c == 't':
                put(x, y, GOLD[5], 6)
            else:
                horn = x >= 23 and y < 21
                put(x, y, GOLD[int(c)], 4 if horn else 5 if x < 10 else 7)


def handle():
    for y in range(3, 12):
        for x in range(CX - 2, CX + 2):
            band = y in (10, 6)
            shade = 2 + (x == CX - 1) - (x == CX + 1) - ((x + y) % 3 == 0)
            put(x, y, GOLD[1 + shade] if band else LEATHER[max(0, min(3, shade))], (5 if band else 4) if x in (CX - 1, CX) else 3)
    for y, row in {3: '.3443.', 2: '344322', 1: '34..21', 0: '.2321.'}.items():  # the pommel is a ring for the chain
        for i, c in enumerate(row):
            if c != '.':
                put(CX - 3 + i, y, GOLD[int(c)], 5)


def greedy(cells):
    """Covers pixels of the same thickness with as few rectangles as possible."""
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


def element(x, y, w, h, thick, texture, size, extra=None):
    """One cuboid. The drawing stands on y = 0 and is centred on the handle."""
    u = lambda px: px * 16.0 / size
    x0, x1, y0, y1 = (round(v, 4) for v in (8 + (x - CX) * UNIT, 8 + (x + w - CX) * UNIT, y * UNIT, (y + h) * UNIT))
    z = thick * UNIT / 2
    front = [u(x), u(size - y - h), u(x + w), u(size - y)]
    back = [front[2], front[1], front[0], front[3]]
    one = u(1)
    faces = {
        'south': front, 'north': back,
        'west': [front[0], front[1], front[0] + one, front[3]], 'east': [front[2] - one, front[1], front[2], front[3]],
        'up': [front[0], front[1], front[2], front[1] + one], 'down': [front[0], front[3] - one, front[2], front[3]],
    }
    cube = {'from': [x0, y0, round(8 - z, 4)], 'to': [x1, y1, round(8 + z, 4)],
            'faces': {side: {'uv': [round(v, 4) for v in uv], 'texture': texture} for side, uv in faces.items()}}
    if extra:
        cube.update(extra)
    return cube


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')


blade()
runes()
guard()
handle()

SIZE = 64
skin = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
for (x, y), (colour, thick) in grid.items():
    skin.putpixel((x, SIZE - 1 - y), colour + (255,))
os.makedirs(os.path.join(OUT, 'textures', 'item'), exist_ok=True)
skin.save(os.path.join(OUT, 'textures', 'item', 'blade.png'))

# The glow flickers: eight frames below each other.
FRAMES = 8
fire = Image.new('RGBA', (SIZE, SIZE * FRAMES), (0, 0, 0, 0))
for frame in range(FRAMES):
    for (x, y), power in glow.items():
        wave = 0.80 + 0.20 * math.sin(frame * math.pi / 4 - y * 0.55)
        heat = power * wave
        colour = (255, int(28 + 150 * heat ** 2.2), int(8 + 70 * heat ** 5))
        fire.putpixel((x, frame * SIZE + SIZE - 1 - y), colour + (255,))
fire.save(os.path.join(OUT, 'textures', 'item', 'blade_glow.png'))
save_json(os.path.join(OUT, 'textures', 'item', 'blade_glow.png.mcmeta'), {'animation': {'frametime': 2, 'interpolate': True}})

elements = [element(x, y, w, h, thick, '#blade', SIZE) for x, y, w, h, thick in greedy({p: v[1] for p, v in grid.items()})]
light = {'forge_data': {'block_light': 15, 'sky_light': 15}}
glowing = [element(x, y, w, h, thick + 0.5, '#glow', SIZE, light) for x, y, w, h, thick in greedy({p: grid[p][1] for p in glow})]
save_json(os.path.join(OUT, 'models', 'item', 'blade.json'), {
    'textures': {'blade': 'kratos:item/blade', 'glow': 'kratos:item/blade_glow', 'particle': 'kratos:item/blade'}, 'elements': elements + glowing})
print(len(elements), 'cuboids and', len(glowing), 'glowing ones')

# ---------------------------------------------------------------- one link of the chain, eight pixels long and five wide
link = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
IRON = [(40, 37, 39), (66, 61, 62), (96, 89, 87), (130, 122, 117), (172, 163, 155)]
for y in range(16):
    for x in range(16):
        # Smooth dark iron, lit along one edge, with a speck of rust here and there.
        shade = 1.6 + 1.5 * math.cos((x % 8) * 0.75) + 0.5 * math.sin(y * 0.8) + random.uniform(-0.35, 0.35)
        colour = IRON[max(0, min(4, round(shade)))]
        if random.random() > 0.965:
            colour = (92, 54, 34)
        link.putpixel((x, y), colour + (255,))
link.save(os.path.join(OUT, 'textures', 'item', 'chain.png'))


def bar(a, b, u, v):
    size = [q - p for p, q in zip(a, b)]
    face = lambda w, h: {'uv': [u, v, u + min(8, w), v + min(8, h)], 'texture': '#chain'}
    return {'from': a, 'to': b, 'faces': {'north': face(size[0], size[1]), 'south': face(size[0], size[1]), 'west': face(size[2], size[1]),
                                          'east': face(size[2], size[1]), 'up': face(size[0], size[2]), 'down': face(size[0], size[2])}}


# Around the origin of the block, along y; the game renders it much smaller. Bevelled corners make it look forged.
link_parts = [
    bar([3.5, 4, 6.5], [6.5, 12, 9.5], 0, 0), bar([9.5, 4, 6.5], [12.5, 12, 9.5], 4, 2),
    bar([4.5, 12, 6.5], [11.5, 15, 9.5], 0, 8), bar([4.5, 1, 6.5], [11.5, 4, 9.5], 6, 6),
]
save_json(os.path.join(OUT, 'models', 'item', 'chain_link.json'), {'textures': {'chain': 'kratos:item/chain', 'particle': 'kratos:item/chain'}, 'elements': link_parts})

# ---------------------------------------------------------------- fire: from the blade (left) to where it dies away (right)
os.makedirs(os.path.join(OUT, 'textures', 'effect'), exist_ok=True)


def flame(heat, hot=1.0):
    """From dark red over orange to a yellow that is nearly white; the cooler, the more one sees through it. Light moves burn redder."""
    heat = max(0.0, min(1.0, heat))
    green = 34 + 200 * heat ** (1.9 - 0.85 * hot)
    blue = 14 + (150 - 10 * hot) * heat ** (3.0 + 0.6 * hot)
    return (int(190 + 65 * min(1.0, heat * 1.9)), int(min(250, green + 18 * hot * heat)), int(blue), int(255 * min(1.0, heat * 1.7) ** 1.1))


def fire_ribbon(name, hot):
    """Hundreds of thin streaks that lag behind each other, white-hot at the blade, as if a brush of fire had been drawn through the air."""
    wide, high = 256, 48
    picture = Image.new('RGBA', (wide, high), (0, 0, 0, 0))
    lengths = [random.uniform(0.35, 1.0) for _ in range(high)]
    lengths = [max(lengths[k], 0.6 * lengths[max(0, k - 1)]) for k in range(high)]
    powers = [random.uniform(0.55, 1.0) for _ in range(high)]
    shift = [random.random() * 9 for _ in range(high)]
    for y in range(high):
        across = y / (high - 1.0)  # 0 at the handle, 1 at the tip
        shape = min(1.0, 0.30 + 1.15 * across) * (1.0 if across < 0.93 else 1.0 - 0.75 * (across - 0.93) / 0.07)
        for x in range(wide):
            age = x / (wide - 1.0)
            fade = max(0.0, 1.0 - age / (0.30 + 0.70 * lengths[y])) ** (0.85 if hot > 0.5 else 1.0)
            lick = 0.80 + 0.20 * math.sin(x * 0.09 + shift[y] + 1.6 * math.sin(x * 0.031 + y * 0.6))
            edge = 0.35 * max(0.0, 1.0 - age / 0.10)
            heat = fade * shape * (0.45 + 0.55 * powers[y]) * lick * (1.18 + 0.22 * hot) + edge * shape
            picture.putpixel((x, y), flame(heat, hot))
    picture.save(os.path.join(OUT, 'textures', 'effect', name))


fire_ribbon('fire_ribbon.png', 0.15)
fire_ribbon('fire_ribbon_hot.png', 1.0)

glow_picture = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
for y in range(32):
    for x in range(32):
        far = math.hypot(x - 15.5, y - 15.5) / 16.0
        power = max(0.0, 1.0 - far) ** 1.7
        glow_picture.putpixel((x, y), (255, int(120 + 110 * power), int(40 + 90 * power ** 2), int(225 * power)))
glow_picture.save(os.path.join(OUT, 'textures', 'effect', 'glow.png'))


def noise(seed):
    """Smooth random hills."""
    r = random.Random(seed)
    grid = [[r.random() for _ in range(12)] for _ in range(12)]

    def at(x, y):
        x, y = x % 11, y % 11
        i, j = int(x), int(y)
        u, v = x - i, y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        return (grid[j][i] * (1 - u) + grid[j][i + 1] * u) * (1 - v) + (grid[j + 1][i] * (1 - u) + grid[j + 1][i + 1] * u) * v
    return at


# A ball of fire: it bursts, boils, breaks up into flakes and is gone.
os.makedirs(os.path.join(OUT, 'textures', 'particle'), exist_ok=True)
PUFFS = 10
hills, ripples = noise(3), noise(8)
for frame in range(PUFFS):
    puff = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    age = frame / (PUFFS - 1.0)
    size = 0.55 + 0.42 * min(1.0, age * 2.6)
    for y in range(32):
        for x in range(32):
            dx, dy = (x - 15.5) / 16.0, (y - 15.5) / 16.0
            far = math.hypot(dx, dy) / size
            boil = 0.62 * hills(x * 0.21 + frame * 0.35, y * 0.21 + frame * 0.75) + 0.38 * ripples(x * 0.46, y * 0.46 + frame * 1.1)
            heat = 1.25 - far * 0.85 - age * 0.95 + (boil - 0.5) * (0.9 + 0.9 * age)
            if far < 1.0 and heat > 0.16:
                colour = flame(min(1.0, heat), 1.0 - 0.5 * age)
                puff.putpixel((x, y), colour[:3] + (min(255, int(colour[3] * (1.0 if heat > 0.3 else 0.7))),))
    puff.save(os.path.join(OUT, 'textures', 'particle', 'blaze_%d.png' % frame))
for kind in ('blaze', 'lick'):
    save_json(os.path.join(OUT, 'particles', kind + '.json'), {'textures': ['kratos:blaze_%d' % k for k in range(PUFFS)]})

# Frozen mist: three soft clouds. The game lets them grow, drift and fade.
state = random.getstate()
for frame in range(3):
    cloud = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    shape, detail = noise(40 + frame), noise(60 + frame)
    for y in range(32):
        for x in range(32):
            far = math.hypot(x - 15.5, y - 15.5) / 16.0
            deep = max(0.0, 1.0 - far) ** 0.8 * (0.35 + 0.95 * shape(x * 0.22, y * 0.22)) * (0.7 + 0.5 * detail(x * 0.55, y * 0.55))
            if deep > 0.05:
                cloud.putpixel((x, y), (int(196 + 50 * min(1.0, deep)), int(226 + 26 * min(1.0, deep)), 255, int(min(1.0, deep * 1.15) * 235)))
    cloud.save(os.path.join(OUT, 'textures', 'particle', 'mist_%d.png' % frame))
save_json(os.path.join(OUT, 'particles', 'mist.json'), {'textures': ['kratos:mist_%d' % k for k in range(3)]})
random.setstate(state)

# A drop of blood, and three stains it leaves on the ground. White: the game gives them their colour.
state = random.getstate()
random.seed(77)
for frame in range(4):
    side = 8 if frame == 0 else 32
    blot = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    spots = [(0.0, 0.0, 0.62)] if frame == 0 else [(random.gauss(0, 0.16), random.gauss(0, 0.16), random.uniform(0.22, 0.40)) for _ in range(6)] + [
        (math.cos(t) * r, math.sin(t) * r, random.uniform(0.04, 0.10)) for t, r in ((random.uniform(0, math.tau), random.uniform(0.5, 0.86)) for _ in range(11))]
    for y in range(side):
        for x in range(side):
            px, py = (x + 0.5) / side * 2 - 1, (y + 0.5) / side * 2 - 1
            deep = max(1 - math.hypot(px - sx, py - sy) / r for sx, sy, r in spots)
            if deep > 0:
                shade = int(255 - 70 * min(1.0, deep * 1.5) + random.uniform(-14, 14))
                if frame == 0 and px + py < -0.35 and deep > 0.3:
                    shade = 255
                blot.putpixel((x, y), (min(255, shade),) * 3 + (255 if deep > 0.12 else 190,))
    blot.save(os.path.join(OUT, 'textures', 'particle', 'blood_%d.png' % frame))
save_json(os.path.join(OUT, 'particles', 'blood.json'), {'textures': ['kratos:blood_%d' % k for k in range(4)]})
random.setstate(state)

ring = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
flames = [random.uniform(0.55, 1.0) for _ in range(40)]
for y in range(64):
    for x in range(64):
        dx, dy = (x - 31.5) / 32, (y - 31.5) / 32
        far, turn = math.hypot(dx, dy), (math.atan2(dy, dx) / math.tau * 40) % 40
        reach = flames[int(turn)]
        heat = max(0.0, 1.0 - abs(far - 0.78 * reach) / 0.24) * (0.7 + 0.3 * random.random()) + max(0.0, 0.42 - far) * 0.8
        heat = min(1.0, heat)
        ring.putpixel((x, y), flame(heat))
ring.save(os.path.join(OUT, 'textures', 'effect', 'fire_ring.png'))

# ---------------------------------------------------------------- the red orbs that fly to him
os.makedirs(os.path.join(OUT, 'textures', 'particle'), exist_ok=True)
for frame in range(2):
    orb = Image.new('RGBA', (8, 8), (0, 0, 0, 0))
    for y in range(8):
        for x in range(8):
            far = math.hypot(x - 3.5, y - 3.5) + 0.35 * frame
            if far < 1.3:
                orb.putpixel((x, y), (255, 214, 196, 255))
            elif far < 2.5:
                orb.putpixel((x, y), (255, 72, 52, 255))
            elif far < 3.7:
                orb.putpixel((x, y), (176, 16, 22, 210))
    orb.save(os.path.join(OUT, 'textures', 'particle', 'soul_%d.png' % frame))
save_json(os.path.join(OUT, 'particles', 'soul.json'), {'textures': ['kratos:soul_0', 'kratos:soul_1']})

# ---------------------------------------------------------------- frost: the same shapes in the colours of ice
for name, cold in (('fire_ribbon_hot', 'frost_ribbon'), ('fire_ring', 'frost_ring'), ('glow', 'frost_glow')):
    picture = Image.open(os.path.join(OUT, 'textures', 'effect', name + '.png')).convert('RGBA')
    pixels = picture.load()
    for y in range(picture.height):
        for x in range(picture.width):
            r, g, b, a = pixels[x, y]
            heat = g / 250.0
            pixels[x, y] = (int(60 + 180 * heat ** 2.2), int(130 + 120 * min(1.0, heat * 1.05)), 255, int(a * 0.92))
    picture.save(os.path.join(OUT, 'textures', 'effect', cold + '.png'))

# ---------------------------------------------------------------- the picture for the inventory: both of them crossed
flat = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for (x, y), (colour, thick) in grid.items():
    flat.putpixel((x, H - 1 - y), colour + (255,))
for (x, y), power in glow.items():
    flat.putpixel((x, H - 1 - y), (255, int(40 + 90 * power), 24, 255))
SIDE = 64
icon = Image.new('RGBA', (SIDE, SIDE), (0, 0, 0, 0))


def stamp(mirror):
    """Pixel by pixel, turned by 45 degrees, so nothing gets blurred."""
    for py in range(SIDE):
        for px in range(SIDE):
            x, y = (SIDE - 1 - px if mirror else px) + 0.5 - SIDE / 2, SIDE / 2 - py - 0.5
            c = math.sqrt(0.5)
            u, v = c * (x - y) + CX + 3.0, c * (x + y) + H / 2 - 1.0
            spot = (int(math.floor(u)), H - 1 - int(math.floor(v)))
            if 0 <= spot[0] < W and 0 <= spot[1] < H and flat.getpixel(spot)[3]:
                icon.putpixel((px, py), flat.getpixel(spot))


def outlined(picture):
    edge = picture.copy()
    for y in range(SIDE):
        for x in range(SIDE):
            if picture.getpixel((x, y))[3] == 0 and any(0 <= x + dx < SIDE and 0 <= y + dy < SIDE and picture.getpixel((x + dx, y + dy))[3]
                                                         for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                edge.putpixel((x, y), (20, 10, 10, 255))
    return edge


stamp(True)
icon = outlined(icon)
stamp(False)
edge = icon
edge.save(os.path.join(OUT, 'textures', 'item', 'blades_icon.png'))

if os.environ.get('PREVIEW'):
    sheet = Image.new('RGBA', (W * 12 + 420, H * 12), (120, 130, 140, 255))
    sheet.paste(flat.resize((W * 12, H * 12), Image.NEAREST), (0, 0), flat.resize((W * 12, H * 12), Image.NEAREST))
    shown = edge.resize((384, 384), Image.NEAREST)
    sheet.paste(shown, (W * 12 + 20, 80), shown)
    sheet.save(os.environ['PREVIEW'])
