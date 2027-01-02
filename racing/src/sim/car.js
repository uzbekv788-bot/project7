import { angleDiff, clamp, ease, lerp, sat, smooth } from "./math.js";

export const G = 9.81;
const GRAVITY = 17; // Livelier than real gravity: jumps stay short.
const GEARS = [0, 0.16, 0.31, 0.47, 0.64, 0.82, 1.02];

/** One car: arcade handling on top of a proper rigid position, heading and velocity. */
export class CarSim {
  constructor(track, spec, { s = 0, d = 0, id = 0, tune = 1 } = {}) {
    this.track = track;
    this.spec = spec;
    this.id = id;
    this.tune = tune; // Scales engine and top speed: difficulty and catch-up.
    this.halfL = 2.25;
    this.halfW = 0.97;
    this.inertia = ((this.halfL * 2) ** 2 + (this.halfW * 2) ** 2) / 8;
    this.maxHull = spec.hull;
    this.input = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    this.loc = {};
    this.putOn(s, d);
    this.hull = this.maxHull;
    this.energy = 30;
    this.reset();
  }

  reset() {
    this.boostT = 0; // from the boost item
    this.boostPower = 0;
    this.shield = 0;
    this.stun = 0;
    this.slow = 0;
    this.wreck = 0;
    this.ghost = 0;
    this.spin = 0;
    this.draft = 0;
  }

  /** Put the car on the road, pointing along it. */
  putOn(s, d, speed = 0) {
    const p = this.track.point(s, d);
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.yaw = p.heading;
    this.vx = Math.sin(this.yaw) * speed;
    this.vz = Math.cos(this.yaw) * speed;
    this.vy = 0;
    this.yawRate = 0;
    this.steer = 0;
    this.drifting = false;
    this.slip = 0;
    this.grounded = true;
    this.airT = 0;
    this.track.locate(this.x, this.z, s, this.loc);
    this.ground = this.loc.ground;
    this.s = this.loc.s;
    this.d = this.loc.d;
    this.vF = speed;
    this.vL = 0;
    this.aLong = this.aLat = 0;
    this.roll = this.rollV = this.pitch = this.pitchV = this.heave = this.heaveV = 0;
    this.wheelAngle = this.wheelAngle ?? 0;
    this.wheelSlip = 0;
    this.gear = 1;
    this.rpm = 0.2;
    this.shiftT = 0;
    this.up = { x: this.loc.ux, y: this.loc.uy, z: this.loc.uz };
    this.impact = 0;
    this.scrape = 0;
    this.landed = 0;
    this.boosting = false;
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }

  get topSpeed() {
    return this.spec.top * this.tune;
  }

  step(dt) {
    const { spec, input, track } = this;
    this.impact = 0;
    this.landed = 0;
    this.scrape = Math.max(0, this.scrape - dt * 6);
    for (const k of ["boostT", "shield", "stun", "slow", "ghost", "shiftT"]) this[k] = Math.max(0, this[k] - dt);

    const out = this.wreck > 0;
    const control = out ? 0 : 1 - 0.75 * sat(this.stun);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const lx = fz;
    const lz = -fx;
    let vF = this.vx * fx + this.vz * fz;
    let vL = this.vx * lx + this.vz * lz;
    const v0 = Math.hypot(vF, vL);
    const off = Math.abs(this.d) > this.loc.hw + 0.4;
    const rough = off ? spec.rough : 1;
    const grip = spec.grip * G * rough * (this.grounded ? 1 : 0) * (1 - 0.35 * sat(this.stun));
    this.offroad = off;

    // Steering wheel follows the input; faster back to centre than out.
    const want = input.steer * control;
    const rate = Math.abs(want) < Math.abs(this.steer) || want * this.steer < 0 ? 9 : 5.5;
    this.steer += clamp(want - this.steer, -rate * dt, rate * dt);

    // Engine, brakes and the energy boost
    let top = this.topSpeed * (off ? lerp(0.62, 1, sat((spec.rough - 0.5) * 2)) : 1);
    let push = 0;
    this.boosting = false;
    if (!out && input.boost && this.energy > 0 && this.grounded) {
      this.energy = Math.max(0, this.energy - 26 * dt);
      if (this.energy > 0) {
        push = Math.max(push, 7.5);
        top *= 1.13;
        this.boosting = true;
      }
    }
    if (this.boostT > 0) {
      push = Math.max(push, 10 + 5 * this.boostPower);
      top *= 1.2 + 0.07 * this.boostPower;
      this.boosting = true;
    }
    if (this.draft > 0) {
      // Less air to push behind another car
      top *= 1 + 0.055 * this.draft;
      push = Math.max(push, 2.4 * this.draft);
    }
    if (this.slow > 0) top *= 0.5;
    let a = 0;
    const speedF = Math.abs(vF);
    if (this.grounded) {
      const thr = input.throttle * control;
      const r = vF / top;
      if (thr > 0 && vF < top) a += thr * spec.power * this.tune * rough * (1 - Math.max(0, r) ** 1.7) * (this.shiftT > 0 ? 0.35 : 1);
      a += push * (vF < top ? sat((top - vF) / 6) : 0);
      if (input.brake > 0 && control > 0.3) a += vF > 0.5 ? -19 * input.brake * rough : vF > -13 ? -7 * input.brake : 0;
      if (vF > top) a -= 4 + (vF - top) * 1.2;
      a -= Math.sign(vF) * (0.35 + 0.0011 * vF * vF * (64 / spec.top) ** 2 * (thr > 0 ? 0.15 : 1) + (thr > 0 || input.brake > 0 ? 0 : 1.6) + (out ? 9 : 0)) * sat(speedF);
      a -= GRAVITY * 0.55 * this.loc.ty * Math.cos(angleDiff(this.loc.heading, this.yaw));
    }

    // Drift: a button, or a firm brake with full lock
    const hard = Math.abs(this.steer) > 0.25 && vF > 13 && this.grounded;
    if (!this.drifting && hard && (input.handbrake || (input.brake > 0.5 && Math.abs(this.steer) > 0.8 && input.throttle > 0.3))) {
      this.drifting = true;
      this.driftT = 0;
      this.driftDir = Math.sign(this.steer);
    }
    const slip = Math.atan2(vL, Math.max(speedF, 1));
    if (this.drifting) {
      this.driftT += dt;
      if (vF < 9 || (!input.handbrake && Math.abs(slip) < 0.09 && this.driftT > 0.25) || (!this.grounded && this.airT > 0.3)) this.drifting = false;
    }

    // Yaw: what the front wheels ask for, limited by grip
    const vr = Math.max(speedF, 1);
    let yawT;
    let hold;
    if (this.drifting) {
      const lim = grip * (1.28 + 0.34 * spec.drift);
      yawT = this.steer * Math.min(vr * 0.3, lim / vr);
      const into = -Math.sign(slip) === Math.sign(yawT) ? 1 : 0;
      const wide = 0.42 + 0.22 * spec.drift;
      yawT *= 1 - into * smooth(wide * 0.55, wide, Math.abs(slip));
      // Off the wheel, the tail settles by itself.
      yawT += slip * (1 - Math.abs(this.steer)) * 1.5;
      hold = grip * (input.handbrake ? 1.06 : 0.98); // a held slide turns tighter than grip alone
    } else {
      const understeer = input.throttle > 0.9 && input.brake === 0 ? 0.97 : 1.05;
      yawT = this.steer * Math.min(vr * 0.24, (grip * understeer) / vr);
      hold = grip * 1.45;
      if (this.assist && Math.abs(input.steer) < 0.05) yawT += clamp(angleDiff(this.yaw, this.loc.heading), -0.4, 0.4) * 0.9 * sat(speedF / 20) + this.loc.k * speedF * 0.35;
    }
    if (vF < -0.5) yawT = -yawT;
    if (this.grounded) this.yawRate += (yawT - this.yawRate) * ease(this.drifting ? 7 : 11, dt);
    else this.yawRate *= 1 - 0.4 * dt;
    if (this.spin) {
      // Hit from the side: a short loss of control that always ends facing forward again.
      this.yawRate += this.spin;
      this.spin = 0;
    }

    vF += a * dt;
    const cut = this.grounded ? clamp(vL * ease(this.drifting ? 3.4 : 13, dt), -hold * dt, hold * dt) : 0;
    vL -= cut;
    if (this.drifting && v0 > 1) {
      // Keep most of the speed that sliding would eat.
      const v1 = Math.hypot(vF, vL);
      const keep = lerp(v1, Math.max(v1, v0 + Math.max(0, a) * dt * 0.7), 0.72 + 0.15 * spec.drift);
      vF *= keep / Math.max(v1, 0.1);
      vL *= keep / Math.max(v1, 0.1);
      this.energy = Math.min(100, this.energy + Math.abs(slip) * v0 * (0.55 + 0.45 * spec.drift) * dt);
    }

    this.yaw += this.yawRate * dt;
    // Velocity is rebuilt on the old axes, so turning the nose creates slip by itself.
    this.vx = fx * vF + lx * vL;
    this.vz = fz * vF + lz * vL;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Road contact
    track.locate(this.x, this.z, this.s + vF * dt, this.loc);
    this.s = this.loc.s;
    this.d = this.loc.d;
    const g = this.loc.ground;
    const gv = (g - this.ground) / dt;
    this.ground = g;
    this.vy -= GRAVITY * dt;
    const y = this.y + this.vy * dt;
    if (y <= g + (this.grounded ? 0.05 : 0)) {
      if (!this.grounded && this.airT > 0.25) {
        this.landed = Math.max(0, gv - this.vy);
        this.heaveV -= Math.min(this.landed, 9) * 0.35;
      }
      this.grounded = true;
      this.airT = 0;
      this.y = g;
      this.vy = gv;
    } else {
      this.grounded = false;
      this.airT += dt;
      this.y = y;
    }
    this.#walls();

    // State for the camera, sound and animation
    const nF = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
    this.aLong = lerp(this.aLong, clamp((nF - this.vF) / dt, -40, 30), ease(10, dt));
    this.vF = nF;
    this.vL = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
    this.slip = Math.atan2(this.vL, Math.max(Math.abs(nF), 1));
    this.aLat = lerp(this.aLat, this.grounded ? clamp(this.yawRate * nF, -28, 28) : 0, ease(10, dt));
    this.#suspension(dt);
    this.#drivetrain(dt);
  }

  #walls() {
    const L = this.loc;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    for (const side of [1, -1]) {
      const lim = side > 0 ? L.wl : L.wr;
      if (this.d * side + 2.6 < lim) continue;
      const nx = L.lx * side;
      const nz = L.lz * side;
      const fn = fx * nx + fz * nz;
      const ln = fz * nx - fx * nz;
      const a = this.halfL * Math.sign(fn || 1);
      const b = this.halfW * Math.sign(ln || 1);
      const pen = this.d * side + fn * a + ln * b - lim;
      if (pen <= 0) continue;
      this.x -= nx * pen;
      this.z -= nz * pen;
      this.d -= side * pen;
      const arm = a * ln - b * fn;
      const vn = this.vx * nx + this.vz * nz + this.yawRate * arm;
      if (vn <= 0) continue;
      const j = (-1.12 * vn) / (1 + (arm * arm) / this.inertia);
      this.vx += nx * j;
      this.vz += nz * j;
      this.yawRate += clamp((j * arm) / this.inertia, -2.2, 2.2) * 0.55;
      const t = this.vx * L.tx + this.vz * L.tz;
      const drag = Math.min(Math.abs(t), 0.10 * -j + 0.03) * Math.sign(t);
      this.vx -= L.tx * drag;
      this.vz -= L.tz * drag;
      this.impact = Math.max(this.impact, vn);
      this.scrape = Math.max(this.scrape, sat(0.35 + vn * 0.1));
      this.scrapeSide = side;
      if (vn > 5) this.drifting = false;
    }
  }

  #suspension(dt) {
    // Critically underdamped springs: the body leans, squats and settles.
    const spring = (x, v, target, k, c) => [x + v * dt, v + ((target - x) * k - v * c) * dt];
    [this.roll, this.rollV] = spring(this.roll, this.rollV, clamp(this.aLat * 0.0042, -0.085, 0.085), 130, 13);
    [this.pitch, this.pitchV] = spring(this.pitch, this.pitchV, clamp(-this.aLong * 0.0024, -0.05, 0.06) - (this.grounded ? 0 : 0.03), 110, 12);
    [this.heave, this.heaveV] = spring(this.heave, this.heaveV, 0, 190, 15);
    this.heave = clamp(this.heave, -0.1, 0.08);
    const e = ease(this.grounded ? 16 : 1.2, dt);
    this.up.x = lerp(this.up.x, this.loc.ux, e);
    this.up.y = lerp(this.up.y, this.loc.uy, e);
    this.up.z = lerp(this.up.z, this.loc.uz, e);
    const spin = this.input.throttle > 0.5 && this.vF < 12 && this.grounded ? 14 * (1 - this.vF / 12) : 0;
    this.wheelSlip = lerp(this.wheelSlip, this.input.handbrake && this.drifting ? 0.4 : spin > 0 ? 1 + spin / 14 : 0, ease(8, dt));
    this.wheelAngle = (this.wheelAngle + ((this.vF + spin) / 0.345) * dt) % (Math.PI * 200);
  }

  #drivetrain(dt) {
    const r = clamp(Math.abs(this.vF) / this.topSpeed, 0, 1.15);
    while (this.gear < 6 && r > GEARS[this.gear] * 0.985) {
      this.gear++;
      if (this.vF > 3) this.shiftT = 0.11;
    }
    while (this.gear > 1 && r < GEARS[this.gear - 1] * 0.86) this.gear--;
    const lo = GEARS[this.gear - 1] * 0.62;
    let want = 0.28 + 0.72 * sat((r - lo) / (GEARS[this.gear] - lo));
    if (this.drifting) want = Math.min(1, want + 0.14);
    if (this.vF < 4 && this.input.throttle > 0.3) want = Math.max(want, 0.62 + 0.25 * Math.sin(idleRevs(this)));
    if (this.shiftT > 0) want -= 0.16;
    this.rpm = lerp(this.rpm, clamp(want, 0.12, 1), ease(14, dt));
  }

  /** Apply a push in world space; `spin` turns the car. */
  knock(dx, dz, dy = 0, spin = 0) {
    this.vx += dx;
    this.vz += dz;
    if (dy > 0) {
      this.vy = Math.max(this.vy, 0) + dy;
      this.y += 0.06;
      this.grounded = false;
    }
    this.spin += spin;
  }
}

/** Small wobble of the revs on the start line, without touching the clock. */
function idleRevs(c) {
  c.revT = (c.revT ?? c.id) + 0.045;
  return c.revT;
}

/** Oriented-box collision between two cars. Returns the closing speed, or 0. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > 26 || Math.abs(a.y - b.y) > 1.6 || a.ghost > 0 || b.ghost > 0) return 0;
  const axes = [a, a, b, b].map((c, i) => (i % 2 ? [Math.cos(c.yaw), -Math.sin(c.yaw)] : [Math.sin(c.yaw), Math.cos(c.yaw)]));
  const reach = (c, n) => c.halfL * Math.abs(Math.sin(c.yaw) * n[0] + Math.cos(c.yaw) * n[1]) + c.halfW * Math.abs(Math.cos(c.yaw) * n[0] - Math.sin(c.yaw) * n[1]);
  let pen = Infinity;
  let n;
  for (const ax of axes) {
    const dist = dx * ax[0] + dz * ax[1];
    const o = reach(a, ax) + reach(b, ax) - Math.abs(dist);
    if (o <= 0) return 0;
    if (o < pen) {
      pen = o;
      n = dist < 0 ? [-ax[0], -ax[1]] : ax;
    }
  }
  const ma = a.spec.mass;
  const mb = b.spec.mass;
  const wa = mb / (ma + mb);
  const wb = 1 - wa;
  a.x -= n[0] * pen * wa;
  a.z -= n[1] * pen * wa;
  b.x += n[0] * pen * wb;
  b.z += n[1] * pen * wb;
  // Contact point: between the corners that reach deepest.
  const corner = (c, sx, sz) => {
    const f = [Math.sin(c.yaw), Math.cos(c.yaw)];
    const l = [f[1], -f[0]];
    const p = c.halfL * clamp((f[0] * sx + f[1] * sz) * 4, -1, 1);
    const q = c.halfW * clamp((l[0] * sx + l[1] * sz) * 4, -1, 1);
    return [f[0] * p + l[0] * q, f[1] * p + l[1] * q];
  };
  const pa = corner(a, n[0], n[1]);
  const pb = corner(b, -n[0], -n[1]);
  const mid = [(a.x + pa[0] + b.x + pb[0]) / 2, (a.z + pa[1] + b.z + pb[1]) / 2];
  const ra = [mid[0] - a.x, mid[1] - a.z];
  const rb = [mid[0] - b.x, mid[1] - b.z];
  // Yaw turns +z towards +x, so a point r moves by yawRate * (r.z, -r.x).
  const arm = (r) => r[1] * n[0] - r[0] * n[1];
  const aa = arm(ra);
  const ab = arm(rb);
  const vn = b.vx * n[0] + b.vz * n[1] + b.yawRate * ab - (a.vx * n[0] + a.vz * n[1] + a.yawRate * aa);
  if (vn >= 0) return 0;
  const inv = 1 / ma + 1 / mb + (aa * aa) / (a.inertia * ma) + (ab * ab) / (b.inertia * mb);
  const j = (-1.25 * vn) / inv;
  a.vx -= (n[0] * j) / ma;
  a.vz -= (n[1] * j) / ma;
  b.vx += (n[0] * j) / mb;
  b.vz += (n[1] * j) / mb;
  a.yawRate -= clamp((j * aa) / (a.inertia * ma), -1.6, 1.6) * 0.6;
  b.yawRate += clamp((j * ab) / (b.inertia * mb), -1.6, 1.6) * 0.6;
  a.hitPoint = b.hitPoint = mid;
  return -vn;
}
