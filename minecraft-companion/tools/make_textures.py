"""Draws the companion skins (64x64 player layout) and the item icons."""
import pathlib, random
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / "common/src/main/resources/assets/naparnik/textures"


def shade(color, factor):
    return tuple(max(0, min(255, int(c * factor))) for c in color[:3]) + (255,)


def box(img, u, v, w, h, d, color, rng, noise=0.05):
    """Fills all six faces of a model box whose texture starts at u, v."""
    faces = {"top": (u + d, v, w, d, 1.08), "bottom": (u + d + w, v, w, d, 0.75), "right": (u, v + d, d, h, 0.9),
             "front": (u + d, v + d, w, h, 1.0), "left": (u + d + w, v + d, d, h, 0.9), "back": (u + 2 * d + w, v + d, w, h, 0.95)}
    for x0, y0, fw, fh, light in faces.values():
        for x in range(fw):
            for y in range(fh):
                fade = 1.0 - 0.10 * y / max(1, fh)
                img.putpixel((x0 + x, y0 + y), shade(color, light * fade * rng.uniform(1 - noise, 1 + noise)))
    return {k: f[:4] for k, f in faces.items()}


def rect(img, x, y, w, h, color):
    for i in range(w):
        for j in range(h):
            img.putpixel((x + i, y + j), color[:3] + (255,))


def band(img, u, v, w, h, d, top, size, color, rng):
    """A strip around the four sides of a box, `top` rows below its upper edge."""
    for x in range(2 * (w + d)):
        for y in range(size):
            img.putpixel((u + x, v + d + top + y), shade(color, rng.uniform(0.93, 1.05)))


def skin(index, tone, hair, eyes, jacket, shirt, pants, shoes, accent, style):
    rng = random.Random(index + 7)
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    box(img, 0, 0, 8, 8, 8, tone, rng, 0.02)                       # head
    # hair: crown, back and sides
    rect(img, 8, 0, 8, 8, hair)
    for x in range(8):
        for y in range(8):
            img.putpixel((8 + x, y), shade(hair, rng.uniform(0.88, 1.1)))
            if y < 7:
                img.putpixel((24 + x, 8 + y), shade(hair, rng.uniform(0.85, 1.05)))
            if y < 4 or (y < 6 and x > 4):
                img.putpixel((x, 8 + y), shade(hair, rng.uniform(0.85, 1.05)))
            if y < 4 or (y < 6 and x < 3):
                img.putpixel((16 + x, 8 + y), shade(hair, rng.uniform(0.85, 1.05)))
    fringe = {0: "22212222", 1: "21111112", 2: "33222111", 3: "11111111", 4: "21111112", 5: "22111122"}[style]
    for x, depth in enumerate(fringe):
        for y in range(int(depth)):
            img.putpixel((8 + x, 8 + y), shade(hair, rng.uniform(0.9, 1.08)))
    # face
    for x in (9, 14):
        img.putpixel((x, 12), (245, 245, 245, 255))
    for x in (10, 13):
        img.putpixel((x, 12), eyes + (255,))
    for x in (9, 10, 13, 14):
        img.putpixel((x, 11), shade(hair, 0.85))
    for x in (11, 12):
        img.putpixel((x, 13), shade(tone, 0.86))
    for x in (10, 11, 12, 13):
        img.putpixel((x, 14), shade(tone, 0.68))
    if style == 1:                                                   # short beard
        for x in range(8):
            img.putpixel((8 + x, 15), shade(hair, rng.uniform(0.9, 1.05)))
        for x in (8, 9, 14, 15):
            img.putpixel((x, 14), shade(hair, rng.uniform(0.9, 1.05)))
    # body and arms: jacket over a shirt
    front = box(img, 16, 16, 8, 12, 4, jacket, rng)["front"]
    rect(img, front[0] + 3, front[1], 2, 12, shade(shirt, 1.0))
    rect(img, front[0] + 2, front[1], 4, 1, shade(tone, 0.95))
    band(img, 16, 16, 8, 12, 4, 10, 1, shade(accent, 0.7), rng)      # belt
    rect(img, front[0] + 3, front[1] + 10, 2, 1, (214, 180, 80))
    for x in (1, 6):
        rect(img, front[0] + x, front[1] + 5, 1, 3, shade(jacket, 0.78))
    for u, v in ((40, 16), (32, 48)):                                # arms
        box(img, u, v, 4, 12, 4, jacket, rng)
        band(img, u, v, 4, 12, 4, 7, 1, shade(accent, 1.0), rng)
        band(img, u, v, 4, 12, 4, 8, 4, tone, rng)
        rect(img, u + 8, v, 4, 4, shade(tone, 0.85))
    for u, v in ((0, 16), (16, 48)):                                 # legs
        box(img, u, v, 4, 12, 4, pants, rng)
        band(img, u, v, 4, 12, 4, 9, 3, shoes, rng)
        rect(img, u + 8, v, 4, 4, shade(shoes, 0.6))
    # overlay layer: hair volume, cap, headlamp or headphones
    if style in (0, 2):
        for x in range(32):
            for y in range(3 if x % 5 else 4):
                if not (8 <= x < 16 and y > 1):
                    img.putpixel((32 + x, 8 + y), shade(hair, rng.uniform(0.95, 1.12)))
        for x in range(8):
            for y in range(8):
                img.putpixel((40 + x, y), shade(hair, rng.uniform(0.95, 1.12)))
    if style == 1:                                                   # miner's helmet with a lamp
        for x in range(32):
            for y in range(3):
                img.putpixel((32 + x, 8 + y), shade(accent, 0.8 if y == 2 else rng.uniform(0.95, 1.05)))
        for x in range(8):
            for y in range(8):
                img.putpixel((40 + x, y), shade(accent, rng.uniform(1.0, 1.1)))
        rect(img, 43, 8, 2, 2, (255, 250, 200))
    if style == 3:                                                   # bandana
        for x in range(32):
            img.putpixel((32 + x, 9), shade(accent, rng.uniform(0.95, 1.05)))
            img.putpixel((32 + x, 10), shade(accent, rng.uniform(0.75, 0.85)))
    (OUT / "entity").mkdir(parents=True, exist_ok=True)
    img.save(OUT / "entity" / f"companion_{index}.png")


def suit(index, tone, hair, eyes, coat, vest, shirt, pants, shoes, curls, stubble, scarf=None, long_coat=False, pinstripe=False):
    """A man in a suit: open jacket, buttoned waistcoat, open shirt collar."""
    skin(index, tone, hair, eyes, coat, shirt, pants, shoes, coat, 4)
    rng = random.Random(index + 70)
    img = Image.open(OUT / "entity" / f"companion_{index}.png").convert("RGBA")
    x0, y0 = 20, 20                                                  # chest, 8x12
    for y in range(12):
        for x in range(8):
            if 2 <= x <= 5:
                img.putpixel((x0 + x, y0 + y), shade(vest, rng.uniform(0.95, 1.05)))
            else:
                img.putpixel((x0 + x, y0 + y), shade(coat, rng.uniform(0.95, 1.03) * (1 - 0.01 * y)))
    for x, depth in ((2, 1), (3, 4), (4, 4), (5, 1)):                # shirt in the neckline
        rect(img, x0 + x, y0, 1, depth, shirt)
    rect(img, x0 + 3, y0, 2, 2, shade(tone, 0.95))
    for x in (1, 6):                                                 # lapels
        rect(img, x0 + x, y0, 1, 6, shade(coat, 1.25))
    rect(img, x0 + 2, y0 + 1, 1, 2, shade(coat, 1.25))
    rect(img, x0 + 5, y0 + 1, 1, 2, shade(coat, 1.25))
    for y in (5, 7, 9):
        img.putpixel((x0 + 3, y0 + y), (150, 138, 122, 255) if sum(vest) < 200 else shade(vest, 0.55))
    rect(img, x0, y0 + 8, 2, 1, shade(coat, 0.75))                   # pockets
    rect(img, x0 + 6, y0 + 8, 2, 1, shade(coat, 0.75))
    for x in range(8):                                               # plain back, no belt
        for y in range(12):
            img.putpixel((32 + x, 20 + y), shade(coat, rng.uniform(0.92, 1.0) * (0.85 if x in (3, 4) and y > 7 else 1)))
    for x in list(range(16, 20)) + list(range(28, 32)):
        for y in range(12):
            img.putpixel((x, 20 + y), shade(coat, rng.uniform(0.86, 0.94)))
    for u, v in ((40, 16), (32, 48)):                                # full sleeves with a shirt cuff
        band(img, u, v, 4, 12, 4, 0, 9, coat, rng)
        band(img, u, v, 4, 12, 4, 9, 1, shirt, rng)
    # hair volume on the overlay layer
    for face in range(4):
        for x in range(8):
            length = {0: 6, 1: 2, 2: 6, 3: 7}[face]
            if curls:
                length += rng.choice((-1, 0, 0, 1))
            if face == 1:
                length = (4, 2, 1, 2, 2, 1, 3, 4)[x] if curls else (3, 2, 2, 1, 1, 2, 2, 3)[x]
            for y in range(max(0, min(8, length))):
                if curls or rng.random() > 0.12:
                    light = (1.22 if (x + y) % 3 == 0 else 0.82 if (x + 2 * y) % 5 == 0 else 1.0) if curls else rng.uniform(0.85, 1.2)
                    img.putpixel((32 + face * 8 + x, 8 + y), shade(hair, light))
    for x in range(8):
        for y in range(8):
            light = (1.25 if (x + y) % 3 == 0 else 0.85 if (x * y) % 4 == 1 else 1.05) if curls else rng.uniform(0.9, 1.2)
            img.putpixel((40 + x, y), shade(hair, light))
    if stubble:
        for x, y in ((8, 14), (9, 14), (14, 14), (15, 14), *((8 + i, 15) for i in range(8))):
            r = img.getpixel((x, y))
            img.putpixel((x, y), tuple((2 * r[k] + hair[k]) // 3 for k in range(3)) + (255,))
    img.putpixel((13, 14), shade(tone, 0.80))                        # a hint of a smile
    img.putpixel((14, 13), shade(tone, 0.80))
    if scarf:
        for x in range(24):
            for y in range(2):
                img.putpixel((16 + x, 36 + y), shade(scarf, 0.85 if (x + y) % 3 == 0 else 1.0))
        rect(img, 24, 38, 2, 5, scarf)
    if long_coat:                                                    # coat tails over the legs
        for u, v in ((0, 32), (0, 48)):
            band(img, u, v, 4, 12, 4, 0, 6, coat, rng)
    if pinstripe:                                                    # thin light stripes on jacket, sleeves and trousers
        areas = [(16, 20, 4, 12), (20, 20, 2, 12), (26, 20, 6, 12), (32, 20, 8, 12), (40, 20, 16, 9), (32, 52, 16, 9),
                 (0, 20, 16, 9), (16, 52, 16, 9)]
        for ax, ay, aw, ah in areas:
            for x in range(ax, ax + aw):
                if x % 2 == 0:
                    for y in range(ay, ay + ah):
                        img.putpixel((x, y), shade(img.getpixel((x, y)), 1.22))
    img.save(OUT / "entity" / f"companion_{index}.png")


def henley(index, tone, hair, eyes, top, pants, shoes, gloves):
    """A long-sleeved shirt with a buttoned neck, cargo trousers and gloves."""
    skin(index, tone, hair, eyes, top, top, pants, shoes, top, 5)
    rng = random.Random(index + 170)
    img = Image.open(OUT / "entity" / f"companion_{index}.png").convert("RGBA")
    for x in range(8):                                               # one-piece front, ribbed like a thermal shirt
        for y in range(12):
            img.putpixel((20 + x, 20 + y), shade(top, (1.05 if x % 2 else 0.95) * rng.uniform(0.96, 1.03)))
    band(img, 16, 16, 8, 12, 4, 10, 2, shade(top, 0.8), rng)
    rect(img, 23, 20, 2, 1, tone)                                    # round neck, button placket
    rect(img, 23, 21, 2, 4, shade(top, 0.8))
    for y in (21, 23):
        img.putpixel((23, y), (206, 196, 172, 255))
    for x in (22, 25):
        img.putpixel((x, 20), shade(top, 0.75))
    for u, v in ((40, 16), (32, 48)):                                # full sleeves and gloves
        band(img, u, v, 4, 12, 4, 0, 9, top, rng)
        band(img, u, v, 4, 12, 4, 8, 1, shade(top, 0.75), rng)
        band(img, u, v, 4, 12, 4, 9, 3, gloves, rng)
        rect(img, u + 8, v, 4, 4, shade(gloves, 0.8))
    for u, v in ((0, 16), (16, 48)):                                 # cargo pockets on the outer side
        rect(img, u + (0 if u == 0 else 8), v + 8, 4, 3, shade(pants, 0.78))
    for x in (13, 14):
        img.putpixel((x, 14), shade(tone, 0.68))
    img.save(OUT / "entity" / f"companion_{index}.png")


# 0: in the manner of Patrick Jane from "The Mentalist": wavy dark-blond hair, charcoal pinstripe three-piece suit,
#    open-necked light shirt, no tie
suit(0, (232, 184, 148), (178, 132, 76), (96, 124, 128), (62, 64, 70), (40, 37, 38), (208, 220, 240), (58, 60, 66),
     (70, 44, 30), curls=True, stubble=True, pinstripe=True)
# 1: in the manner of Dexter Morgan from "Dexter": olive henley shirt, black gloves, short auburn hair
henley(1, (226, 176, 140), (104, 60, 36), (104, 112, 66), (92, 94, 66), (70, 62, 50), (38, 32, 28), (30, 30, 34))
# 2: in the manner of Sherlock Holmes: dark curls, long dark coat, blue scarf
suit(2, (238, 206, 182), (50, 36, 32), (104, 146, 160), (44, 46, 58), (60, 58, 66), (226, 226, 232), (40, 42, 50), (28, 26, 28),
     curls=True, stubble=False, scarf=(56, 82, 128), long_coat=True)
skin(3, (224, 178, 142), (92, 60, 36), (58, 96, 150), (58, 92, 74), (226, 222, 210), (62, 72, 98), (66, 48, 36), (170, 112, 54), 0)
skin(4, (212, 162, 124), (52, 38, 30), (72, 92, 60), (150, 74, 48), (214, 206, 190), (74, 66, 60), (44, 38, 36), (226, 176, 48), 1)
skin(5, (236, 194, 162), (198, 152, 82), (70, 120, 120), (54, 78, 128), (236, 236, 236), (88, 82, 74), (58, 44, 38), (190, 64, 58), 2)
skin(6, (164, 114, 82), (30, 24, 24), (60, 40, 28), (72, 74, 82), (120, 134, 92), (96, 92, 68), (40, 36, 34), (178, 48, 44), 3)


def icon(name, rows, palette):
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, char in enumerate(row):
            if char in palette:
                img.putpixel((x, y), palette[char] + (255,))
    (OUT / "item").mkdir(parents=True, exist_ok=True)
    img.save(OUT / "item" / f"{name}.png")


icon("contract", [
    "................", "..ooooooooooo...", ".oppppppppppqo..", ".opPPPPPPPPpqo..", "..oppppppppppo..", "..opiiiiiiippo..",
    "..oppppppppppo..", "..opiiiiippppo..", "..oppppppppppo..", "..opiiiiiippRr..", "..opppppppRRRRr.", "..opiiippprRRrr.",
    "..oppppppppRRr..", ".oqqqqqqqqrr.r..", "..ooooooooo.....", "................"],
    {"o": (92, 66, 40), "p": (238, 222, 180), "P": (250, 240, 208), "q": (206, 182, 132), "i": (96, 84, 72), "R": (206, 48, 44), "r": (140, 26, 28)})
icon("whistle", [
    "................", "..........ss....", ".........s..s...", ".........s..s...", "..........ss....", ".oooooooooWWo...",
    "oLLLLLLLLLLLLo..", "ommmmkkmmmmmmLo.", "ommmmkkmmmmmmmo.", ".ooooommmmmmmmo.", ".....ommmkkmmmo.", ".....ommmkkmmdo.",
    "......ommmmmdo..", ".......oddddo...", "........oooo....", "................"],
    {"o": (48, 52, 60), "L": (236, 240, 244), "m": (178, 186, 196), "d": (128, 136, 148), "k": (34, 36, 42), "s": (196, 60, 52), "W": (222, 228, 234)})
