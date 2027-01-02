"""Download CC0 textures and skies from Poly Haven and pack them for the game.

<name>_c.jpg holds colour with baked occlusion, <name>_n.jpg holds normal.xy and roughness.
Skies are stored as tone-compressed JPEG: value = c / (1 - c), c in linear light after a 2.2 curve.
"""

import concurrent.futures as cf
import json
import os
import sys
import urllib.request

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets")
CACHE = os.environ.get("TEX_CACHE", "/tmp/tex")
TEX = {
    "road": "clean_asphalt", "road2": "asphalt_02", "concrete": "concrete_wall_007", "slab": "concrete_floor_worn_001", "container": "container_side", "metal": "box_profile_metal_sheet",
    "iron": "corrugated_iron_02", "redrock": "cliff_side", "rock": "rock_face_03", "greyrock": "marble_cliff_05", "sand": "sandy_gravel_02", "soil": "red_laterite_soil_stones", "grass": "aerial_grass_rock",
    "forest": "forrest_ground_01", "paving": "rectangular_paving", "brick": "factory_brick", "plaster": "white_plaster_02",
}
SKY = {"port": "kloppenheim_07_puresky", "city": "belfast_sunset_puresky", "canyon": "wasteland_clouds_puresky", "coast": "evening_road_01_puresky", "garage": "kloofendal_overcast_puresky"}


# The API asks every client to name itself: https://github.com/Poly-Haven/Public-API
UA = {"User-Agent": "razryad-asset-fetch/1.0"}


def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()


def get(url):
    path = os.path.join(CACHE, url.split("/")[-1])
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        with open(path + ".part", "wb") as fh:
            fh.write(fetch(url))
        os.rename(path + ".part", path)
    return path


def material(item):
    name, src = item
    files = json.loads(fetch(f"https://api.polyhaven.com/files/{src}"))
    img = lambda k: cv2.imread(get(files[k]["1k"]["jpg"]["url"]), cv2.IMREAD_COLOR)
    col, nor = img("Diffuse"), img("nor_gl")
    rough = img("Rough")[:, :, 1]
    ao = img("AO")[:, :, 1:2].astype(np.float32) / 255 if "AO" in files else 1
    col = np.clip(col * (0.45 + 0.55 * ao), 0, 255).astype(np.uint8)
    pack = np.dstack([rough, nor[:, :, 1], nor[:, :, 2]])  # BGR order: R = nx, G = ny, B = roughness
    full = [cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
    cv2.imwrite(f"{ROOT}/tex/{name}_c.jpg", col, [cv2.IMWRITE_JPEG_QUALITY, 84])
    cv2.imwrite(f"{ROOT}/tex/{name}_n.jpg", pack, [cv2.IMWRITE_JPEG_QUALITY, 84, *full])
    return name, [int(x) for x in col.mean((0, 1))[::-1]], int(rough.mean())


def sky(item):
    name, src = item
    a = cv2.imread(get(f"https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{src}_4k.hdr"), -1)[:, :, :3].astype(np.float32)
    lum = a.mean(2)
    y, x = np.unravel_index(np.argmax(cv2.GaussianBlur(np.minimum(lum, 2000), (0, 0), 12)[:1020]), (1020, a.shape[1]))
    a *= 0.5 / np.median(a[:1000].mean(2))
    a = a[:1126]  # a little below the horizon is enough
    c = np.power(a / (1 + a), 1 / 2.2)
    c = c * 255 + np.random.default_rng(1).uniform(-0.5, 0.5, c.shape)
    cv2.imwrite(f"{ROOT}/sky/{name}.jpg", np.clip(np.round(c), 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
    return name, dict(sunU=round(x / a.shape[1], 4), sunElev=round(90 - y / 2048 * 180, 1), max=round(float(a.max()), 1))


if __name__ == "__main__":
    only = sys.argv[1:]
    os.makedirs(f"{ROOT}/tex", exist_ok=True)
    os.makedirs(f"{ROOT}/sky", exist_ok=True)
    with cf.ThreadPoolExecutor(6) as ex:
        for r in ex.map(material, [i for i in TEX.items() if not only or i[0] in only]):
            print(*r)
        for r in ex.map(sky, [i for i in SKY.items() if not only or i[0] in only]):
            print(*r)
