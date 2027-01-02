"""Build cars into assets/cars/*.json.  python build.py [names] [--preview]

Each file is one base64 string, a type every web host serves. Inside: uint32 header length, JSON header, raw arrays (see `pack`). Axes are converted to the
game's: x left, y up, z forward. --preview writes only the .npz used by preview.py.
"""

import base64
import json
import os
import struct
import sys
import time

import numpy as np

import specs
from cargen import MATS, wheel
from meshkit import Mesh, simplify, unit

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "cars")


def compact(m, tol=1e-4):
    """Weld equal vertices (position, normal, material) and drop degenerate faces."""
    f = m.f
    a = np.linalg.norm(np.cross(m.v[f[:, 1]] - m.v[f[:, 0]], m.v[f[:, 2]] - m.v[f[:, 0]]), axis=1)
    f, mat = f[a > 1e-9], m.m[a > 1e-9]
    v, n, mm = m.v[f.ravel()], m.n[f.ravel()], np.repeat(mat, 3)
    k = np.round((v + 4) / tol).astype(np.int64)
    k = (k[:, 0] * 100003 + k[:, 1]) * 100003 + k[:, 2]
    q = np.round((n + 1) * 24).astype(np.int64)
    k = k * 7919 + ((q[:, 0] * 50 + q[:, 1]) * 50 + q[:, 2]) * 32 + mm
    _, first, inv = np.unique(k, return_index=True, return_inverse=True)
    nf = inv.reshape(-1, 3)
    nf = nf[(nf[:, 0] != nf[:, 1]) & (nf[:, 1] != nf[:, 2]) & (nf[:, 0] != nf[:, 2])]
    used, idx = np.unique(nf.ravel(), return_index=True)
    order = used[np.argsort(idx)]
    remap = np.zeros(len(first), int)
    remap[order] = np.arange(len(order))
    return v[first][order], n[first][order], mm[first][order], remap[nf]


def weld(m, tol=4e-4):
    """Merge vertices by position only: distant versions do not need hard edges."""
    k = np.round((m.v + 4) / tol).astype(np.int64)
    k = (k[:, 0] * 50021 + k[:, 1]) * 50021 + k[:, 2]
    _, first, inv = np.unique(k, return_index=True, return_inverse=True)
    n = np.zeros((len(first), 3))
    np.add.at(n, inv, m.n)
    f = inv[m.f]
    ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
    return Mesh(m.v[first], f[ok], unit(n), m.m[ok])


def occlusion(v, n, scene_v, scene_f, rays=40, reach=1.0, seed=3):
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector

    rng = np.random.default_rng(seed)
    hit = RayMeshIntersector(trimesh.Trimesh(scene_v, scene_f, process=False))
    t = np.where(np.abs(n[:, :1]) < 0.8, [[1.0, 0, 0]], [[0, 1.0, 0]])
    a = np.cross(n, t)
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(n, a)
    out = np.zeros(len(v))
    for i in range(rays):
        u, w = (i + rng.random(len(v))) / rays, 2 * np.pi * rng.random(len(v))
        r = np.sqrt(u)
        d = a * (r * np.cos(w))[:, None] + b * (r * np.sin(w))[:, None] + n * np.sqrt(1 - u)[:, None]
        idx, ray, loc = hit.intersects_id(v + n * 0.004, d, multiple_hits=False, return_locations=True)
        far = np.linalg.norm(loc - v[ray], axis=1) if len(ray) else np.zeros(0)
        out[ray] += np.clip(1 - far / reach, 0, 1) ** 0.5
    return 1 - out / rays


def pack(path, parts, meta):
    blob, head = bytearray(), dict(meta, parts={})
    for name, (v, n, m, f, ao) in parts.items():
        V, N = v[:, [1, 2, 0]], n[:, [1, 2, 0]]
        s = float(np.abs(V).max()) or 1.0
        e = dict(scale=s / 32767, verts=len(V), tris=len(f))
        big = len(V) > 65535
        for key, arr in (("p", np.round(V / s * 32767).astype("<i2")), ("n", np.round(N * 127).astype("i1")), ("m", np.c_[m, np.round(ao * 255)].astype("u1")), ("i", f.astype("<u4" if big else "<u2"))):
            while len(blob) % 4:
                blob.append(0)
            e[key] = len(blob)
            blob += arr.tobytes()
        e["big"] = big
        head["parts"][name] = e
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-(len(h) + 4) % 4)
    with open(path, "w") as fh:
        fh.write('"' + base64.b64encode(struct.pack("<I", len(h)) + h + bytes(blob)).decode() + '"\n')


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    os.makedirs("/tmp/cars", exist_ok=True)
    for name in a or specs.CARS:
        t = time.time()
        c = specs.CARS[name]()
        full, glass = c.build()
        P = dict(body=compact(full), glass=compact(glass))
        st, rim = c.wheel
        W = []
        for k, i in (("wf", 0), ("wr", 1)):
            s, q = wheel(c.rw[i], c.tw[i], st, rim + (0.01 if i else 0), dish=0.03 + 0.03 * i)
            P[k], P[k + "s"] = compact(s), compact(q)
            P[k + "_lo"] = compact(wheel(c.rw[i], c.tw[i], st, rim, detail=False, dish=0.03)[0])
        axles = [[c.xf, c.rw[0], c.tw[0]], [c.xr, c.rw[1], c.tw[1]]]
        track = [float(c.W(c.xf)) + c.flare[0], float(c.W(c.xr)) + c.flare[1]]
        d = {f"{k}_{q}": x for k, p in P.items() for q, x in zip("vnmf", p)}
        np.savez(f"/tmp/cars/{name}.npz", axles=np.array(axles), track=np.array(track), inset=c.inset_wheels, **d)
        if "--preview" in sys.argv:
            print(name, len(P["body"][3]), len(P["glass"][3]), f"{time.time() - t:.1f}s", flush=True)
            continue
        # Everything that blocks light: the body, wheels and the road.
        v, n, m, f = P["body"]
        sv, sf = [v], [f]
        k = len(v)
        hubs = []
        for i, w in enumerate(("wf", "wr")):
            y = track[i] - c.tw[i] / 2 - c.inset_wheels
            hubs.append([y, c.rw[i], axles[i][0]])
            for sg in (1, -1):
                q, _, _, g = P[w + "_lo"]
                sv.append(q * [1, sg, 1] + [axles[i][0], sg * y, c.rw[i]])
                sf.append(g + k)
                k += len(q)
        sv.append(np.array([[-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0]], float))
        sf.append(np.array([[0, 1, 2], [0, 2, 3]]) + k)
        ao = occlusion(v, n, np.vstack(sv), np.vstack(sf))
        out = dict(body=(v, n, m, f, ao))
        gv, gn, gm, gf = P["glass"]
        out["glass"] = (gv, gn, gm, gf, np.ones(len(gv)))
        for lod in (1, 2):
            q, g = specs.CARS[name]().build(lod)
            drop_ids = [MATS[x] for x in (("seat", "interior") if lod == 1 else ("seat", "interior", "gap", "plate", "caliper", "lens"))]
            q = weld(Mesh(q.v, q.f[~np.isin(q.m, drop_ids)], q.n, q.m[~np.isin(q.m, drop_ids)]))
            q = simplify(q, *((20, 0.35), (45, 1.0))[lod - 1], rounds=40, straight=(0.985, 0.93)[lod - 1])[0]
            g = simplify(weld(g), 30, 0.6, rounds=40, straight=0.97)[0]
            vv, nn, mm, ff = compact(q)
            out[f"body{lod}"] = (vv, nn, mm, ff, occlusion(vv, nn, np.vstack(sv), np.vstack(sf), 24))
            q = compact(g)
            out[f"glass{lod}"] = (*q, np.ones(len(q[0])))
        for w in ("wf", "wr", "wfs", "wrs", "wf_lo", "wr_lo"):
            q = P[w]
            r = np.hypot(q[0][:, 0], q[0][:, 2])
            depth = np.clip((q[0][:, 1].max() - q[0][:, 1]) / 0.16, 0, 1)
            out[w] = (*q, np.where(r > 0.95 * r.max(), 1, 1 - 0.75 * depth))
        os.makedirs(OUT, exist_ok=True)
        box = [float(v[:, 0].min()), float(v[:, 0].max()), float(np.abs(v[:, 1]).max()), float(v[:, 2].max())]
        pack(os.path.join(OUT, f"{name}.json"), out, dict(name=name, hubs=hubs, radius=list(c.rw), width=list(c.tw), box=box))
        print(name, {k: len(p[3]) for k, p in out.items() if k[0] in "bg"}, os.path.getsize(os.path.join(OUT, f"{name}.json")) // 1024, "KB", f"{time.time() - t:.1f}s", flush=True)


if __name__ == "__main__":
    main()
