"""The picture all the ice is cut out of: rime, crystals, blades of cold, rings and light. python3 tools/make_ice.py"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'resources', 'assets', 'kratos', 'textures', 'effect')
rng = np.random.default_rng(5)
sheet = np.zeros((256, 512, 4))


def rime(seed):
    """A bush of frost: needles that run up and outwards, with smaller ones on both sides of each."""
    r = np.random.default_rng(seed)
    big = Image.new('RGBA', (512, 512), (232, 240, 250, 0))
    draw = ImageDraw.Draw(big)

    def needle(x, y, angle, length, wide, depth):
        ex, ey = x + math.sin(angle) * length, y - math.cos(angle) * length
        shade = int((166 if depth == 2 else 200 if depth == 1 else 232) + 24 * r.random())
        colour = (min(255, shade + 6), min(255, shade + 14), min(255, shade + 22), 255)
        nx, ny = math.cos(angle) * wide / 2, math.sin(angle) * wide / 2
        draw.polygon([(x - nx, y - ny), (x + nx, y + ny), (ex, ey)], fill=colour)
        if depth:
            many = int(length / (34 if depth == 2 else 17))
            for k in range(many):
                t = 0.20 + 0.74 * (k + r.random() * 0.6) / max(1, many)
                for side in (-1, 1):
                    needle(x + (ex - x) * t, y + (ey - y) * t, angle + side * (0.72 + 0.35 * r.random()), length * (0.40 - 0.26 * t) * (0.6 + 0.6 * r.random()), wide * 0.62, depth - 1)
    for k in range(9):
        a = (k - 4) / 4.0 * 1.08 + r.normal() * 0.08
        needle(256 + (k - 4) * 13, 512, a, (300 + 190 * r.random()) * (1.0 - 0.30 * abs(a)), 19, 2)
    out = np.asarray(big.resize((128, 128), Image.BOX)).astype(float)
    out[..., :3] *= np.linspace(1.0, 0.62, 128)[:, None, None] ** np.array([1.25, 1.0, 0.7])  # deep down it is blue and dark
    return out


for k in range(3):
    sheet[0:128, 128 * k:128 * (k + 1)] = rime(20 + k)

# a crystal: facets that run upwards, deep blue inside, white along the ridges
y, x = np.mgrid[0:128, 0:128]
facets = np.zeros((128, 128))
for k in range(9):
    a, b = rng.random() * 128, rng.normal() * 0.35
    facets += 0.22 * np.sign(np.sin((x - a - b * y) * 0.11 + k))
ridge = np.exp(-(((x + 0.22 * y) % 43 - 20) / 1.6) ** 2)
white = np.clip(0.34 + 0.18 * facets + 0.6 * ridge + 0.45 * (1 - y / 127.0) ** 2, 0, 1)
sheet[0:128, 384:512, :3] = np.array([44, 128, 226.0]) * (1 - white[..., None]) + np.array([240, 250, 255.0]) * white[..., None]
sheet[0:128, 384:512, 3] = 255 * np.clip(0.80 + 0.2 * white, 0, 1)


def streaks(w, h, seed, tile):
    r = np.random.default_rng(seed)
    v = np.linspace(0, 1, h)[:, None]
    u = np.linspace(0, 1, w, endpoint=False)[None]
    out = np.zeros((h, w))
    for k in range(60):
        at, wide = r.random() ** 0.6, 0.006 + 0.03 * r.random()
        run = 0.5 + 0.5 * np.sin(2 * math.pi * (u * r.integers(1, 4) + r.random()))
        out += (0.3 + 0.7 * r.random()) * np.exp(-((v - at - 0.02 * np.sin(2 * math.pi * u + k)) / wide) ** 2) * run
    return out


def cold(level, alpha):
    level = np.clip(level, 0, 1)[..., None]
    low, mid, high = np.array([18, 74, 214.0]), np.array([64, 176, 255.0]), np.array([244, 252, 255.0])
    colour = np.where(level < 0.55, low + (mid - low) * level / 0.55, mid + (high - mid) * (level - 0.55) / 0.45)
    return np.dstack([colour, 255 * np.clip(alpha, 0, 1)])


v = np.linspace(0, 1, 64)[:, None]
u = np.linspace(0, 1, 256)[None]
for x0, tile in ((0, False), (256, True)):
    body = 0.10 + 0.50 * v ** 1.6 + 0.30 * streaks(256, 64, 7 + x0, tile) * v
    edge = np.exp(-((v - 0.93) / 0.045) ** 2) + 0.45 * np.exp(-((v - 0.80) / 0.10) ** 2)
    ends = np.ones((1, 256)) if tile else np.clip(np.sin(math.pi * u) * 1.5, 0, 1) ** 1.2
    shine = (body + edge) * ends
    sheet[128:192, x0:x0 + 256] = cold(shine, np.clip(shine * 1.15, 0, 1) * (v < 0.995))

y, x = np.mgrid[0:64, 0:64]
far = np.hypot(x - 31.5, y - 31.5) / 32.0
glow = np.clip(1 - far, 0, 1)
sheet[192:256, 0:64] = cold(glow ** 1.3, glow ** 3.4)  # no edge to it: it is light, not a ball
y, x = np.mgrid[0:64, 0:128]
across = np.clip(1 - np.abs(x - 63.5) / 64.0, 0, 1)
run = sum((0.4 + 0.6 * rng.random()) * np.exp(-((x - 63.5 - 50 * rng.normal() * 0.5) / (1.2 + 5 * rng.random())) ** 2) for _ in range(22))
sheet[192:256, 64:192] = cold(0.25 + 0.5 * across + 0.35 * run, across ** 1.3 * np.clip(0.25 + 0.6 * run, 0, 1))
sheet[192:256, 192:256] = 255
os.makedirs(OUT, exist_ok=True)
Image.fromarray(np.round(np.clip(sheet, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(OUT, 'ice.png'))
with open(os.path.join(OUT, 'ice.png.mcmeta'), 'w') as f:
    json.dump({'texture': {'blur': True}}, f)

# The trail of a plain blow is white: powder, not light.
trail = np.asarray(Image.open(os.path.join(OUT, 'frost_ribbon.png')).convert('RGBA')).astype(float)
h, w = trail.shape[:2]
grain = np.asarray(Image.fromarray((rng.random((h // 2 + 1, w // 5 + 1)) * 255).astype('uint8')).resize((w, h), Image.BILINEAR)).astype(float) / 255.0
bright = trail[..., :3].min(-1) / 255.0
snow = np.dstack([214 + 41 * bright, 232 + 23 * bright, np.full((h, w), 255.0), trail[..., 3] * (0.35 + 0.85 * grain) * 0.95])
Image.fromarray(np.round(np.clip(snow, 0, 255)).astype('uint8'), 'RGBA').save(os.path.join(OUT, 'rime_ribbon.png'))
print('ice drawn')
