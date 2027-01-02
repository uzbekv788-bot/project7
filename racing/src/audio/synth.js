/** Sound made from scratch: pure functions that fill sample arrays. No recordings are used. */

const rand = (seed) => {
  let a = seed * 48271 + 11;
  return () => ((a = (a * 48271) % 2147483647) / 2147483647) * 2 - 1;
};

/** Two-pole filter. type: lp, hp, bp, pk. Runs over a loop twice so that its ends meet. */
function filter(x, sr, type, f, q = 0.7, gain = 0, loop = true) {
  const w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const A = 10 ** (gain / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lp") [b0, b1, b2, a0, a1, a2] = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === "hp") [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === "bp") [b0, b1, b2, a0, a1, a2] = [al, 0, -al, 1 + al, -2 * c, 1 - al];
  else [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
  const y = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let pass = loop ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < x.length; i++) {
      const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = v;
      y[i] = v;
    }
  }
  return y;
}
const norm = (x, to = 0.9) => {
  let m = 1e-9;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return x.map((v) => (v / m) * to);
};

/** How engines differ: bank of each firing, exhaust resonances, rasp, growl. */
const ENGINES = {
  4: { banks: [0, 0, 0, 0], amp: [1, 0.93, 0.97, 0.9], res: [[110, 1.2, 7], [260, 1.6, 9], [620, 2, 8], [1500, 1.4, 6]], rasp: 0.55, low: 0.5 },
  6: { banks: [0, 1, 0, 1, 0, 1], amp: [1, 0.95, 0.98, 0.94, 1, 0.92], res: [[130, 1.2, 7], [340, 2, 9], [820, 2, 9], [2100, 1.5, 7]], rasp: 0.5, low: 0.55 },
  8: { banks: [0, 1, 0, 0, 1, 0, 1, 1], amp: [1, 0.72, 0.95, 0.66, 1, 0.7, 0.93, 0.78], res: [[72, 1.3, 10], [150, 1.4, 9], [330, 1.8, 7], [900, 1.5, 5]], rasp: 0.4, low: 1 },
  10: { banks: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], amp: [1, 0.9, 0.97, 0.88, 1, 0.9, 0.96, 0.9, 1, 0.87], res: [[170, 1.3, 6], [480, 2, 9], [1150, 2.2, 10], [2600, 1.6, 8]], rasp: 0.62, low: 0.35 },
  12: { banks: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], amp: Array(12).fill(0).map((_, i) => 1 - 0.05 * (i % 3)), res: [[150, 1.3, 6], [420, 1.8, 8], [980, 2, 9], [2300, 1.6, 7]], rasp: 0.45, low: 0.45 },
};

/** A seamless loop of an engine at steady speed. load 0 is coasting, 1 is full throttle. */
export function engineLoop(cyl, rpm, load, sr = 32000, seconds = 0.9) {
  const E = ENGINES[cyl];
  const cycle = (120 / rpm) * sr; // two turns of the crank
  const cycles = Math.max(2, Math.round((seconds * sr) / cycle));
  const n = Math.round(cycles * cycle);
  const out = [new Float32Array(n), new Float32Array(n)];
  const r = rand(cyl * 100 + rpm);
  const tau = (0.0028 - 0.0012 * load) * sr;
  const noise = new Float32Array(n);
  for (let c = 0; c < cycles; c++) {
    for (let k = 0; k < cyl; k++) {
      const at = ((c + k / cyl) * n) / cycles + r() * cycle * 0.0016;
      const a = E.amp[k] * (1 + r() * (0.05 + 0.10 * (1 - load)));
      const b = out[E.banks[k]];
      const len = Math.min(n, Math.round(tau * 7));
      for (let i = 0; i < len; i++) {
        const j = (Math.floor(at) + i + n) % n;
        const t = i / tau;
        // Pressure front, then the pipe breathing back
        b[j] += a * (Math.exp(-t) * (1 - Math.exp(-t * 9)) - 0.42 * Math.exp(-((t - 2.1) ** 2) * 1.4));
        noise[j] += a * r() * Math.exp(-t * 1.5) * (0.25 + 0.75 * load);
      }
    }
  }
  let x = new Float32Array(n);
  const delay = Math.round(0.0021 * sr);
  for (let i = 0; i < n; i++) x[i] = out[0][i] + 0.86 * out[1][(i - delay + n) % n];
  for (const [f, q, g] of E.res) x = filter(x, sr, "pk", f, q, g * (0.7 + 0.3 * load));
  const hiss = filter(filter(noise, sr, "hp", 900), sr, "lp", 3800 + 3500 * load);
  const sub = filter(x, sr, "lp", 130, 0.9);
  x = norm(x, 1);
  for (let i = 0; i < n; i++) {
    const v = x[i] * (1.4 + 2.2 * load) + hiss[i] * E.rasp * 0.55 + sub[i] * E.low * 0.05;
    x[i] = Math.tanh(v);
  }
  x = filter(x, sr, "lp", 2400 + 5200 * load, 0.6);
  x = filter(x, sr, "hp", 38, 0.7);
  return norm(x, 0.85);
}

/** Looping noise beds. */
export function bed(kind, sr = 32000) {
  const n = sr * 2;
  const r = rand(kind.length * 31 + 7);
  let x = new Float32Array(n).map(() => r());
  if (kind === "squeal") {
    // Rubber sings on a few close notes that wander
    const a = filter(x, sr, "bp", 930, 26);
    const b = filter(x, sr, "bp", 1180, 22);
    const c = filter(x, sr, "bp", 1830, 18);
    x = x.map((v, i) => Math.tanh((a[i] * 5 + b[i] * 4 + c[i] * 2) * (1 + 0.3 * Math.sin((i / n) * 2 * Math.PI * 23))) + v * 0.05);
  } else if (kind === "wind") x = filter(filter(x, sr, "lp", 900), sr, "hp", 90);
  else if (kind === "road") x = filter(filter(x, sr, "lp", 420), sr, "pk", 120, 1, 9);
  else if (kind === "wet") x = filter(filter(x, sr, "hp", 1400), sr, "lp", 6500);
  else if (kind === "rain") {
    x = filter(filter(x, sr, "hp", 700), sr, "lp", 7000);
    for (let k = 0; k < 260; k++) {
      const at = Math.floor(((r() + 1) / 2) * n);
      const f = 1800 + 1700 * r();
      for (let i = 0; i < 260; i++) x[(at + i) % n] += Math.sin((i * f * 6.283) / sr) * Math.exp(-i / 50) * 0.9;
    }
  } else if (kind === "scrape") {
    const a = filter(x, sr, "bp", 2300, 5);
    const b = filter(x, sr, "bp", 3900, 7);
    x = x.map((v, i) => (a[i] * 3 + b[i] * 3) * (0.6 + 0.4 * Math.sin((i / n) * 6.283 * 37)) + v * 0.1);
  } else if (kind === "burn") x = filter(filter(x, sr, "lp", 1500), sr, "pk", 210, 1.2, 12);
  return norm(x, 0.8);
}

/** One-shot effects. */
export function hit(kind, sr = 32000, seed = 1) {
  const r = rand(seed * 97 + kind.length * 13);
  const make = (sec, f) => {
    const x = new Float32Array(Math.round(sec * sr));
    for (let i = 0; i < x.length; i++) x[i] = f(i / sr, i);
    return x;
  };
  const S = (f, t) => Math.sin(6.28318 * f * t);
  const fade = (x) => {
    const n = Math.min(400, x.length);
    for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n;
    return x;
  };
  let ph = 0;
  const sweep = (f) => Math.sin((ph += (6.28318 * f) / sr));
  switch (kind) {
    case "crash": {
      const parts = [317, 523, 871, 1290, 1967, 2741].map((f) => [f * (1 + 0.12 * r()), 0.5 + 0.5 * r()]);
      let x = make(0.9, (t) => Math.exp(-t * 26) * r() * 1.3 + S(70 * Math.exp(-t * 5) + 32, t) * Math.exp(-t * 11) * 1.2 + parts.reduce((s, [f, a], k) => s + a * S(f, t) * Math.exp(-t * (9 + k * 3)), 0) * 0.16 + (t > 0.05 ? r() * Math.exp(-(t - 0.05) * 9) * 0.22 * (r() > 0.3 ? 1 : 0.2) : 0));
      return norm(fade(x), 0.95);
    }
    case "boom": {
      let x = make(1.9, (t) => r() * Math.exp(-t * 3.1) + S(52 * Math.exp(-t * 2.2) + 26, t) * Math.exp(-t * 2.6) * 1.5);
      const lp = filter(x, sr, "lp", 620, 0.8, 0, false);
      x = x.map((v, i) => Math.tanh(lp[i] * 2.6 + v * 0.5 * Math.exp((-i / sr) * 14)));
      return norm(fade(x), 0.98);
    }
    case "kometa": return norm(fade(make(0.75, (t) => (sweep(240 + 1100 * Math.exp(-t * 5)) * 0.6 + r() * 0.5) * Math.exp(-t * 4.5) * Math.min(1, t * 60))), 0.8);
    case "zalp": return norm(fade(make(0.22, (t) => (sweep(1700 * Math.exp(-t * 17) + 180) + 0.35 * r()) * Math.exp(-t * 20))), 0.8);
    case "volna": return norm(fade(make(1.1, (t) => (sweep(46 + 190 * Math.exp(-t * 6)) * 1.3 + r() * 0.3 * Math.exp(-t * 7)) * Math.exp(-t * 3.2) * Math.min(1, t * 90))), 0.95);
    case "kapkan": return norm(fade(make(0.5, (t) => Math.sign(S(92, t)) * (0.5 + 0.5 * Math.sign(S(23, t))) * Math.exp(-t * 6) * 0.6 + sweep(700 - 900 * t) * Math.exp(-t * 9) * 0.5)), 0.7);
    case "forsazh": return norm(fade(make(1.2, (t) => (r() * 0.6 + sweep(130 + 420 * Math.min(1, t * 2.2)) * 0.5) * Math.min(1, t * 9) * Math.exp(-t * 2.3))), 0.85);
    case "kupol": return norm(fade(make(0.9, (t) => (S(330, t) + S(495, t) * 0.7 + S(742, t) * 0.4) * Math.min(1, t * 14) * Math.exp(-t * 3.6) * (1 + 0.25 * S(7, t)))), 0.6);
    case "stena": return norm(fade(make(1.2, (t) => (S(110, t) + S(165.4, t) + S(220.8, t) * 0.6) * Math.min(1, t * 5) * Math.exp(-t * 2.4) * (0.7 + 0.3 * S(13, t)) + sweep(1800 * Math.min(1, t * 3)) * 0.12 * Math.exp(-t * 4))), 0.75);
    case "remont": return norm(fade(make(0.8, (t) => [523, 659, 784, 1046].reduce((s, f, k) => s + (t > k * 0.075 ? S(f, t) * Math.exp(-(t - k * 0.075) * 7) : 0), 0))), 0.55);
    case "blocked": return norm(fade(make(0.7, (t) => (S(880, t) + S(1324, t) * 0.7 + S(1987, t) * 0.5) * Math.exp(-t * 7) + r() * Math.exp(-t * 40))), 0.7);
    case "pickup": return norm(fade(make(0.26, (t) => (S(740, t) * (t < 0.07 ? 1 : 0) + S(1110, t) * (t >= 0.07 ? 1 : 0)) * Math.exp(-t * 9) * Math.min(1, t * 300))), 0.45);
    case "merge": return norm(fade(make(0.6, (t) => [440, 660, 990, 1320].reduce((s, f, k) => s + (t > k * 0.05 ? Math.sign(S(f, t)) * 0.3 * Math.exp(-(t - k * 0.05) * 8) : 0), 0))), 0.45);
    case "count": return norm(fade(make(0.32, (t) => (S(392, t) + 0.4 * S(784, t)) * Math.exp(-t * 9) * Math.min(1, t * 200))), 0.6);
    case "go": return norm(fade(make(0.9, (t) => (S(784, t) + 0.6 * S(1176, t) + 0.3 * S(1568, t)) * Math.exp(-t * 4) * Math.min(1, t * 200))), 0.65);
    case "tick": return norm(fade(make(0.03, (t) => S(1900, t) * Math.exp(-t * 170))), 0.16);
    case "click": return norm(fade(make(0.09, (t) => (S(520, t) + S(1040, t) * 0.5) * Math.exp(-t * 55))), 0.4);
    case "empty": return norm(fade(make(0.12, (t) => Math.sign(S(130, t)) * Math.exp(-t * 32))), 0.25);
    case "lap": return norm(fade(make(0.7, (t) => [587, 880].reduce((s, f, k) => s + (t > k * 0.12 ? S(f, t) * Math.exp(-(t - k * 0.12) * 6) : 0), 0))), 0.5);
    case "win": return norm(fade(make(2.2, (t) => [392, 523, 659, 784, 1046].reduce((s, f, k) => s + (t > k * 0.13 ? (S(f, t) + 0.35 * S(f * 2, t)) * Math.exp(-(t - k * 0.13) * 2.2) : 0), 0))), 0.6);
    case "shift": return norm(fade(make(0.14, (t) => (r() * 0.7 + S(95, t)) * Math.exp(-t * 36))), 0.5);
    case "pop": {
      const x = make(0.2, (t) => r() * Math.exp(-t * 42) + S(120, t) * Math.exp(-t * 30));
      return norm(fade(filter(x, sr, "lp", 1700, 1, 0, false)), 0.7);
    }
    case "land": return norm(fade(make(0.5, (t) => S(58 * Math.exp(-t * 4) + 30, t) * Math.exp(-t * 11) + r() * Math.exp(-t * 30) * 0.5)), 0.8);
    default: return new Float32Array(64);
  }
}
