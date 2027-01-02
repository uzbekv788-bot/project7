"""Car body builder. A car is a set of profile curves plus features cut into the surface."""

import numpy as np

from meshkit import (Curve, Mesh, blob, box, cut, drop, ellipsoid, grad, inset, isosurface, lathe, poly,
                     polyline, prism, project, refine, rot, side_of, simplify, smax, smin, smooth_by_position, sstep, tube, unit)

MATS = dict(paint=0, glass=1, gloss=2, plastic=3, carbon=4, chrome=5, drl=6, tail=7, grille=8, gap=9, interior=10,
            bucket=11, lens=12, amber=13, rubber=14, accent=15, plate=16, caliper=17, disc=18, rim=19, reverse=20,
            clear=21, seat=22, mirror=23, redglass=24, seam=25)
M = MATS


class Car:
    def __init__(s, **k):
        d = dict(pn=0.28, pr=0.2, pnp=2.6, prp=2.6, r_top=0.09, r_bot=0.05, r_nose=0.08, r_tail=0.06, k_cabin=0.05,
                 crown=0.02, roof_crown=0.10, tumble=0.55, tcurve=0.35, r_roof=0.10, sec=[(0, 0.93), (0.35, 0.985), (0.6, 1.0), (1, 0.955)],
                 flare=(0.03, 0.03), flare_w=0.26, arch=(0.385, 0.395), crown_p=2.4, lines=[], bulges=[], rw=(0.34, 0.35), tw=(0.245, 0.3),
                 h=0.032, nose=[(0.0, 0.1), (0.3, 0.0), (0.6, 0.06), (0.9, 0.3)], tailp=[(0.0, 0.1), (0.4, 0.03), (0.8, 0.0), (1.1, 0.1)], cabin=True,
                 inset_wheels=0.012, lod=(5.0, 0.10), arch_in=0.80, level=0)
        d.update(k)
        s.__dict__.update(d)
        c = lambda p, q=0.07: p if callable(p) else Curve(p, q)
        s.W, s.zs, s.zt, s.zb = c(s.W), c(s.zs), c(s.zt), c(s.zb)
        s.sec, s.nose, s.tailp = c(s.sec, 0.04), c(s.nose, 0.03), c(s.tailp, 0.03)
        if s.cabin:
            s.cx = (min(p[0] for p in s.roof) - 0.25, max(p[0] for p in s.roof) + 0.25)
            s.roof, s.wg = c(s.roof, 0.09), c(s.wg, 0.09)
        s.Wn, s.Wr = float(s.W(s.x1 - 0.1)), float(s.W(s.x0 + 0.1))
        s.cuts, s.ops, s.parts, s.post = [], [], Mesh(), []

    # ---- implicit surface -------------------------------------------------------------------------
    def fields(s, x, y, z):
        y = np.abs(y)
        zs, zb, W = s.zs(x), s.zb(x), s.W(x)
        t = np.clip((z - zb) / (zs - zb), -0.2, 1.3)
        Y = W * s.sec(t)
        for i, xa in enumerate((s.xf, s.xr)):
            r = np.hypot(x - xa, z - s.rw[i])
            Y = Y + s.flare[i] * (1 - sstep(s.arch[i] + 0.015, s.arch[i] + s.flare_w, r)) * sstep(0.1, 0.25, z)
        for ln in s.lines:
            Y = Y + ln(x, z)
        u = np.clip(y / W, 0, 1.3)
        Z = zs + (s.zt(x) - zs) * (1 - u**s.crown_p) - s.crown * u**4
        for b in s.bulges:
            Z = Z + b(x, y)
        side, top = y - Y, z - Z
        b = smax(side, top, s.r_top)
        b = smax(b, zb - z, s.r_bot)
        front = x - (s.x1 - s.pn * (y / s.Wn) ** s.pnp - s.nose(z))
        back = (s.x0 + s.pr * (y / s.Wr) ** s.prp + s.tailp(z)) - x
        b = smax(smax(b, front, s.r_nose), back, s.r_tail)
        if not s.cabin:
            return b, side, top, top, top
        dz = z - zs
        gs = y - (s.wg(x) - s.tumble * np.maximum(dz, -0.1) - s.tcurve * np.maximum(dz, 0) ** 2)
        gt = z - (s.roof(x) - s.roof_crown * y * y)
        g = np.maximum(smax(gs, gt, s.r_roof), np.maximum(s.cx[0] - x, x - s.cx[1]))
        g = smax(smax(np.maximum(g, zb + 0.15 - z), front, s.r_nose), back, s.r_tail)
        return b, side, top, g, gs - gt

    def F(s, x, y, z):
        b, _, _, g, _ = s.fields(x, y, z)
        return smin(b, g, s.k_cabin) if s.cabin else b

    def hit(s, o, d, far=3.0):
        """First point where a ray from outside meets the body."""
        o, d = np.array(o, float), np.array(d, float)
        t = np.linspace(0, far, 600)
        p = o + d * t[:, None]
        v = s.F(*p.T)
        i = np.argmax(v < 0)
        if v[i] >= 0:
            return None
        a, b = t[i - 1], t[i]
        for _ in range(20):
            m = (a + b) / 2
            a, b = (a, m) if s.F(*(o + d * m)[:, None])[0] < 0 else (m, b)
        return o + d * b

    def normal(s, p):
        return unit(grad(s.F, np.array(p, float)[None]))[0]

    # ---- features ---------------------------------------------------------------------------------
    def view(s, kind, pts, r=0.02, lim=None):
        """2D outline in a view. lim keeps it on one side of the car."""
        g = pts if callable(pts) else poly(pts, r)
        if kind == "side":
            return lambda x, y, z: np.maximum(g(x, z), (0.3 if lim is None else lim) - np.abs(y))
        if kind == "front":
            return lambda x, y, z: np.maximum(g(np.abs(y), z), (s.x1 - 1.1 if lim is None else lim) - x)
        if kind == "rear":
            return lambda x, y, z: np.maximum(g(np.abs(y), z), x - (s.x0 + 0.5 if lim is None else lim))
        return lambda x, y, z: np.maximum(g(x, np.abs(y)), (0.5 if lim is None else lim) - z)

    def region(s, phi, mat, depth=0.0, wall="gap", axis=None, cover=None, size=0.02, floor=None):
        """Paint the region phi < 0, optionally pushing it in along the normal or an axis."""
        s.cuts.append((phi, size))
        s.ops.append(dict(phi=phi, mat=M[mat], depth=depth, wall=M[wall], axis=axis, cover=cover))

    def gap(s, kind, pts, w=0.0038, lim=None, where=None):
        d = polyline(pts)
        v = s.view(kind, lambda a, b: d(a, b) - w, lim=lim)
        phi = v if where is None else (lambda x, y, z: np.maximum(v(x, y, z), where(x, y, z)))
        sd = side_of(pts)
        uv = {"side": lambda x, y, z: (x, z), "front": lambda x, y, z: (y, z), "rear": lambda x, y, z: (y, z), "top": lambda x, y, z: (x, y)}[kind]
        s.region(phi, "seam", size=None)
        s.cuts[-1] = (phi, None, lambda x, y, z: sd(*uv(x, y, z)), lambda x, y, z: (d(*uv(x, y, z)) < 0.07) & (v(x, y, z) < 0.07))

    def side_glass(s, pts, r=0.03, frame=0.014, mat="glass"):
        g = poly(pts, r)
        f = lambda e: lambda x, y, z: np.maximum(np.maximum(g(x, z) + e, 0.02 - s.fields(x, y, z)[4]), 0.3 - np.abs(y))
        s.region(f(-frame), "gloss", 0.004, "gloss")
        s.region(f(0.004), mat, 0.004, "gloss")

    def top_glass(s, xa, xb, pillar=0.035, z_gap=None, bow=0.1, bow2=0.05, frame=0.03, mat="glass", taper=0.0):
        """Windscreen or rear window: the roof-side face of the cabin between two bowed lines."""

        def f(e):
            def phi(x, y, z):
                _, _, _, _, a = s.fields(x, y, z)
                lo = xa + e * 1.2 - x - bow * y * y
                hi = x - (xb - e * 1.2) + bow2 * y * y
                base = s.F(x, y, z) * 0 + (s.zt(x) + 0.012 + e) - z
                return np.maximum(np.maximum(lo, hi), np.maximum(a + pillar + e * 1.3, base))

            return phi

        s.region(f(0), "gloss", 0.003, "gloss")
        s.region(f(frame), mat, 0.002, "gloss")

    def headlight(s, pts, r=0.012, depth=0.06, lenses=(), drl=None, drl_w=0.011, view="front", lens_r=0.036, lim=None, inner=None):
        phi = s.view(view, pts, r, lim)
        ax = {"front": (-1, 0, 0), "top": (-0.5, 0, -0.8)}[view]
        s.region(phi, "bucket", depth, "bucket", axis=ax, cover="clear", size=0.012)
        g = poly(pts, r)
        if drl:
            for d in drl:
                e = polyline(d)
                s.post.append(("strip", d, drl_w, "drl", view, 0.018))
        for (a, b) in lenses:
            s.post.append(("lens", (a, b), lens_r, view))

    def taillight(s, pts, r=0.012, strips=(), w=0.012, base="redglass", lim=None, depth=0.012, strip_mat="tail"):
        s.region(s.view("rear", pts, r, lim), base, depth, "gap", axis=(1, 0, 0), size=0.014)
        for d in strips:
            s.post.append(("strip", d, w, strip_mat, "rear", 0.004))

    # ---- assembly ---------------------------------------------------------------------------------
    def body(s, h=None, detail=True):
        h = h or s.h
        top = (max(s.roof.v) if s.cabin else max(s.zt.v)) + 0.12
        m = isosurface(s.F, (s.x0 - 0.12, -0.07, 0.02), (s.x1 + 0.12, max(s.W.v) + 0.15, top), h)
        m, neg = cut(m, lambda x, y, z: y, s.F)
        m = drop(m, neg)
        m.v[np.abs(m.v[:, 1]) < 1e-4, 1] = 0
        glass = Mesh()
        arches = []
        for i, xa in enumerate((s.xf, s.xr)):
            ra, zw = s.arch[i], s.rw[i]
            arches.append(lambda x, y, z, xa=xa, ra=ra, zw=zw: np.maximum(np.hypot(x - xa, np.maximum(z - zw, 0) * 1.0 + np.minimum(z - zw, 0) * 0.15) - ra, float(s.W(xa)) * s.arch_in - y))
        skip = (M["gap"], M["seam"]) if s.level < 2 else (M["gap"], M["seam"], M["gloss"], M["accent"], M["plastic"])
        keep = [detail or o["mat"] not in skip for o in s.ops]
        cuts = [c for c, k in zip(s.cuts, keep) if k]
        ops = [o for o, k in zip(s.ops, keep) if k]
        for a in arches:
            m = refine(m, lambda x, y, z, a=a: np.abs(a(x, y, z)) < h, h * 0.6, s.F, 2)
            m, _ = cut(m, a, s.F)
        for phi, size, *centre in cuts:
            if centre:
                m, _ = cut(m, centre[0], s.F, centre[1])
            elif size < h:
                sz = size if detail else 9
                if detail:
                    m = refine(m, lambda x, y, z, p=phi, q=sz: np.abs(p(x, y, z)) < q * 0.6, sz, s.F, 2)
            m, _ = cut(m, phi, s.F)
        m, _ = cut(m, lambda x, y, z: z - s.zb(x) - 0.014, s.F)
        cen = m.v[m.f].mean(1)
        # One label per face: a bit for every region it belongs to.
        lab = (cen[:, 2] < s.zb(cen[:, 0]) + 0.014).astype(np.int64)
        for k, p in enumerate([o["phi"] for o in ops] + arches):
            lab |= (p(*cen.T) < 0).astype(np.int64) << (k + 1)
        m, lab = simplify(m, *s.lod, label=lab)
        cen = m.v[m.f].mean(1)
        masks = [(lab >> (k + 1)) & 1 == 1 for k in range(len(ops))]
        am = [(lab >> (k + 1 + len(ops))) & 1 == 1 for k in range(2)]
        for k, o in enumerate(ops):
            m.m[masks[k]] = o["mat"]
        # Later features win where regions overlap.
        for k in range(len(ops)):
            for j in range(k + 1, len(ops)):
                if ops[j]["depth"] >= 0 and not ops[k]["cover"]:
                    masks[k] = masks[k] & ~masks[j] if ops[j]["depth"] == 0 else masks[k]
        under = lab & 1 == 1
        m.m[under] = M["gap"]
        for k, o in enumerate(ops):
            r = masks[k]
            if o["cover"] and r.any():
                c = drop(Mesh(m.v, m.f, m.n, np.full(len(m.f), M[o["cover"]])), ~r)
                glass.add(c)
            if not o["depth"] or not r.any() or not detail:
                continue
            d = o["depth"]
            mv = (lambda v, n, d=d: v - n * d) if o["axis"] is None else (lambda v, n, d=d, a=np.array(o["axis"], float): v + a * d)
            k0 = len(m.f)
            m = inset(m, r, mv, o["wall"])
            pad = np.zeros(len(m.f) - k0, bool)
            masks = [np.concatenate([q, pad]) for q in masks]
            am = [np.concatenate([q, pad]) for q in am]
        for i in range(len(am)):
            def well(v, n):
                v = v.copy()
                v[:, 1] = np.minimum(v[:, 1] - 0.05, 0.5)
                return v

            k0 = len(m.f)
            m = inset(m, am[i], well, M["gap"], M["gap"])
            am = [np.concatenate([w, np.zeros(len(m.f) - k0, bool)]) for w in am]
        g = m.m == M["glass"]
        glass.add(drop(m, ~g))
        m = drop(m, g)
        for p in s.post:
            if detail or (p[0] == "strip" and p[3] in ("tail", "drl")):
                s._post(m, glass, p)
        return m, glass

    def _post(s, m, glass, p):
        if p[0] == "lens":
            _, (a, b), r, view = p
            o, d = ((s.x1 + 0.5, a, b), (-1, 0, 0)) if view == "front" else ((a, b, 2.0), (0, 0, -1))
            q = s.hit(o, d)
            if q is None:
                return
            q = q + np.array([-0.05, 0, -0.005])
            prof = [(r * 1.18, -0.02), (r * 1.18, 0.012), (r * 1.02, 0.016), (r * 0.98, 0.006)]
            m.add(lathe(prof, 20, M["chrome"]).moved(q, rot("z", -np.pi / 2)))
            dome = [(r * np.cos(t), 0.004 + r * 0.45 * np.sin(t)) for t in np.linspace(0, np.pi / 2, 6)]
            m.add(lathe(dome, 20, M["lens"]).moved(q, rot("z", -np.pi / 2)))
        elif p[0] == "strip":
            _, pts, w, mat, view, depth = p
            P = np.array(pts, float)
            if len(P) < 2:
                return
            seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
            t = np.linspace(0, seg[-1], max(8, int(seg[-1] / 0.018)) if s.level == 0 else max(5, int(seg[-1] / (0.07 * s.level))))
            a, b = np.interp(t, seg, P[:, 0]), np.interp(t, seg, P[:, 1])
            path = []
            for u, v in zip(a, b):
                if view == "front":
                    q = s.hit((s.x1 + 0.5, u, v), (-1, 0, 0))
                elif view == "rear":
                    q = s.hit((s.x0 - 0.5, u, v), (1, 0, 0))
                else:
                    q = s.hit((u, v, 2.0), (0, 0, -1))
                if q is not None:
                    path.append(q - s.normal(q) * depth)
            if len(path) > 3:
                m.add(tube(path, w / 2 * (1 + 0.35 * s.level), (8, 5, 4)[s.level], M[mat], flat=1.0))

    def outline(s, z, n=90, off=0.0):
        """Plan outline of the left half at height z, from nose to tail."""
        out = []
        for a in np.linspace(0, np.pi, n):
            c = np.array([0.5 * (s.x0 + s.x1), 0, z])
            d = np.array([np.cos(a) * 2.9, np.sin(a) * 1.25, 0])
            q = s.hit(c + d * 1.15, -d / np.linalg.norm(d))
            if q is not None:
                out.append(q)
        P = np.array(out)
        if off:
            T = unit(np.gradient(P, axis=0))
            P = P + np.c_[T[:, 1], -T[:, 0], np.zeros(len(P))] * -off
        return P

    def splitter(s, z, t=0.016, out=0.05, back=0.45, mat="carbon", zref=None):
        P = s.outline(zref or z + 0.07, 160)
        P = P[P[:, 0] > s.x1 - back]
        T = unit(np.gradient(P, axis=0))
        Q = P + np.c_[-T[:, 1], T[:, 0], np.zeros(len(P))] * -out * sstep(s.x1 - back, s.x1 - back + 0.25, P[:, 0])[:, None]
        Q[Q[:, 1] < 0.004, 1] = 0
        ring = np.vstack([Q[:, :2], [[s.x1 - back - 0.1, Q[-1, 1] - 0.06], [s.x1 - back - 0.1, 0]]])
        s.parts.add(prism(ring, z, z + t, M[mat], "xy"))

    def skirt(s, z=0.13, t=0.05, out=0.03, mat="carbon", x=(None, None), zref=0.24):
        xa = x[0] if x[0] is not None else s.xr + s.arch[1] + 0.02
        xb = x[1] if x[1] is not None else s.xf - s.arch[0] - 0.02
        xs = np.linspace(xa, xb, 20)
        y = np.array([s.hit((q, 1.6, zref), (0, -1, 0))[1] for q in xs])
        o = y + out * np.sin(np.linspace(0.25, np.pi - 0.25, 20)) ** 0.5
        ring = np.vstack([np.c_[xs, o], np.c_[xs, y - 0.12][::-1]])
        s.parts.add(prism(ring, z, z + t, M[mat], "xy"))

    def diffuser(s, z=0.14, h=0.13, n=3, w=0.55, L=0.30, mat="carbon"):
        for y in np.linspace(0.1, w, n):
            q = s.hit((s.x0 - 0.5, y, z + h * 0.8), (1, 0, 0))
            x = q[0] if q is not None else s.x0
            s.parts.add(prism([(x + 0.035, z + 0.01), (x + 0.05, z + h), (x + L, z + 0.03), (x + L, z)], y - 0.006, y + 0.006, M[mat], "xz"))

    def exhaust(s, y, z, r=0.042, mat="chrome", oval=1.0, out=0.025):
        q = s.hit((s.x0 - 0.6, y, z), (1, 0, 0))
        x = (q[0] if q is not None else s.x0 + 0.05) - out
        p = [(r * 0.82, 0.16), (r * 0.82, 0.004), (r * 0.9, -0.002), (r, 0.004), (r, 0.14)]
        m = lathe(p, 24, M[mat]).moved(r=rot("z", -np.pi / 2))
        m.v[:, 1] *= oval
        s.parts.add(m.moved((x, y, z)))
        d = lathe([(0.0001, 0.1), (r * 0.82, 0.1)], 24, M["gap"]).moved(r=rot("z", -np.pi / 2))
        d.v[:, 1] *= oval
        d.f = d.f if (np.cross(d.v[d.f[:, 1]] - d.v[d.f[:, 0]], d.v[d.f[:, 2]] - d.v[d.f[:, 0]])[:, 0].sum() < 0) else d.f[:, ::-1]
        d.n[:] = (-1, 0, 0)
        s.parts.add(d.moved((x, y, z)))

    def mirror(s, x, z, size=(0.07, 0.115, 0.062), out=0.13, arm="gloss", lift=0.05, mat="paint"):
        q = s.hit((x, 1.6, z), (0, -1, 0))
        c = q + np.array([-0.02, out, lift])
        e = ellipsoid((0, 0, 0), np.array(size) * 1.12)

        def f(x_, y_, z_):
            b = smax(e(x_, y_, z_), np.abs(z_) - size[2] * 0.86, 0.03)
            return smax(b, -x_ - size[0] * 0.42, 0.012)

        b = blob(f, [-v * 1.4 for v in size], [v * 1.4 for v in size], 0.016, M[mat])
        back = b.n[b.f].mean(1)[:, 0] < -0.9
        b.m[back] = M["mirror"]
        s.parts.add(b.moved(c))
        s.parts.add(tube([q + [0.03, -0.04, -0.01], q + [0.02, out * 0.45, lift * 0.35], c + [0.01, -size[1] * 0.5, -size[2] * 0.35]], [0.022, 0.016, 0.014], 8, M[arm], flat=0.6, up=(1, 0, 0)))

    def handle(s, x, z, L=0.17, mat="paint", flush=False):
        q = s.hit((x, 1.6, z), (0, -1, 0))
        if flush:
            g = poly([(x - L / 2, z - 0.014), (x + L / 2, z - 0.014), (x + L / 2, z + 0.014), (x - L / 2, z + 0.014)], 0.012)
            s.region(lambda X, Y, Z: np.maximum(np.abs(g(X, Z)) - 0.002, 0.3 - Y), "seam", size=0.016)
            return
        xs = np.linspace(x - L / 2, x + L / 2, 9)
        P = []
        for i, u in enumerate(xs):
            p = s.hit((u, 1.6, z), (0, -1, 0))
            P.append(p + [0, 0.024 * np.sin(np.pi * i / 8) ** 0.4 + 0.002, 0])
        s.parts.add(tube(P, 0.011, 8, M[mat], flat=1.3))

    def wing(s, x, z, half, chord=0.24, t=0.022, pylon=0.45, plate=0.1, mat="carbon", sweep=0.05, curve=0.0, zbase=None):
        u = np.linspace(0, 1, 12)
        up = np.c_[u, 0.55 * t * 4 * np.sqrt(u) * (1 - u) - 0.04 * np.sin(np.pi * u)]
        lo = np.c_[u, -0.75 * t * 4 * np.sqrt(u) * (1 - u) - 0.10 * np.sin(np.pi * u) * 0.6]
        up[:, 1] += 0
        sec = np.vstack([up, lo[1:-1][::-1]])
        sec = np.c_[(0.5 - sec[:, 0]) * chord, sec[:, 1] * chord + (sec[:, 0]) * chord * 0.16]
        ys = np.linspace(-half, half, 21)
        V = np.array([[(x - sweep * (abs(y) / half) ** 2 + a, y, z + b - curve * (abs(y) / half) ** 2) for a, b in sec] for y in ys])
        k = len(sec)
        F2 = []
        for i in range(len(ys) - 1):
            j = np.arange(k)
            n = (j + 1) % k
            F2 += [np.c_[i * k + j, i * k + n, (i + 1) * k + n], np.c_[i * k + j, (i + 1) * k + n, (i + 1) * k + j]]
        m = Mesh(V.reshape(-1, 3), np.vstack(F2), None, M[mat])
        c = ((m.v[m.f].mean(1) - [x, 0, z]) * [1, 0, 1] * np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]])).sum()
        if c < 0:
            m = Mesh(m.v, m.f[:, ::-1], None, M[mat])
        s.whole = getattr(s, "whole", Mesh()).add(m)
        xe = x - sweep
        if plate:
            s.parts.add(prism([(xe + chord * 0.62, z - plate * 0.75), (xe + chord * 0.62, z + 0.02), (xe + chord * 0.3, z + plate * 0.5), (xe - chord * 0.62, z + plate * 0.62), (xe - chord * 0.62, z - plate * 0.45)], half - 0.004, half + 0.008, M[mat], "xz"))
        if pylon:
            q = s.hit((x, pylon, 2.2), (0, 0, -1))
            zb = (q[2] if q is not None else z - 0.2) - 0.02
            s.parts.add(prism([(x + 0.10, zb), (x + 0.035, z + 0.004), (x - 0.05, z + 0.004), (x - 0.05, zb)], pylon - 0.007, pylon + 0.007, M["gloss"], "xz"))

    def interior(s, xd, zf=0.34, seat=(-0.25, 0.36), zbelt=None, roll=False):
        zb = zbelt or float(s.zs(xd - 0.3))
        xe = s.xr + 0.25
        half = float(s.wg(seat[0])) - 0.06
        P = s.parts
        P.add(prism([(xd + 0.25, zb - 0.02), (xd + 0.02, zb + 0.035), (xd - 0.10, zb + 0.0), (xd - 0.16, zb - 0.2), (xd + 0.2, zb - 0.35)], 0, half, M["interior"], "xz"))
        P.add(box((0.5 * (xd + xe), half / 2, zf), (xd - xe, half, 0.03), M["interior"]))
        P.add(box((0.5 * (xd + xe) - 0.1, 0.05, zf + 0.12), (xd - xe - 0.25, 0.1, 0.22), M["interior"]))
        x, y = seat
        b = lambda c, r, a: blob(lambda u, v, w: smax(smax(np.abs(u) - r[0], np.abs(v) - r[1], 0.06), np.abs(w) - r[2], 0.06), [-q * 1.2 - 0.02 for q in r], [q * 1.2 + 0.02 for q in r], 0.045, M["seat"]).moved(c, rot("y", a))
        P.add(b((x + 0.16, y, zf + 0.12), (0.25, 0.22, 0.08), 0.12))
        top = float(s.roof(x - 0.3)) - s.roof_crown * 0.2 - 0.10
        hb = (top - zf - 0.14) / 2
        P.add(b((x - 0.13, y, zf + 0.10 + hb * 0.8), (0.06, 0.22, hb * 0.82), -0.35))
        P.add(b((x - 0.10 - hb * 0.62, y, top - 0.09), (0.04, 0.12, 0.075), -0.25))
        if not hasattr(s, "whole"):
            s.whole = Mesh()
        a = np.linspace(0, 2 * np.pi, 25)[:-1]
        ring = np.c_[np.zeros(24), np.cos(a) * 0.17, np.sin(a) * 0.17]
        st = tube(ring, 0.014, 6, M["seat"], closed=True, up=(1, 0, 0)).add(box((0, 0, 0), (0.03, 0.3, 0.05), M["seat"]))
        s.whole.add(st.moved((xd - 0.27, y, zb - 0.01), rot("y", 0.35)))

    def build(s, level=0):
        """Returns opaque and transparent meshes of the whole car without wheels."""
        s.level = level
        if level:
            s.lod = ((16, 0.30), (30, 0.7))[level - 1]
        m, g = s.body((None, 0.055, 0.11)[level], level == 0)
        m.add(Mesh(s.parts.v, s.parts.f, s.parts.n, s.parts.m))
        full = Mesh().add(m).add(m.mirrored())
        if hasattr(s, "whole"):
            full.add(s.whole)
        G = Mesh().add(g).add(g.mirrored())
        return full, G


def wheel(R, W, style="five", rim=None, mat="rim", caliper=True, detail=True, lip=0.018, dish=0.03):
    """Left wheel centred at the origin, outer face towards +y. Returns (spinning, static) meshes."""
    rr = rim or R - 0.085
    seg = 56 if detail else 20
    hw = W / 2
    side = R - rr
    tyre = [(rr - 0.006, hw - 0.022), (rr + 0.006, hw - 0.006), (rr + side * 0.28, hw + 0.006), (rr + side * 0.55, hw + 0.005), (rr + side * 0.8, hw - 0.006), (R - 0.010, hw - 0.022), (R - 0.002, hw - 0.045), (R, hw - 0.075)]
    if detail:
        for g in (0.34, 0.12):
            y = hw * g * 1.35
            tyre += [(R, y + 0.006), (R - 0.008, y + 0.005), (R - 0.008, y - 0.005), (R, y - 0.006)]
    tyre += [(r, -y) for r, y in tyre[::-1]]
    spin = lathe(tyre, seg, M["rubber"], 0.75)
    b = rr - 0.014
    barrel = [(rr - 0.004, hw - 0.018), (rr + 0.004, hw - 0.006), (rr + 0.001, hw + 0.001), (rr - lip * 0.5, hw + 0.001), (rr - lip, hw - 0.008), (b - 0.02, hw - dish - 0.03), (b - 0.035, -hw * 0.3), (b - 0.01, -hw + 0.02), (rr - 0.004, -hw + 0.01)]
    spin.add(lathe(barrel, seg, M[mat]))
    if not detail:
        d = lathe([(0.0001, hw - dish - 0.02), (rr * 0.3, hw - dish - 0.012), (b, hw - dish * 0.6)], 20, M[mat])
        spin.add(d)
    else:
        n, tw, fork, width, twist = {"five": (5, 0, 0, 0.062, 0), "twin5": (5, 0.16, 0, 0.034, 0), "ten": (10, 0, 0, 0.034, 0), "y": (5, 0, 0.24, 0.046, 0),
                                     "mesh": (12, 0, 0.14, 0.022, 0), "turbine": (14, 0, 0, 0.026, 0.35), "six": (6, 0, 0, 0.075, 0), "seven": (7, 0, 0.1, 0.04, 0), "steel": (8, 0, 0, 0.085, 0)}[style]
        r0, r1 = 0.052, b - 0.012
        spokes = []
        for i in range(n):
            a = 2 * np.pi * i / n
            if tw:
                spokes += [(a - tw * 0.4, a - tw, 1), (a + tw * 0.4, a + tw, 1)]
            elif fork:
                spokes += [(a, a - fork, 1), (a, a + fork, 1)]
            else:
                spokes += [(a, a + twist, 1)]
        for a0, a1, _ in spokes:
            t = np.linspace(0, 1, 8)
            r = r0 + (r1 - r0) * t
            ang = a0 + (a1 - a0) * sstep(0.1, 1, t)
            yy = hw - dish - 0.006 + dish * 0.95 * t**2.2
            wd = width * (1.08 - 0.34 * np.sin(np.pi * t) + 0.1 * t)
            C = np.c_[r * np.cos(ang), yy, r * np.sin(ang)]
            T = np.c_[-np.sin(ang), np.zeros(8), np.cos(ang)]
            th = 0.030 - 0.008 * t
            prof = [(-0.5, -1, 0), (-0.5, -0.15, 0), (-0.34, 0, 0), (0.34, 0, 0), (0.5, -0.15, 0), (0.5, -1, 0)]
            P = np.stack([C + T * (u * wd)[:, None] + np.array([0, 1, 0]) * (v * th)[:, None] for u, v, _ in prof], 1)
            k = len(prof)
            for q in range(k - 1):
                A = P[:, q], P[:, q + 1]
                V = np.vstack([A[0], A[1]])
                j = np.arange(7)
                f = np.vstack([np.c_[j, j + 8, j + 9], np.c_[j, j + 9, j + 1]])
                sm = Mesh(V, f, None, M[mat])
                want = {0: -1, 4: 1}.get(q)
                fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
                ref = (fn[:, 1].sum() if want is None else (fn * T[np.minimum(f[:, 0] % 8, 7)]).sum() * want)
                if ref < 0:
                    sm = Mesh(V, f[:, ::-1], None, M[mat])
                spin.add(sm)
        hub = [(0.0001, hw - dish + 0.008), (0.022, hw - dish + 0.007), (0.026, hw - dish + 0.002), (0.05, hw - dish - 0.002), (0.062, hw - dish - 0.012), (0.064, hw - dish - 0.05)]
        spin.add(lathe(hub, 28, M[mat]))
        for i in range(5):
            a = 2 * np.pi * (i + 0.5) / 5
            spin.add(lathe([(0.0001, 0.006), (0.006, 0.005), (0.0075, -0.004)], 8, M["chrome"]).moved((0.04 * np.cos(a), hw - dish - 0.001, 0.04 * np.sin(a))))
    disc = Mesh()
    dr = rr * 0.80
    y = hw - dish - 0.075
    if detail:
        spin.add(lathe([(0.07, y + 0.012), (dr, y + 0.012), (dr + 0.001, y), (dr, y - 0.012), (0.07, y - 0.012)], 40, M["disc"]))
        spin.add(lathe([(0.0001, y + 0.03), (0.075, y + 0.028), (0.08, y + 0.01)], 28, M["gap"]))
        if caliper:
            a = np.linspace(-0.62, 0.62, 11)
            ring = np.vstack([np.c_[np.cos(a) * (dr + 0.016), np.sin(a) * (dr + 0.016)], np.c_[np.cos(a) * dr * 0.66, np.sin(a) * dr * 0.66][::-1]])
            disc.add(prism(ring, y - 0.035, y + 0.036, M["caliper"], "xz"))
    else:
        spin.add(lathe([(0.0001, y), (b - 0.02, y)], 16, M["gap"]))
    return spin, disc
