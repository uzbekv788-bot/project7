"""The Horn of Sparta, as it lies in the inventory: python3 tools/make_horn.py [preview.png]"""
import math
import os
import sys

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'resources', 'assets', 'kratos', 'textures', 'item')
N, FINE = 64, 6


def ramp(shade, colours):
    colours = np.array(colours, float)
    value = np.clip(shade, 0, 1) * (len(colours) - 1)
    low = np.minimum(value.astype(int), len(colours) - 2)
    return colours[low] + (colours[low + 1] - colours[low]) * (value - low)[..., None]


BONE = [(38, 24, 20), (84, 58, 42), (142, 108, 78), (196, 164, 124), (232, 212, 176), (250, 242, 220)]
GOLD = [(52, 28, 8), (104, 62, 16), (164, 110, 34), (214, 160, 62), (246, 208, 112), (255, 242, 190)]
RED = [(40, 6, 10), (86, 14, 18), (134, 26, 26), (182, 48, 40)]
size = N * FINE
y, x = np.mgrid[0:size, 0:size] / FINE + 0.5 / FINE
# The line of the horn: from the mouthpiece at the lower left, in a wide bow, to the bell at the upper right.
t = np.linspace(0, 1, 400)
px = (1 - t) ** 3 * 7 + 3 * (1 - t) ** 2 * t * 20 + 3 * (1 - t) * t ** 2 * 50 + t ** 3 * 50
py = (1 - t) ** 3 * 40 + 3 * (1 - t) ** 2 * t * 66 + 3 * (1 - t) * t ** 2 * 52 + t ** 3 * 13
wide = 1.9 + 9.6 * t ** 1.35
image = np.zeros((size, size, 4))
best = np.full((size, size), 1e9)
at = np.zeros((size, size))
across = np.zeros((size, size))
for i in range(0, 400, 1):
    dx, dy = np.gradient(px)[i], np.gradient(py)[i]
    long = math.hypot(dx, dy)
    d = np.hypot(x - px[i], y - py[i]) / wide[i]
    near = d < best
    best[near] = d[near]
    at[near] = t[i]
    across[near] = (((x - px[i]) * -dy + (y - py[i]) * dx) / long)[near]
half = np.interp(at, t, wide)
ends = ((x - px[-1]) * (px[-1] - px[-6]) + (y - py[-1]) * (py[-1] - py[-6])) / math.hypot(px[-1] - px[-6], py[-1] - py[-6])
begins = ((x - px[0]) * (px[0] - px[5]) + (y - py[0]) * (py[0] - py[5])) / math.hypot(px[0] - px[5], py[0] - py[5])
body = (best < 1) & (ends < 0.4) & (begins < 1.2)
u = np.clip(across / half, -1, 1)
light = 0.30 + 0.62 * np.sqrt(np.clip(1 - (u - 0.38) ** 2 / 1.9, 0, 1)) - 0.42 * np.clip(-u - 0.25, 0, 1)
grain = 0.05 * np.sin(at * 90 + u * 2) + 0.05 * np.sin(at * 37 + 1.0) * np.cos(u * 3)
image[body, :3] = ramp(light + grain, BONE)[body]
for a, b in ((0.0, 0.07), (0.235, 0.285), (0.60, 0.665), (0.92, 1.01)):  # rings of gold
    ring = body & (at >= a) & (at <= b)
    edge = np.minimum(at - a, b - at) / (b - a)
    image[ring, :3] = ramp(light * 0.95 - 0.30 * (edge < 0.13) + 0.10 * np.sin(at * 420), GOLD)[ring]
wrap = body & (at > 0.285) & (at < 0.60)
image[wrap, :3] = ramp(light * 0.95 + 0.16 * np.sin(at * 118 + u * 1.6), RED)[wrap]
# The omega of Sparta on the wide part.
k = np.searchsorted(t, 0.79)
cx, cy = px[k], py[k]
turn = math.atan2(np.gradient(py)[k], np.gradient(px)[k]) + math.pi / 2
ox = (x - cx) * math.cos(turn) + (y - cy) * math.sin(turn)
oy = -(x - cx) * math.sin(turn) + (y - cy) * math.cos(turn)
ring = np.abs(np.hypot(ox, oy + 0.4) - 3.3) < 0.85
omega = ring & ~((oy > 1.6) & (np.abs(ox) < 1.7)) | (np.abs(oy - 3.3) < 0.75) & (np.abs(ox) > 1.2) & (np.abs(ox) < 4.6)
image[omega & body, :3] = ramp(light * 0.75, RED)[omega & body]
# The dark mouth of the bell.
angle = math.atan2(py[-1] - py[-6], px[-1] - px[-6])
ex = (x - px[-1]) * math.cos(angle) + (y - py[-1]) * math.sin(angle)
ey = -(x - px[-1]) * math.sin(angle) + (y - py[-1]) * math.cos(angle)
bell = (ex / 3.1) ** 2 + (ey / wide[-1]) ** 2
image[bell < 1, :3] = ramp(0.55 + 0.35 * np.clip(ey / wide[-1], -1, 1), GOLD)[bell < 1]
image[bell < 0.66, :3] = ramp(0.28 - 0.25 * np.clip(-ex / 3 + 0.2, 0, 1), BONE)[bell < 0.66]
image[body | (bell < 1), 3] = 255
rim = image[..., 3] > 0
small = image.reshape(N, FINE, N, FINE, 4)
cover = small[..., 3].mean((1, 3)) / 255
colour = (small[..., :3] * (small[..., 3:] / 255)).sum((1, 3)) / np.maximum(1e-6, small[..., 3].sum((1, 3)) / 255)[..., None]
solid = cover > 0.45
inner = solid & np.roll(solid, 1, 0) & np.roll(solid, -1, 0) & np.roll(solid, 1, 1) & np.roll(solid, -1, 1)
colour[solid & ~inner] *= 0.52
picture = Image.fromarray(np.dstack([colour, solid * 255]).clip(0, 255).astype('uint8'), 'RGBA')
picture.save(os.path.join(OUT, 'horn_of_sparta.png'))
if len(sys.argv) > 1:
    back = Image.new('RGBA', (N * 8, N * 8), (139, 139, 139, 255))
    back.alpha_composite(picture.resize((N * 8, N * 8), Image.NEAREST))
    back.save(sys.argv[1])
