"""Draws the chain of the blades and all the fire, mist, blood and frost. The blades themselves come from blades.py, the axe from leviathan.py.

Run it from the folder of the mod: python3 tools/make_art.py
"""
import json
import math
import os
import random

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'kratos')
random.seed(5)


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')


os.makedirs(os.path.join(OUT, 'textures', 'item'), exist_ok=True)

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

# The light round the axe thins out softly: with an edge to it, it looked like a ball in the air.
soft = Image.new('RGBA', (64, 64))
for y in range(64):
    for x in range(64):
        r = min(1.0, math.hypot(x - 31.5, y - 31.5) / 31.5)
        a = (1.0 - r) ** 3.0
        soft.putpixel((x, y), (int(95 + 110 * a), int(190 + 55 * a), 255, int(200 * a)))
soft.save(os.path.join(OUT, 'textures', 'effect', 'frost_glow.png'))
