"""Draws the Blades of Chaos and their chain, and turns the drawing into a 3D model made of little cuboids.

Every pixel of the drawing is 1/32 of a block. Beside its colour it has a thickness, so the handle comes out round, the
guard thick and the edge thin. Run it from the folder of the mod: python3 tools/make_art.py
"""
import json
import math
import os
import random

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'kratos')
W, H = 24, 46  # the drawing: the edge is on the left, the tip at the top
random.seed(5)

STEEL = [(38, 34, 36), (58, 52, 53), (82, 74, 73), (112, 101, 97), (150, 137, 128), (196, 184, 170)]
GOLD = [(66, 38, 18), (108, 66, 26), (156, 101, 38), (203, 146, 62), (240, 196, 108)]
LEATHER = [(43, 20, 14), (70, 32, 20), (98, 46, 28), (124, 62, 38)]


def outline(y):
    """Left (edge) and right (back) border of the blade at a height above the pommel, in pixels."""
    t = (y - 15.0) / 30.0
    if t < 0 or t > 1:
        return None
    # A narrow neck, a broad belly, and a tip that leans over to the edge like a claw.
    left = 9.2 - 1.2 * math.sin(t * 2.4) - 5.2 * max(0.0, math.sin((t - 0.28) * math.pi / 0.80)) ** 1.25
    right = 15.2 + 2.6 * math.sin(min(1.0, t / 0.72) * math.pi * 0.62) - (9.6 * ((t - 0.66) / 0.34) ** 1.35 if t > 0.66 else 0.0)
    if t > 0.90:
        left = max(left, 5.0 + (t - 0.90) * 6.0)
    # Two barbs on the back, and a hook over the guard.
    for start, size, height in ((0.10, 3.8, 0.13), (0.36, 2.8, 0.11), (0.58, 2.0, 0.09)):
        if start <= t < start + height:
            right += size * (t - start) / height
    # The notch where the belly begins.
    if 0.20 < t < 0.29:
        left += 1.4 * (1 - abs(t - 0.245) / 0.045)
    return left, right


# (colour, thickness in half pixels, glow) for every pixel; y grows upwards
grid = {}
glow = {}


def put(x, y, colour, thick):
    if 0 <= x < W and 0 <= y < H:
        grid[(x, y)] = (colour, thick)


def blade():
    for y in range(15, H):
        border = outline(y + 0.5)
        if not border:
            continue
        left, right = border
        for x in range(W):
            if not left <= x + 0.5 <= right:
                continue
            into, back = x + 0.5 - left, right - x - 0.5
            grain = (random.random() - 0.5) * 0.9
            if into < 1.1:
                shade, thick = 5, 1  # ground sharp
            elif into < 2.2:
                shade, thick = 4 + (grain > 0.25), 1
            elif back < 1.0:
                shade, thick = 0, 2
            else:
                shade, thick = 2 + round(grain + 0.35 * math.sin(y * 0.9 + x * 0.5)), 2
                if back < 2.3:
                    shade, thick = 1, 3
            put(x, y, STEEL[max(0, min(5, shade))], thick)


def runes():
    """The fire inside: a vein along the blade with branches, as if the steel had cracked."""
    path = []
    for y in range(18, 42):
        border = outline(y + 0.5)
        if border:
            left, right = border
            path.append((left + (right - left) * (0.56 + 0.10 * math.sin(y * 0.8)), y))
    for i, (x, y) in enumerate(path):
        glow[(int(x), y)] = 1.0
        if i % 5 == 2:
            for step in range(1, 4):
                spot = (int(x) - step, y + step // 2 + step % 2)
                if spot in grid and grid[spot][1] >= 2:
                    glow[spot] = 0.85 - 0.12 * step
        if i % 5 == 4:
            for step in range(1, 3):
                spot = (int(x) + step, y + step)
                if spot in grid and grid[spot][1] >= 2:
                    glow[spot] = 0.7
    for spot in list(glow):
        if spot not in grid:
            del glow[spot]


def guard():
    """A bronze beast's head that bites on the blade, with a horn to either side."""
    rows = {
        18: '.........4...4..........',
        17: '......4.343.343.4.......',
        16: '.....34.23333322.43.....',
        15: '....344322e33e22344.....',
        14: '....2443223332234431....',
        13: '.....12332122123321.....',
        12: '.......122.11.221.......',
        11: '........11111111........',
    }
    for y, row in rows.items():
        for x, c in enumerate(row):
            if c == '.':
                continue
            if c == 'e':
                put(x, y, (255, 150, 40), 6)
                glow[(x, y)] = 1.0
            else:
                thick = 6 if 8 <= x <= 15 else 4 if 6 <= x <= 17 else 3
                put(x, y, GOLD[int(c)], thick)


def handle():
    for y in range(2, 11):
        for x in range(10, 14):
            wrap = (x + y) % 3
            shade = 3 if wrap == 0 and x < 13 else 1 + (x < 12) - (x == 13)
            put(x, y, LEATHER[max(0, shade)], 4 if 11 <= x <= 12 else 3)
    for x in range(9, 15):  # pommel with the ring for the chain
        put(x, 1, GOLD[1 + (x % 3)], 5)
        put(x, 2, GOLD[2 + (x % 2)], 5)
    for x in range(10, 14):
        put(x, 0, GOLD[1], 4)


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
    x0, x1, y0, y1 = 8 + (x - W / 2) / 2, 8 + (x + w - W / 2) / 2, y / 2.0, (y + h) / 2.0
    z = thick / 4.0
    front = [u(x), u(size - y - h), u(x + w), u(size - y)]
    back = [front[2], front[1], front[0], front[3]]
    one = u(1)
    faces = {
        'south': front, 'north': back,
        'west': [front[0], front[1], front[0] + one, front[3]], 'east': [front[2] - one, front[1], front[2], front[3]],
        'up': [front[0], front[1], front[2], front[1] + one], 'down': [front[0], front[3] - one, front[2], front[3]],
    }
    cube = {'from': [x0, y0 - 8, 8 - z], 'to': [x1, y1 - 8, 8 + z],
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
        colour = (255, int(70 + 165 * heat ** 1.6), int(15 + 95 * heat ** 4))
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
IRON = [(35, 32, 34), (52, 47, 48), (74, 67, 66), (101, 92, 88), (134, 122, 114)]
for y in range(16):
    for x in range(16):
        shade = 2 + (x % 5 == 0) - (y % 7 == 3) + (random.random() > 0.72) - (random.random() > 0.8)
        colour = IRON[max(0, min(4, shade))]
        if random.random() > 0.9:
            colour = (96, 52, 30)  # rust, or old blood
        link.putpixel((x, y), colour + (255,))
link.save(os.path.join(OUT, 'textures', 'item', 'chain.png'))


def bar(a, b, u, v):
    size = [q - p for p, q in zip(a, b)]
    face = lambda w, h: {'uv': [u, v, u + min(8, w), v + min(8, h)], 'texture': '#chain'}
    return {'from': a, 'to': b, 'faces': {'north': face(size[0], size[1]), 'south': face(size[0], size[1]), 'west': face(size[2], size[1]),
                                          'east': face(size[2], size[1]), 'up': face(size[0], size[2]), 'down': face(size[0], size[2])}}


# Around the origin of the block, along y; the game renders it much smaller. Bevelled corners make it look forged.
link_parts = [
    bar([4, 3, 7], [6, 13, 9], 0, 0), bar([10, 3, 7], [12, 13, 9], 4, 2),
    bar([5, 13, 7], [11, 15, 9], 0, 8), bar([5, 1, 7], [11, 3, 9], 6, 6),
]
save_json(os.path.join(OUT, 'models', 'item', 'chain_link.json'), {'textures': {'chain': 'kratos:item/chain', 'particle': 'kratos:item/chain'}, 'elements': link_parts})

# ---------------------------------------------------------------- the picture for the inventory: both of them crossed
icon = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
flat = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for (x, y), (colour, thick) in grid.items():
    flat.putpixel((x, H - 1 - y), colour + (255,))
for (x, y), power in glow.items():
    flat.putpixel((x, H - 1 - y), (255, int(90 + 130 * power), 40, 255))


def stamp(mirror, angle, at):
    one = flat.transpose(Image.FLIP_LEFT_RIGHT) if mirror else flat
    big = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    big.paste(one, (20, 9))
    big = big.resize((256, 256), Image.NEAREST).rotate(angle, Image.NEAREST).resize((38, 38), Image.BOX)
    for y in range(38):
        for x in range(38):
            r, g, b, a = big.getpixel((x, y))
            px, py = x + at[0], y + at[1]
            if a > 110 and 0 <= px < 32 and 0 <= py < 32:
                icon.putpixel((px, py), (r, g, b, 255))


stamp(True, 42, (-4, -4))
stamp(False, -42, (-2, -4))
edge = icon.copy()
for y in range(32):
    for x in range(32):
        if icon.getpixel((x, y))[3] == 0 and any(0 <= x + dx < 32 and 0 <= y + dy < 32 and icon.getpixel((x + dx, y + dy))[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            edge.putpixel((x, y), (24, 14, 14, 255))
edge.save(os.path.join(OUT, 'textures', 'item', 'blades_icon.png'))

if os.environ.get('PREVIEW'):
    sheet = Image.new('RGBA', (W * 12 + 420, H * 12), (120, 130, 140, 255))
    sheet.paste(flat.resize((W * 12, H * 12), Image.NEAREST), (0, 0), flat.resize((W * 12, H * 12), Image.NEAREST))
    shown = edge.resize((384, 384), Image.NEAREST)
    sheet.paste(shown, (W * 12 + 20, 80), shown)
    sheet.save(os.environ['PREVIEW'])
