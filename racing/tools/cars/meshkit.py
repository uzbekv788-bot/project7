"""Small mesh toolkit for the car generator: implicit surfaces, curve cuts, insets, lathes, sweeps.

Axes: x forward, y left, z up, metres. A body is built as its left half (y >= 0) and mirrored.
"""

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from skimage.measure import marching_cubes


class Curve:
    """1D profile through points, blurred so that reflections have no kinks."""

    def __init__(self, pts, soft=0.07, step=0.005):
        p = np.array(sorted(pts), float)
        pad = soft * 5 + 0.3
        self.x0, self.dx = p[0, 0] - pad, step
        xs = np.arange(self.x0, p[-1, 0] + pad, step)
        v = PchipInterpolator(p[:, 0], p[:, 1], extrapolate=False)(np.clip(xs, p[0, 0], p[-1, 0]))
        # Continue the end slopes so the blur does not flatten the nose and tail.
        for side, a, b in ((xs < p[0, 0], p[0], p[1]), (xs > p[-1, 0], p[-1], p[-2])):
            v[side] = a[1] + (xs[side] - a[0]) * (b[1] - a[1]) / (b[0] - a[0])
        self.v = gaussian_filter1d(v, soft / step, mode="nearest") if soft else v

    def __call__(self, x):
        t = np.clip((np.asarray(x, float) - self.x0) / self.dx, 0, len(self.v) - 1.001)
        i = t.astype(int)
        f = t - i
        # Catmull-Rom between samples keeps numeric normals smooth.
        g = lambda k: self.v[np.clip(i + k, 0, len(self.v) - 1)]
        a, b, c, d = g(-1), g(0), g(1), g(2)
        return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k / 4


def smin(a, b, k):
    return -smax(-a, -b, k)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def poly(pts, r=0.0):
    """Signed distance to a polygon (negative inside) with corners rounded by r."""
    P = np.array(pts, float)

    def raw(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        d = np.full(u.shape, 1e9)
        inside = np.zeros(u.shape, bool)
        for a, b in zip(P, np.roll(P, -1, 0)):
            e = b - a
            wx, wy = u - a[0], v - a[1]
            t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1)
            d = np.minimum(d, np.hypot(wx - e[0] * t, wy - e[1] * t))
            cross = (a[1] > v) != (b[1] > v)
            with np.errstate(divide="ignore", invalid="ignore"):
                inside ^= cross & (u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0])
        return np.where(inside, -d, d)

    if not r:
        return raw
    # Shrink, then grow back: a cheap rounding that is exact on convex corners.
    Q = offset_polygon(P, -r)
    inner = poly(Q)
    return lambda u, v: inner(u, v) - r


def offset_polygon(P, d):
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    s = 1 if area > 0 else -1
    out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]
        n1 = np.array([(b - a)[1], -(b - a)[0]]) * s / np.linalg.norm(b - a)
        n2 = np.array([(c - b)[1], -(c - b)[0]]) * s / np.linalg.norm(c - b)
        m = n1 + n2
        m /= max(m @ m / 2, 0.35)
        out.append(b + m * d)
    return np.array(out)


def polyline(pts):
    """Distance to an open polyline."""
    P = np.array(pts, float)

    def f(u, v):
        d = np.full(np.shape(u), 1e9)
        for a, b in zip(P[:-1], P[1:]):
            e = b - a
            wx, wy = u - a[0], v - a[1]
            t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1)
            d = np.minimum(d, np.hypot(wx - e[0] * t, wy - e[1] * t))
        return d

    return f


class Mesh:
    def __init__(self, v=None, f=None, n=None, m=None):
        self.v = np.zeros((0, 3)) if v is None else np.asarray(v, float)
        self.f = np.zeros((0, 3), int) if f is None else np.asarray(f, int)
        self.n = n if n is not None else (vertex_normals(self.v, self.f) if len(self.v) else np.zeros((0, 3)))
        self.m = np.zeros(len(self.f), int) if m is None else (np.full(len(self.f), m) if np.isscalar(m) else np.asarray(m, int))

    def add(self, o):
        k = len(self.v)
        self.v = np.vstack([self.v, o.v])
        self.n = np.vstack([self.n, o.n])
        self.f = np.vstack([self.f, o.f + k])
        self.m = np.concatenate([self.m, o.m])
        return self

    def mirrored(self):
        s = np.array([1, -1, 1])
        return Mesh(self.v * s, self.f[:, ::-1], self.n * s, self.m.copy())

    def moved(self, t=(0, 0, 0), r=None, s=1.0):
        v, n = self.v * s, self.n
        if r is not None:
            v, n = v @ np.asarray(r).T, n @ np.asarray(r).T
        return Mesh(v + np.asarray(t, float), self.f.copy(), n.copy(), self.m.copy())


def rot(axis, a):
    c, s = np.cos(a), np.sin(a)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])


def face_normals(v, f):
    return np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])


def vertex_normals(v, f):
    n = np.zeros_like(v)
    fn = face_normals(v, f)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def grad(F, v, h=0.002):
    g = np.empty_like(v)
    for k in range(3):
        d = np.zeros(3)
        d[k] = h
        g[:, k] = (F(*(v + d).T) - F(*(v - d).T)) / (2 * h)
    return g


def project(F, v, it=4):
    for _ in range(it):
        g = grad(F, v)
        v = v - (F(*v.T) / np.maximum((g * g).sum(1), 0.05))[:, None] * g
    return v


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)


def isosurface(F, lo, hi, h):
    """Mesh of F = 0 with vertices and normals taken from the exact field."""
    ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]
    G = np.meshgrid(*ax, indexing="ij")
    val = F(*[g.ravel() for g in G]).reshape(G[0].shape)
    v, f, _, _ = marching_cubes(val, 0.0, spacing=(h, h, h))
    v += np.array([a[0] for a in ax])
    v = project(F, v)
    m = Mesh(v, f)
    if np.einsum("ij,ij->i", face_normals(v, f), grad(F, v[f].mean(1))).sum() < 0:
        m.f = m.f[:, ::-1]
    m.n = unit(grad(F, m.v))
    return m


def edges_of(f):
    e = np.sort(f[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1)
    k = int(f.max()) + 1
    u, inv = np.unique(e[:, 0] * k + e[:, 1], return_inverse=True)
    return np.c_[u // k, u % k], inv.reshape(-1, 3)


def split_edges(mesh, E, FE, mask, t, F=None):
    """Insert a vertex on every masked edge and retriangulate the faces around it."""
    idx = np.full(len(E), -1)
    idx[mask] = len(mesh.v) + np.arange(mask.sum())
    a, b = mesh.v[E[mask, 0]], mesh.v[E[mask, 1]]
    nv = a + (b - a) * t[mask][:, None]
    nn = unit(mesh.n[E[mask, 0]] * (1 - t[mask][:, None]) + mesh.n[E[mask, 1]] * t[mask][:, None])
    if F is not None:
        nv = project(F, nv, 3)
        nn = unit(grad(F, nv))
    f, m, s = mesh.f, mesh.m, idx[FE]
    k = (s >= 0).sum(1)
    F2, M2 = [f[k == 0]], [m[k == 0]]
    for r in range(3):  # one split edge, at slot r
        q = (k == 1) & (s[:, r] >= 0)
        A, B, C, P = f[q, r], f[q, (r + 1) % 3], f[q, (r + 2) % 3], s[q, r]
        F2 += [np.c_[A, P, C], np.c_[P, B, C]]
        M2 += [m[q]] * 2
        q = (k == 2) & (s[:, r] < 0)  # two split edges, slot r is whole
        A, B, C = f[q, r], f[q, (r + 1) % 3], f[q, (r + 2) % 3]
        P, Q = s[q, (r + 1) % 3], s[q, (r + 2) % 3]
        F2 += [np.c_[P, C, Q], np.c_[A, B, P], np.c_[A, P, Q]]
        M2 += [m[q]] * 3
    q = k == 3
    A, B, C = f[q].T
    P, Q, R = s[q].T
    F2 += [np.c_[A, P, R], np.c_[P, B, Q], np.c_[R, Q, C], np.c_[P, Q, R]]
    M2 += [m[q]] * 4
    return Mesh(np.vstack([mesh.v, nv]), np.vstack(F2), np.vstack([mesh.n, nn]), np.concatenate(M2))


def refine(mesh, near, size, F=None, it=4):
    """Split edges longer than `size` where near(x, y, z) is true."""
    for _ in range(it):
        E, FE = edges_of(mesh.f)
        mid = (mesh.v[E[:, 0]] + mesh.v[E[:, 1]]) / 2
        mask = (np.linalg.norm(mesh.v[E[:, 0]] - mesh.v[E[:, 1]], axis=1) > size) & near(*mid.T)
        if not mask.any():
            break
        mesh = split_edges(mesh, E, FE, mask, np.full(len(E), 0.5), F)
    return mesh


def side_of(pts):
    """Signed distance to an open polyline: negative on its right-hand side."""
    P = np.array(pts, float)

    def f(u, v):
        d, sg = np.full(np.shape(u), 1e9), np.ones(np.shape(u))
        for a, b in zip(P[:-1], P[1:]):
            e = b - a
            wx, wy = u - a[0], v - a[1]
            t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1)
            q = np.hypot(wx - e[0] * t, wy - e[1] * t)
            near = q < d
            d = np.where(near, q, d)
            sg = np.where(near, np.where(e[0] * wy - e[1] * wx < 0, -1, 1), sg)
        return d * sg

    return f


def cut(mesh, phi, F=None, only=None):
    """Split faces along phi = 0. Returns the mesh and a mask of the faces with phi < 0."""
    val = phi(*mesh.v.T)
    val = np.where(np.abs(val) < 1e-5, 1e-5, val)
    E, FE = edges_of(mesh.f)
    a, b = val[E[:, 0]], val[E[:, 1]]
    mask = (a < 0) != (b < 0)
    if only is not None:
        mask &= only(*mesh.v[E[:, 0]].T) & only(*mesh.v[E[:, 1]].T)
    t = np.zeros(len(E))
    t[mask] = a[mask] / (a[mask] - b[mask])
    p0, p1 = mesh.v[E[mask, 0]], mesh.v[E[mask, 1]]
    lo, hi = np.zeros(mask.sum()), np.ones(mask.sum())
    sa = a[mask] < 0
    for _ in range(12):  # bisection on the edge
        mid = (lo + hi) / 2
        s = phi(*(p0 + (p1 - p0) * mid[:, None]).T) < 0
        lo, hi = np.where(s == sa, mid, lo), np.where(s == sa, hi, mid)
    t[mask] = np.clip((lo + hi) / 2, 0.02, 0.98)
    n0 = len(mesh.v)
    out = split_edges(mesh, E, FE, mask, t, F)
    sign = np.zeros(len(out.v))
    sign[:n0] = np.sign(val)
    return out, sign[out.f].sum(1) < 0


def inset(mesh, region, move, wall, floor=None, keep_normals=True):
    """Push the faces of a region by move(v, n) and close the step with walls."""
    f = mesh.f
    e = f[:, [[0, 1], [1, 2], [2, 0]]]
    key = lambda q: q[..., 0].astype(np.int64) * (len(mesh.v) + 1) + q[..., 1]
    inner, outer = e[region].reshape(-1, 2), e[~region].reshape(-1, 2)
    bd = inner[np.isin(key(inner), key(outer[:, ::-1]))]
    used = np.unique(f[region])
    remap = np.full(len(mesh.v), -1)
    remap[used] = len(mesh.v) + np.arange(len(used))
    nv = move(mesh.v[used], mesh.n[used])
    out = Mesh(np.vstack([mesh.v, nv]), f.copy(), np.vstack([mesh.n, mesh.n[used]]), mesh.m.copy())
    out.f[region] = remap[f[region]]
    if floor is not None:
        out.m[region] = floor
    if not keep_normals:
        out.n[len(mesh.v):] = vertex_normals(nv, remap[f[region]] - len(mesh.v))
    if len(bd):
        A, B = mesh.v[bd[:, 0]], mesh.v[bd[:, 1]]
        C, D = out.v[remap[bd[:, 1]]], out.v[remap[bd[:, 0]]]
        k = len(bd)
        i = np.arange(k)
        wf = np.vstack([np.c_[i, i + k, i + 2 * k], np.c_[i, i + 2 * k, i + 3 * k]])
        W = Mesh(np.vstack([A, B, C, D]), wf, None, wall)
        out.add(smooth_by_position(W))
    return out


def smooth_by_position(mesh, angle=0.5):
    """Share normals between coincident vertices whose faces bend less than `angle` (cosine)."""
    key = np.round(mesh.v / 2e-5).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    s = np.zeros((inv.max() + 1, 3))
    np.add.at(s, inv, mesh.n)
    s = unit(s)[inv]
    ok = (s * mesh.n).sum(1) > angle
    mesh.n = np.where(ok[:, None], s, mesh.n)
    return mesh


def simplify(mesh, angle=5.0, longest=0.09, label=None, rounds=30, straight=0.9985, seed=1):
    """Collapse edges where the surface is nearly flat. Region borders keep their shape.

    Vertices only slide onto neighbours, so exact normals survive and regions stay crisp.
    """
    rng = np.random.default_rng(seed)
    cosa = np.cos(np.radians(angle))
    v, n, f = mesh.v, mesh.n, mesh.f.copy()
    lab = mesh.m.copy() if label is None else np.asarray(label).copy()
    mat = mesh.m.copy()
    N = len(v)
    for _ in range(rounds):
        he = f[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)
        fl = np.repeat(lab, 3)
        key = np.minimum(he[:, 0], he[:, 1]) * N + np.maximum(he[:, 0], he[:, 1])
        u, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
        lo, hi = np.full(len(u), 1 << 60), np.full(len(u), -1)
        np.minimum.at(lo, inv, fl)
        np.maximum.at(hi, inv, fl)
        border = (cnt == 1) | (lo != hi)
        a, b = u // N, u % N
        deg = np.bincount(a[border], minlength=N) + np.bincount(b[border], minlength=N)
        # Straightness of the border at vertices that lie on exactly one border line.
        s = np.zeros((N, 3))
        d = unit(v[b] - v[a])
        np.add.at(s, a[border], d[border])
        np.add.at(s, b[border], -d[border])
        bend = 1 - (s * s).sum(1) / 2  # cosine between the two directions, negated below
        free = np.where(deg == 0, 1, np.where((deg == 2) & (bend > straight), 2, 0))
        A, B, bo = np.r_[a, b], np.r_[b, a], np.r_[border, border]
        L = np.linalg.norm(v[A] - v[B], axis=1)
        ok = ((free[A] == 1) | ((free[A] == 2) & bo)) & ((n[A] * n[B]).sum(1) > cosa) & (L < longest)
        if not ok.any():
            break
        A, B, L = A[ok], B[ok], L[ok] * rng.uniform(0.7, 1.3, ok.sum())
        o = np.lexsort((L, A))
        first = np.r_[True, A[o][1:] != A[o][:-1]]
        A, B, L = A[o][first], B[o][first], L[o][first]
        pr = np.full(N, np.inf)
        pr[A] = L + rng.uniform(0, 1e-9, len(A))
        to = np.arange(N)
        to[A] = B
        fm = pr[f].min(1)
        best = np.full(N, np.inf)
        for k in range(3):
            np.minimum.at(best, f[:, k], fm)
        go = np.isfinite(pr) & (pr <= best)
        # Reject moves that fold faces or stretch them too far.
        for _ in range(3):
            t = np.where(go, to, np.arange(N))
            g = t[f]
            touched = go[f].any(1)
            dead = (g[:, 0] == g[:, 1]) | (g[:, 1] == g[:, 2]) | (g[:, 0] == g[:, 2])
            q = touched & ~dead
            p = v[g[q]]
            fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
            ar = np.linalg.norm(fn, axis=1)
            e = np.stack([np.linalg.norm(p[:, i] - p[:, (i + 1) % 3], axis=1) for i in range(3)], 1).max(1)
            bad = ((fn[:, None] * n[g[q]]).sum(2).min(1) < 0.6 * ar) | (ar < 0.04 * e * e) & (e > 0.02) | (ar < 1e-8) | (e > longest * 1.5)
            if not bad.any():
                break
            w = f[q][bad].ravel()
            go[w] = False
        t = np.where(go, to, np.arange(N))
        g = t[f]
        keep = (g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])
        if keep.all():
            break
        f, lab, mat = g[keep], lab[keep], mat[keep]
    used, inv = np.unique(f, return_inverse=True)
    return Mesh(v[used], inv.reshape(-1, 3), n[used], mat), lab


def drop(mesh, mask):
    f, m = mesh.f[~mask], mesh.m[~mask]
    used, inv = np.unique(f, return_inverse=True)
    return Mesh(mesh.v[used], inv.reshape(-1, 3), mesh.n[used], m)


def lathe(profile, seg=48, mat=0, sharp=0.6, axis="y"):
    """Revolve (radius, offset) points around an axis. Corners sharper than `sharp` stay hard."""
    P = np.array(profile, float)
    d = np.diff(P, axis=0)
    nrm = np.c_[d[:, 1], -d[:, 0]]
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    a = np.linspace(0, 2 * np.pi, seg + 1)
    ca, sa = np.cos(a), np.sin(a)
    V, N, Fc = [], [], []
    k = 0
    for i in range(len(d)):
        n0 = n1 = nrm[i]
        if i and nrm[i - 1] @ nrm[i] > sharp:
            n0 = nrm[i - 1] + nrm[i]
        if i < len(d) - 1 and nrm[i + 1] @ nrm[i] > sharp:
            n1 = nrm[i + 1] + nrm[i]
        for p, n in ((P[i], n0), (P[i + 1], n1)):
            n = n / np.linalg.norm(n)
            V.append(np.c_[p[0] * ca, np.full(seg + 1, p[1]), p[0] * sa])
            N.append(np.c_[n[0] * ca, np.full(seg + 1, n[1]), n[0] * sa])
        j = np.arange(seg) + k
        q = j + seg + 1
        Fc += [np.c_[j, q, j + 1], np.c_[j + 1, q, q + 1]]
        k += 2 * (seg + 1)
    m = Mesh(np.vstack(V), np.vstack(Fc), np.vstack(N), mat)
    fn = face_normals(m.v, m.f)
    good = np.linalg.norm(fn, axis=1) > 1e-10
    m.f, m.m = m.f[good], m.m[good]
    flip = (face_normals(m.v, m.f) * m.n[m.f].mean(1)).sum(1) < 0
    m.f[flip] = m.f[flip][:, ::-1]
    if axis == "x":
        m = m.moved(r=rot("z", -np.pi / 2))
    return m


def prism(pts, y0, y1, mat=0, plane="xz"):
    """Extrude a closed 2D outline. plane xz extrudes along y, yz along x, xy along z."""
    import mapbox_earcut as earcut

    P = np.array(pts, float)
    k = len(P)
    tri = earcut.triangulate_float64(P, np.array([k])).reshape(-1, 3).astype(int)
    put = {"xz": lambda p, h: np.c_[p[:, 0], np.full(len(p), h), p[:, 1]], "yz": lambda p, h: np.c_[np.full(len(p), h), p], "xy": lambda p, h: np.c_[p, np.full(len(p), h)]}[plane]
    out = Mesh()
    for h, o in ((y0, -1), (y1, 1)):
        m = Mesh(put(P, h), tri, None, mat)
        want = {"xz": [0, o, 0], "yz": [o, 0, 0], "xy": [0, 0, o]}[plane]
        if (face_normals(m.v, m.f) @ np.array(want)).sum() < 0:
            m = Mesh(m.v, m.f[:, ::-1], None, mat)
        out.add(m)
    a, b = put(P, y0), put(P, y1)
    i = np.arange(k)
    V = np.vstack([a, np.roll(a, -1, 0), np.roll(b, -1, 0), b])
    w = Mesh(V, np.vstack([np.c_[i, i + k, i + 2 * k], np.c_[i, i + 2 * k, i + 3 * k]]), None, mat)
    c = w.v.mean(0)
    if ((w.v[w.f].mean(1) - c) * face_normals(w.v, w.f)).sum() < 0:
        w = Mesh(w.v, w.f[:, ::-1], None, mat)
    return out.add(smooth_by_position(w, 0.8))


def tube(path, r, seg=10, mat=0, closed=False, flat=1.0, up=(0, 0, 1)):
    """Sweep an ellipse along a 3D path."""
    P = np.array(path, float)
    T = unit(np.gradient(P, axis=0))
    if closed:
        T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0))
    S = unit(np.cross(T, np.asarray(up, float)) + 1e-9)
    U = np.cross(S, T)
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    r = np.broadcast_to(r, len(P))
    off = S[:, None] * np.cos(a)[None, :, None] + U[:, None] * np.sin(a)[None, :, None] * flat
    V = (P[:, None] + off * r[:, None, None]).reshape(-1, 3)
    F2 = []
    L = len(P)
    for i in range(L if closed else L - 1):
        j = np.arange(seg)
        k = (j + 1) % seg
        p, q = i * seg, (i + 1) % L * seg
        F2 += [np.c_[p + j, p + k, q + k], np.c_[p + j, q + k, q + j]]
    if not closed:
        j = np.arange(1, seg - 1)
        F2 += [np.c_[np.zeros_like(j), j + 1, j], np.c_[np.zeros_like(j), j, j + 1] + (L - 1) * seg]
    m = Mesh(V, np.vstack(F2), None, mat)
    c = (face_normals(m.v, m.f) * (m.v[m.f].mean(1) - P[np.clip(m.f[:, 0] // seg, 0, L - 1)])).sum()
    return Mesh(m.v, m.f[:, ::-1], None, mat) if c < 0 else m


def box(c, s, mat=0, bevel=0.0):
    c, s = np.array(c, float), np.array(s, float) / 2
    V, F2 = [], []
    for ax in range(3):
        for o in (-1, 1):
            u, w = (ax + 1) % 3, (ax + 2) % 3
            q = np.zeros((4, 3))
            q[:, ax] = o * s[ax]
            q[:, u] = np.array([-1, 1, 1, -1]) * (s[u] - bevel)
            q[:, w] = np.array([-1, -1, 1, 1]) * (s[w] - bevel)
            k = len(V) * 4
            V.append(q)
            F2.append([[k, k + 1, k + 2], [k, k + 2, k + 3]] if o > 0 else [[k, k + 2, k + 1], [k, k + 3, k + 2]])
    m = Mesh(np.vstack(V) + c, np.vstack(F2), None, mat)
    return m


def blob(F, lo, hi, h, mat=0):
    m = isosurface(F, lo, hi, h)
    m.m[:] = mat
    return m


def ellipsoid(c, r):
    c, r = np.array(c, float), np.array(r, float)

    def f(x, y, z):
        q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
        return (q - 1) * r.min()

    return f
