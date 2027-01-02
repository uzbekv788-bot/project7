"""Pack plant cards into assets/tex/plants_c.png (colour + alpha) and plants_n.jpg (normals)."""

import os
import sys

import cv2
import numpy as np

src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "tex")
ORDER = [("fir_sapling_medium", 0), ("fir_sapling_medium", 90), ("island_tree_02", 0), ("island_tree_02", 90), ("quiver_tree_01", 0), ("searsia_lucida", 0), ("shrub_01", 0), ("shrub_02", 0)]
T = 512
col = np.zeros((T * 2, T * 4, 4), np.uint8)
nor = np.zeros((T * 2, T * 4, 3), np.uint8)
for i, (n, a) in enumerate(ORDER):
    c = cv2.imread(f"{src}/{n}_{a}_color.png", cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    m = cv2.imread(f"{src}/{n}_{a}_normal.png", cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    al = c[:, :, 3]
    rgb = np.power(np.clip(c[:, :, :3], 0, 1), 1 / 2.2)
    # Bleed colour into the empty area so that mipmaps do not get dark edges.
    w = (al > 0.35).astype(np.float32)
    acc, ww = rgb * w[..., None], w.copy()
    nn = m[:, :, :3] * w[..., None]
    for s in (2, 4, 8, 16, 40, 100):
        g = cv2.GaussianBlur(w, (0, 0), s)
        fill = cv2.GaussianBlur(rgb * w[..., None], (0, 0), s) / np.maximum(g, 1e-4)[..., None]
        fn = cv2.GaussianBlur(m[:, :, :3] * w[..., None], (0, 0), s) / np.maximum(g, 1e-4)[..., None]
        q = (ww < 0.5) & (g > 2e-3)
        acc[q], nn[q], ww[q] = fill[q], fn[q], 1
    y, x = i // 4 * T, i % 4 * T
    col[y:y + T, x:x + T, :3] = np.clip(acc * 255, 0, 255)
    col[y:y + T, x:x + T, 3] = np.clip((al - 0.15) / 0.55 * 255, 0, 255)
    nor[y:y + T, x:x + T] = np.clip(nn * 255, 0, 255)
cv2.imwrite(f"{out}/plants_c.webp", col, [cv2.IMWRITE_WEBP_QUALITY, 86])
cv2.imwrite(f"{out}/plants_n.jpg", nor, [cv2.IMWRITE_JPEG_QUALITY, 86])
bg = np.full((*col.shape[:2], 3), 120, np.float32)
a = col[:, :, 3:] / 255.0
cv2.imwrite(f"{src}/preview.jpg", np.vstack([col[:, :, :3] * a + bg * (1 - a), nor]))
