"""Compose and render the soundtrack. Every melody, pattern and sound here is written for the game.

python music.py [names]  ->  assets/music/<name>.mp3 (needs numpy, scipy and ffmpeg)
"""

import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "music")
rng = np.random.default_rng(3)
N = 2048
PH = np.arange(N) / N


def table(kind, cut):
    """One cycle of a wave with harmonics rolled off above `cut`."""
    k = np.arange(1, 220)
    if kind == "saw":
        a = 1 / k
    elif kind == "square":
        a = np.where(k % 2, 1 / k, 0)
    elif kind == "organ":
        a = np.where(np.isin(k, [1, 2, 3, 4, 6, 8]), 1 / k**0.8, 0)
    else:
        a = np.where(k == 1, 1.0, 0.0)
    a = a / np.sqrt(1 + (k / cut) ** 6)
    y = (a[:, None] * np.sin(2 * np.pi * k[:, None] * PH)).sum(0)
    return (y / np.abs(y).max()).astype(np.float32)


CUTS = 2 ** np.arange(0, 7.6, 0.5)
TABS = {k: np.stack([table(k, c) for c in CUTS]) for k in ("saw", "square", "organ", "sine")}


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def osc(kind, f, n, cut, detune=0.0, phase=0.0):
    """Wavetable voice. cut: harmonic number of the filter corner, a scalar or a curve."""
    ph = (phase + np.cumsum(np.broadcast_to(f * 2 ** (detune / 1200), n)) / SR) % 1 * N
    i = ph.astype(int) % N
    c = np.clip(np.log2(np.clip(np.minimum(cut, 17000 / np.max(f)), 1, 180)) * 2, 0, len(CUTS) - 1.001)
    c = np.broadcast_to(c, n)
    a = c.astype(int)
    w = c - a
    T = TABS[kind]
    return T[a, i] * (1 - w) + T[np.minimum(a + 1, len(CUTS) - 1), i] * w


def adsr(n, a, d, s, r):
    t = np.arange(n) / SR
    e = np.minimum(t / max(a, 1e-4), 1) * (s + (1 - s) * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4)))
    k = min(int(r * SR), n)
    e[n - k:] *= np.linspace(1, 0, k) ** 1.5
    return e


class Song:
    def __init__(s, bpm, bars, swing=0.0):
        s.bpm, s.bars = bpm, bars
        s.beat = 60 / bpm * SR
        s.n = int(round(bars * 4 * s.beat))
        s.bus = {k: np.zeros((2, s.n + SR * 3), np.float32) for k in ("drums", "bass", "music", "lead", "fx")}
        s.kicks = []
        s.swing = swing

    def at(s, bar, step):
        """Sample position of a sixteenth."""
        q = step + (s.swing if int(step) % 2 else 0)
        return int((bar * 16 + q) * s.beat / 4)

    def put(s, bus, pos, x, gain=1.0, pan=0.0):
        if pos >= s.n or pos < 0:
            return
        b = s.bus[bus]
        m = min(len(x) if x.ndim == 1 else x.shape[1], b.shape[1] - pos)
        if x.ndim == 1:
            b[0, pos:pos + m] += x[:m] * gain * np.cos((pan + 1) * np.pi / 4) * 1.2
            b[1, pos:pos + m] += x[:m] * gain * np.sin((pan + 1) * np.pi / 4) * 1.2
        else:
            b[:, pos:pos + m] += x[:, :m] * gain

    # ---- instruments ----
    def kick(s, pos, gain=1.0, hard=0.5):
        t = np.arange(int(0.42 * SR)) / SR
        f = 47 + 150 * np.exp(-t * 32) + 60 * np.exp(-t * 9)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
        x = np.tanh(x * (1.5 + hard)) + np.exp(-t * 420) * 0.5 * hard
        s.put("drums", pos, x, gain * 0.92)
        s.kicks.append((pos, gain))

    def snare(s, pos, gain=1.0, tone=190, tight=16):
        t = np.arange(int(0.34 * SR)) / SR
        nz = rng.normal(size=len(t))
        nz = sosfilt(butter(2, [900, 9500], "band", fs=SR, output="sos"), nz)
        x = nz * np.exp(-t * tight) * 0.55 + np.sin(2 * np.pi * np.cumsum(tone + 90 * np.exp(-t * 60)) / SR) * np.exp(-t * 24) * 0.75
        s.put("drums", pos, np.tanh(x * 1.5), gain * 0.62)

    def clap(s, pos, gain=1.0):
        t = np.arange(int(0.3 * SR)) / SR
        nz = sosfilt(butter(2, [1100, 7500], "band", fs=SR, output="sos"), rng.normal(size=(2, len(t))))
        e = sum(np.where(t > d, np.exp(-(t - d) * 90), 0) for d in (0, 0.011, 0.021)) * 0.6 + np.where(t > 0.028, np.exp(-(t - 0.028) * 17), 0)
        s.put("drums", pos, nz * e, gain * 0.36)

    def hat(s, pos, gain=1.0, open_=False, pan=0.15):
        t = np.arange(int((0.30 if open_ else 0.07) * SR)) / SR
        x = sosfilt(butter(3, 7200, "high", fs=SR, output="sos"), rng.normal(size=len(t)) + 0.6 * np.sign(np.sin(2 * np.pi * 8230 * t)) * np.sign(np.sin(2 * np.pi * 5117 * t)))
        s.put("drums", pos, x * np.exp(-t * (13 if open_ else 70)), gain * 0.17, pan)

    def tom(s, pos, note, gain=1.0, pan=0.0):
        t = np.arange(int(0.5 * SR)) / SR
        f = hz(note) * (1 + 0.7 * np.exp(-t * 22))
        s.put("drums", pos, np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.6) * np.exp(-t * 8), gain * 0.5, pan)

    def crash(s, pos, gain=1.0):
        t = np.arange(int(2.6 * SR)) / SR
        x = sosfilt(butter(2, 4200, "high", fs=SR, output="sos"), rng.normal(size=(2, len(t))))
        s.put("fx", pos, x * np.exp(-t * 2.1), gain * 0.17)

    def riser(s, bar, bars, gain=1.0):
        n = int(bars * 4 * s.beat)
        u = np.linspace(0, 1, n)
        x = rng.normal(size=(2, n))
        lo = sosfilt(butter(2, [500, 2500], "band", fs=SR, output="sos"), x)
        hi = sosfilt(butter(2, [3000, 12000], "band", fs=SR, output="sos"), x)
        tone = np.sin(2 * np.pi * np.cumsum(180 * 2 ** (u * 2.5)) / SR) * 0.25
        s.put("fx", s.at(bar, 0), (lo * (1 - u) + hi * u * 1.3 + tone) * u**2.2, gain * 0.28)

    def drop_fx(s, pos, gain=1.0):
        t = np.arange(int(2.4 * SR)) / SR
        s.put("fx", pos, np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-t * 2.5)) / SR) * np.exp(-t * 1.6), gain * 0.55)

    def sub(s, pos, n, note, gain=1.0):
        s.put("bass", pos, osc("sine", hz(note), n, 2) * adsr(n, 0.006, 9, 1, 0.03), gain * 0.5)

    def reese(s, pos, n, note, gain=1.0, cut=10, wob=0.0, grit=1.6):
        t = np.arange(n) / SR
        c = cut * (1 + wob * np.sin(2 * np.pi * t * s.bpm / 60 * 0.75 + note))
        x = sum(osc("saw", hz(note), n, c, d, p) for d, p in ((-16, 0.1), (13, 0.5), (4, 0.8), (-5, 0.3)))
        y = np.tanh(x * 0.34 * grit) * adsr(n, 0.008, 9, 1, 0.04)
        sw = np.roll(y, 380) * 0.5
        s.put("bass", pos, np.stack([y + sw, y - sw]), gain * 0.27)

    def pluckbass(s, pos, n, note, gain=1.0, cut=18, dec=0.13):
        t = np.arange(n) / SR
        x = osc("saw", hz(note), n, 2 + cut * np.exp(-t / dec), 5) + osc("square", hz(note), n, 2 + cut * 0.7 * np.exp(-t / dec), -6) * 0.6
        s.put("bass", pos, np.tanh(x * 0.9) * adsr(n, 0.004, 0.35, 0.55, 0.02), gain * 0.36)

    def pad(s, pos, n, notes, gain=1.0, cut=5.0, open_=1.0, kind="saw"):
        t = np.linspace(0, 1, n)
        out = np.zeros((2, n), np.float32)
        for i, m in enumerate(notes):
            for ch in (0, 1):
                for d in (-11, 8):
                    out[ch] += osc(kind, hz(m) * (1 + 0.0016 * np.sin(2 * np.pi * (np.arange(n) / SR) * (0.31 + 0.07 * i) + ch * 2)), n, cut * (1 + (open_ - 1) * t), d + ch * 5, rng.random())
        s.put("music", pos, out * adsr(n, 0.35, 9, 1, 0.5), gain * 0.055)

    def stab(s, pos, n, notes, gain=1.0, cut=14):
        t = np.arange(n) / SR
        x = np.zeros((2, n), np.float32)
        for m in notes:
            for ch in (0, 1):
                x[ch] += osc("saw", hz(m), n, 2 + cut * np.exp(-t * 9), -9 + 18 * ch, rng.random()) + osc("saw", hz(m), n, 2 + cut * np.exp(-t * 9), 6 - 12 * ch, rng.random())
        s.put("music", pos, x * adsr(n, 0.003, 0.22, 0.25, 0.08), gain * 0.075)

    def arp(s, pos, n, note, gain=1.0, pan=0.0, cut=12, kind="square"):
        t = np.arange(n) / SR
        x = osc(kind, hz(note), n, 1.5 + cut * np.exp(-t * 13), rng.uniform(-4, 4))
        s.put("music", pos, x * adsr(n, 0.002, 0.14, 0.12, 0.04), gain * 0.15, pan)

    def keys(s, pos, n, note, gain=1.0, pan=0.0):
        t = np.arange(n) / SR
        f = hz(note)
        m = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.32 * np.sin(2 * np.pi * 2 * f * t + 0.9 * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t * 16)) * np.exp(-t * 4.5) + 0.12 * np.sin(2 * np.pi * 3.003 * f * t) * np.exp(-t * 8)
        s.put("music", pos, m * adsr(n, 0.003, 9, 1, 0.12), gain * 0.17, pan)

    def string(s, pos, n, note, gain=1.0, pan=0.0, damp=0.495, bright=0.6):
        """Plucked string: a burst of noise circling in a tuned delay."""
        p = int(SR / hz(note))
        b = rng.uniform(-1, 1, p)
        b = np.convolve(np.r_[b, b], np.ones(3) / 3, "same")[:p] * (1 - bright) + b * bright
        out = np.zeros(n + p)
        out[:p] = b
        for i in range(p, n + p, p - 1):
            m = min(p - 1, n + p - i)
            out[i:i + m] = damp * (out[i - p:i - p + m] + out[i - p + 1:i - p + 1 + m])
        s.put("lead", pos, out[:n] * adsr(n, 0.001, 9, 1, 0.05), gain * 0.26, pan)

    def lead(s, pos, n, note, gain=1.0, prev=None, cut=16, vib=0.004, kind="saw"):
        t = np.arange(n) / SR
        f = hz(note) * (1 + vib * np.sin(2 * np.pi * 5.3 * t) * np.clip(t * 4 - 0.6, 0, 1))
        if prev is not None:
            f = f * (hz(prev) / hz(note)) ** np.exp(-t * 38)
        x = np.stack([osc(kind, f, n, cut, -8, 0.2) + osc("square", f, n, cut * 0.6, 3) * 0.5, osc(kind, f, n, cut, 8, 0.7) + osc("square", f, n, cut * 0.6, -3) * 0.5])
        s.put("lead", pos, np.tanh(x * 0.8) * adsr(n, 0.012, 0.5, 0.7, 0.09), gain * 0.15)

    # ---- mix ----
    def master(s, name, side=0.72, echo=0.3, room=0.22, drive=1.25):
        duck = np.ones(s.n + SR * 3, np.float32)
        k = int(0.30 * SR)
        shape = 1 - side * np.exp(-np.linspace(0, 1, k) * 5.0) * np.minimum(1, np.linspace(0, 1, k) * 60)
        for p, g in s.kicks:
            e = min(k, len(duck) - p)
            duck[p:p + e] = np.minimum(duck[p:p + e], 1 - (1 - shape[:e]) * min(g, 1))
        b = s.bus
        d = int(s.beat * 0.75)
        wet = np.zeros_like(b["lead"])
        src = b["lead"] + b["music"] * 0.45
        for i in range(1, 6):
            q = np.zeros_like(src)
            q[:, d * i:] = src[:, :-d * i]
            wet += (q[::-1] if i % 2 else q) * 0.55**i
        wet = sosfilt(butter(1, [350, 5200], "band", fs=SR, output="sos"), wet)
        ir = rng.normal(size=(2, int(1.9 * SR))) * np.exp(-np.arange(int(1.9 * SR)) / SR * 3.4)
        ir = sosfilt(butter(1, [300, 6800], "band", fs=SR, output="sos"), ir)
        ir /= np.sqrt((ir**2).sum(1, keepdims=True))
        rv_in = b["lead"] * 0.8 + b["music"] + b["drums"] * 0.07 + b["fx"] * 0.5
        rev = np.stack([fftconvolve(rv_in[c], ir[c])[: rv_in.shape[1]] for c in (0, 1)])
        mix = b["drums"] * 1.05 + (b["bass"] * 0.55 + b["music"] * 1.75 + b["lead"] * 1.55 + wet * echo * 1.5 + rev * room * 1.5) * duck + b["fx"] * 1.2
        # A gentle tilt towards the top end
        mix = mix + 0.75 * sosfilt(butter(1, 2600, "high", fs=SR, output="sos"), mix)
        # The tail wraps onto the start, so the piece loops without a gap
        out = mix[:, : s.n].copy()
        tail = mix[:, s.n:]
        out[:, : tail.shape[1]] += tail
        out = sosfiltfilt(butter(2, 28, "high", fs=SR, output="sos"), out)
        out = out / np.sqrt((out**2).mean()) * 0.17
        out = np.tanh(out * drive) / np.tanh(drive)
        out *= 0.93 / np.abs(out).max()
        os.makedirs(OUT, exist_ok=True)
        # A little extra at the end lets the player choose a loop window clear of MP3 padding
        out = np.concatenate([out, out[:, : int(0.35 * SR)]], 1)
        pcm = (np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes()
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-b:a", "128k", f"{OUT}/{name}.mp3"], input=pcm, check=True)
        print(name, f"{s.n / SR:.0f}s", "rms", round(float(np.sqrt((out**2).mean())), 3), flush=True)


def riff(s, bars, notes, play, every=4):
    """notes: [(step, length in steps, pitch)] over `every` bars, played through `bars`."""
    for b in bars:
        if (b - bars[0]) % every:
            continue
        prev = None
        for st, ln, m in notes:
            if b + st // 16 >= bars[-1] + 1:
                break
            n = int(ln * s.beat / 4)
            play(s.at(b + int(st // 16), st % 16), n, m, prev)
            prev = m


def city():
    s = Song(118, 56)
    # F minor: i, VI, III, VII with a turn at the end
    ch = [[53, 56, 60, 63], [49, 56, 60, 65], [56, 60, 63, 67], [51, 58, 61, 65]]
    root = [29, 25, 32, 27]
    drop = lambda b: 12 <= b < 28 or 36 <= b < 52
    for b in range(56):
        c, r = ch[(b // 2) % 4], root[(b // 2) % 4]
        if b % 2 == 0:
            s.pad(s.at(b, 0), int(8 * s.beat), c, 1.0 if not drop(b) else 0.7, 4 if b < 12 else 6, 1.7)
        if b >= 4 and not 30 <= b < 34:
            for q in range(4):
                s.kick(s.at(b, q * 4), 1 if b >= 8 else 0.7)
        if b >= 8 and not 28 <= b < 36:
            s.clap(s.at(b, 4)); s.clap(s.at(b, 12))
        if b >= 6 and not 28 <= b < 34:
            for q in range(16):
                s.hat(s.at(b, q), [0.5, 0.35, 1.0, 0.4][q % 4], q % 4 == 2 and drop(b), 0.25 if q % 2 else -0.2)
        pat = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2]
        if b >= 2:
            for q in range(16):
                up = 12 if (q * 5 + b) % 7 > 3 else 24
                s.arp(s.at(b, q), int(s.beat / 4 * 1.7), c[pat[q]] + up, (0.5 + 0.5 * min(1, b / 12)) * (0.9 if q % 3 == 0 else 0.55), 0.6 * np.sin(q * 1.1), 7 + 9 * drop(b))
        if b >= 8 and not 28 <= b < 36:
            for q in (2, 3, 6, 7, 10, 11, 14, 15) if drop(b) else (0, 6, 12):
                s.pluckbass(s.at(b, q), int(s.beat / 4 * (0.95 if drop(b) else 2.5)), r + (12 if q in (7, 15) else 0) + 12, 1, 18 if drop(b) else 8)
            s.sub(s.at(b, 0), int(4 * s.beat), r + 12, 0.55)
    tune = [(0, 3, 72), (3, 3, 75), (6, 6, 80), (14, 2, 79), (16, 3, 77), (19, 3, 75), (22, 8, 72), (32, 3, 72), (35, 3, 75), (38, 5, 82), (43, 3, 80), (46, 2, 79), (48, 10, 75), (60, 2, 70), (62, 2, 72)]
    alt = [(0, 3, 84), (3, 3, 82), (6, 4, 80), (10, 6, 75), (16, 3, 77), (19, 3, 80), (22, 10, 77), (32, 3, 79), (35, 3, 80), (38, 3, 82), (41, 7, 87), (48, 6, 86), (54, 4, 82), (58, 6, 80)]
    riff(s, range(20, 28), tune, lambda p, n, m, q: s.lead(p, n, m, 1, q))
    riff(s, range(36, 44), tune, lambda p, n, m, q: s.lead(p, n, m, 1, q))
    riff(s, range(44, 52), alt, lambda p, n, m, q: s.lead(p, n, m, 1, q, 20))
    riff(s, range(28, 36), [(a, b, m - 12) for a, b, m in tune], lambda p, n, m, q: s.keys(p, n + 9000, m + 12, 0.9))
    for b in (12, 36):
        s.crash(s.at(b, 0)); s.drop_fx(s.at(b, 0)); s.riser(b - 4, 4)
    for q in range(16):
        s.snare(s.at(35, q), 0.25 + q / 20)
    s.master("city")


def port():
    s = Song(172, 80)
    # E minor, mostly staying home: weight comes from the bass
    root = [28, 28, 24, 26]
    ch = [[52, 59, 62, 67], [52, 59, 64, 66], [48, 55, 59, 64], [50, 57, 62, 66]]
    drop = lambda b: 16 <= b < 40 or 52 <= b < 76
    for b in range(80):
        c, r = ch[(b // 4) % 4], root[(b // 4) % 4]
        if b % 4 == 0:
            s.pad(s.at(b, 0), int(16 * s.beat), c, 1.1 if not drop(b) else 0.55, 3, 2.2)
        if 4 <= b < 76 and not 44 <= b < 52:
            k = [0, 10] if b % 2 == 0 else [0, 7, 10]
            for q in k:
                s.kick(s.at(b, q), 1 if drop(b) else 0.75, 0.9)
            for q in (4, 12):
                s.snare(s.at(b, q), 1.05, 205, 15)
            for q in (1, 6, 9, 15) if b % 2 else (7, 9, 14):
                s.snare(s.at(b, q), 0.16, 230, 34)
            for q in range(0, 16, 2 if not drop(b) else 1):
                s.hat(s.at(b, q), 0.9 if q % 4 == 2 else 0.38, q == 10 and drop(b), -0.3 if q % 2 else 0.2)
        if drop(b):
            seq = [(0, 5, 0), (6, 3, 0), (10, 2, 12), (12, 4, 3 if b % 4 == 3 else 7)] if (b // 2) % 2 == 0 else [(0, 3, 0), (3, 3, 10), (6, 4, 7), (11, 5, 0)]
            for st, ln, up in seq:
                s.reese(s.at(b, st), int(ln * s.beat / 4), r + 12 + up, 1, 9 + 7 * ((b // 4) % 2), 0.55, 2.2)
                s.sub(s.at(b, st), int(ln * s.beat / 4), r + 12 + (up if up < 12 else 0), 1.0)
            if b % 2:
                for st in (3, 6, 11):
                    s.stab(s.at(b, st), int(s.beat * 0.5), [x + 12 for x in c[1:]], 0.7)
        elif 8 <= b < 16:
            s.sub(s.at(b, 0), int(4 * s.beat), r + 12, 0.6)
        if b < 16 or 40 <= b < 52:
            for q in (0, 3, 6, 10, 13):
                s.keys(s.at(b, q), int(s.beat * 1.4), c[(q + b) % 4] + 12, 0.75, 0.5 * np.sin(q + b))
    call = [(0, 6, 71), (6, 2, 74), (8, 8, 76), (20, 4, 74), (24, 8, 71), (32, 6, 67), (38, 2, 69), (40, 12, 71), (54, 4, 66), (58, 6, 67)]
    riff(s, range(24, 40), call, lambda p, n, m, q: s.lead(p, n, m, 0.85, q, 11, 0.006))
    riff(s, range(60, 76), [(a, b, m + (12 if 32 <= a else 0)) for a, b, m in call], lambda p, n, m, q: s.lead(p, n, m, 0.85, q, 13, 0.006))
    for b in (16, 52):
        s.crash(s.at(b, 0), 1.2); s.drop_fx(s.at(b, 0), 1.3); s.riser(b - 4, 4, 1.1)
    s.master("port", side=0.5, room=0.25, drive=1.5)


def canyon():
    s = Song(126, 60, swing=0.08)
    # D minor with a flat second leaning in: dust, heat and a plucked string
    ch = [[50, 57, 62, 65], [50, 57, 62, 65], [51, 58, 63, 67], [48, 55, 60, 64]]
    root = [26, 26, 27, 24]
    drop = lambda b: 12 <= b < 32 or 40 <= b < 56
    for b in range(60):
        c, r = ch[(b // 2) % 4], root[(b // 2) % 4]
        if b % 2 == 0:
            s.pad(s.at(b, 0), int(8 * s.beat), c, 0.9, 3.2, 1.6, "organ")
        if 4 <= b < 58 and not 32 <= b < 38:
            for q in (0, 3, 8, 10) if b % 2 == 0 else (0, 6, 8, 11):
                s.kick(s.at(b, q), 1 if q in (0, 8) else 0.7, 0.6)
            s.snare(s.at(b, 4), 0.95, 175, 13); s.snare(s.at(b, 12), 0.95, 175, 13)
            for q in range(16):
                s.hat(s.at(b, q), [0.9, 0.3, 0.6, 0.45][q % 4] * 0.8, False, 0.35 if q % 2 else -0.3)
        if b >= 2:
            for q, m, p in ((2, 50, -0.5), (5, 45, 0.4), (7, 50, -0.4), (13, 43, 0.5), (15, 47, 0.2)):
                s.tom(s.at(b, q), m, 0.55 if drop(b) else 0.38, p)
        if b >= 8 and not 32 <= b < 38:
            for q in (0, 2, 3, 6, 8, 11, 14) if drop(b) else (0, 6, 8):
                s.pluckbass(s.at(b, q), int(s.beat / 4 * 1.6), r + 12 + (12 if q == 11 else 7 if q == 14 else 0), 1, 13, 0.10)
    A = [(0, 2, 62), (2, 2, 65), (4, 3, 69), (7, 1, 70), (8, 4, 69), (12, 2, 67), (14, 2, 65), (16, 6, 62), (24, 2, 60), (26, 2, 62), (28, 4, 57), (32, 2, 63), (34, 2, 67), (36, 3, 70), (39, 1, 72), (40, 4, 70), (44, 4, 67), (48, 3, 64), (51, 3, 67), (54, 2, 64), (56, 6, 60)]
    B = [(0, 4, 74), (4, 2, 72), (6, 2, 70), (8, 6, 69), (14, 2, 70), (16, 8, 65), (26, 2, 67), (28, 4, 69), (32, 4, 75), (36, 2, 74), (38, 2, 72), (40, 6, 70), (46, 2, 67), (48, 4, 72), (52, 4, 70), (56, 8, 67)]
    pl = lambda g, pan: lambda p, n, m, q: s.string(p, int(n * 1.8) + 9000, m, g, pan)
    riff(s, range(4, 12), A, pl(0.8, -0.2))
    riff(s, range(16, 32), A, pl(1, -0.2))
    riff(s, range(20, 32), [(a, b, m + 12) for a, b, m in A if a % 3 == 0], pl(0.5, 0.5))
    riff(s, range(32, 40), B, pl(0.9, 0.0))
    riff(s, range(40, 56), B, lambda p, n, m, q: (s.string(p, n + 12000, m, 0.9, -0.3), s.lead(p, n, m, 0.55, q, 8)))
    for b in (12, 40):
        s.crash(s.at(b, 0)); s.drop_fx(s.at(b, 0)); s.riser(b - 2, 2)
    s.master("canyon", side=0.55, room=0.3)


def coast():
    s = Song(174, 80)
    # F major seen from its sixth: bright, rolling, a little wistful
    ch = [[53, 57, 60, 64], [55, 59, 62, 65], [57, 60, 64, 67], [52, 55, 59, 62]]
    root = [29, 31, 33, 28]
    drop = lambda b: 16 <= b < 44 or 56 <= b < 76
    for b in range(80):
        c, r = ch[(b // 2) % 4], root[(b // 2) % 4]
        if b % 2 == 0:
            s.pad(s.at(b, 0), int(8 * s.beat), c, 1.1, 5, 1.5)
        if 8 <= b < 78 and not 44 <= b < 52:
            for q in (0, 10):
                s.kick(s.at(b, q), 0.95, 0.5)
            s.snare(s.at(b, 4), 0.85, 215, 18); s.snare(s.at(b, 12), 0.85, 215, 18)
            for q in (7, 9, 15) if b % 2 else (9, 14):
                s.snare(s.at(b, q), 0.13, 240, 36)
            for q in range(16):
                s.hat(s.at(b, q), 0.75 if q % 4 == 2 else 0.3, q == 6 and b % 4 == 3, 0.3 if q % 2 else -0.25)
        if b >= 12 and not 44 <= b < 54:
            for st, ln, up in ((0, 6, 0), (6, 4, 0), (10, 3, 7), (13, 3, 12)):
                s.sub(s.at(b, st), int(ln * s.beat / 4), r + 12 + (up if up < 12 else 0), 0.95)
                s.pluckbass(s.at(b, st), int(ln * s.beat / 4), r + 12 + up, 0.55, 7, 0.16)
        for q in (0, 3, 6, 8, 11, 14):
            if b >= 2 or q < 8:
                s.keys(s.at(b, q), int(s.beat * 1.7), c[(q * 3 + b) % 4] + (12 if q % 4 else 0), 0.8 if not drop(b) else 0.6, 0.55 * np.sin(q * 1.7 + b))
    A = [(0, 6, 72), (6, 2, 74), (8, 6, 76), (14, 2, 79), (16, 8, 77), (26, 6, 74), (32, 6, 72), (38, 2, 76), (40, 6, 79), (46, 2, 81), (48, 10, 79), (60, 4, 74), (64, 6, 76), (70, 2, 77), (72, 6, 79), (78, 2, 84), (80, 10, 83), (92, 4, 79), (96, 6, 76), (102, 2, 74), (104, 8, 72), (112, 12, 71)]
    riff(s, range(24, 44), A, lambda p, n, m, q: s.lead(p, n, m, 0.95, q, 13), 8)
    riff(s, range(44, 52), A, lambda p, n, m, q: s.keys(p, n + 14000, m, 1.0), 8)
    riff(s, range(60, 76), A, lambda p, n, m, q: (s.lead(p, n, m, 0.9, q, 17), s.arp(p, n, m + 12, 0.5)), 8)
    for b in (16, 56):
        s.crash(s.at(b, 0)); s.drop_fx(s.at(b, 0), 0.8); s.riser(b - 4, 4, 0.9)
    s.master("coast", side=0.45, room=0.3, echo=0.36)


def menu():
    s = Song(88, 32, swing=0.1)
    ch = [[50, 57, 60, 64], [46, 53, 57, 62], [43, 50, 58, 62], [45, 52, 55, 62]]
    root = [26, 22, 31, 33]
    for b in range(32):
        c, r = ch[(b // 2) % 4], root[(b // 2) % 4]
        if b % 2 == 0:
            s.pad(s.at(b, 0), int(8 * s.beat), c, 1.3, 4, 1.8)
        for q in (0, 7, 10) if b % 2 else (0, 10):
            s.kick(s.at(b, q), 0.8, 0.2)
        s.clap(s.at(b, 8), 0.9)
        for q in range(0, 16, 2):
            s.hat(s.at(b, q), 0.6 if q % 4 else 0.35, False, 0.3)
        s.sub(s.at(b, 0), int(2.4 * s.beat), r + 12, 0.9); s.sub(s.at(b, 10), int(1.4 * s.beat), r + 12, 0.8)
        for q in range(16):
            if (q * 7 + b * 3) % 5 < 3 and b >= 4:
                s.arp(s.at(b, q), int(s.beat * 0.5), c[(q + b) % 4] + 12 + 12 * (q % 5 == 0), 0.5, 0.7 * np.sin(q), 6)
    T = [(0, 6, 69), (6, 4, 72), (10, 10, 74), (24, 4, 72), (28, 4, 69), (32, 10, 65), (44, 4, 67), (48, 6, 69), (54, 10, 64)]
    riff(s, range(8, 16), T, lambda p, n, m, q: s.keys(p, n + 15000, m, 1.1))
    riff(s, range(16, 32), T, lambda p, n, m, q: s.lead(p, n, m, 0.7, q, 7, 0.006))
    s.master("menu", side=0.5, room=0.34, echo=0.4, drive=1.0)


SONGS = dict(menu=menu, city=city, port=port, canyon=canyon, coast=coast)
if __name__ == "__main__":
    for k in sys.argv[1:] or SONGS:
        SONGS[k]()
