import * as THREE from "three";
import { angleDiff, clamp, ease, lerp, sat } from "../sim/math.js";

const MODES = [
  { back: 5.3, up: 1.75, look: 1.05, fov: 62 },
  { back: 7.6, up: 2.5, look: 1.0, fov: 60 },
  { back: -0.45, up: 1.02, look: 0.94, fov: 72, rigid: true },
];

/** Follows one car: swings wide in a drift, opens up with speed, shakes with what the car feels. */
export class ChaseCamera {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(62, 1.7, 0.12, 3000);
    this.mode = 0;
    this.yaw = null;
    this.shake = 0;
    this.kick = 0;
    this.t = 0;
    this.dist = 0;
    this.y = null;
    this.shakeGain = 1;
  }
  reset() {
    this.yaw = null;
    this.y = null;
  }
  next() {
    this.mode = (this.mode + 1) % MODES.length;
  }
  bump(v) {
    this.shake = Math.min(1.4, this.shake + v);
  }

  update(car, pose, dt, { lookBack = false, intro = 0, orbit = null } = {}) {
    const m = MODES[car.wreck > 0 ? 1 : this.mode];
    const c = this.cam;
    this.t += dt;
    const v = car.speed;
    const sp = sat(v / 85);
    const slide = car.grounded ? car.slip * 0.55 * sat(v / 15) : 0;
    // A wrecked car spins; the camera keeps looking down the road instead
    const lost = car.wreck > 0;
    const want = lost ? car.loc.heading : pose.yaw + (m.rigid ? 0 : clamp(slide, -0.5, 0.5));
    if (this.yaw == null) this.yaw = want;
    this.yaw += angleDiff(this.yaw, want) * ease(m.rigid ? 60 : lost ? 2.5 : 7.5, dt);
    this.boost = lerp(this.boost ?? 0, car.boosting ? 1 : 0, ease(4, dt));
    this.acc = lerp(this.acc ?? 0, clamp(car.aLong / 25, -1, 1), ease(4, dt));
    const back = m.back + (m.rigid ? 0 : sp * 0.9 + this.boost * 0.8 + this.acc * 0.35);
    this.y = this.y == null ? pose.y : lerp(this.y, pose.y, ease(m.rigid ? 60 : 16, dt));
    let a = this.yaw + (lookBack ? Math.PI : 0);
    let [d, h, lk] = [back, m.up, m.look];
    if (orbit) [a, d, h] = [orbit.a, orbit.d, orbit.h];
    else if (intro > 0) {
      // Swoop from the nose of the car to its tail while the lamps count down
      const u = intro * intro * (3 - 2 * intro);
      a += u * 2.6;
      d = lerp(back, 5.6, u);
      h = lerp(m.up, 0.85, u);
    }
    const slopeY = (car.loc.ty ?? 0) * Math.cos(angleDiff(car.loc.heading ?? a, a));
    const fx = Math.sin(a);
    const fz = Math.cos(a);
    const px = pose.x - fx * d;
    const pz = pose.z - fz * d;
    this.shake = Math.max(0, this.shake - dt * (1.8 + this.shake * 2));
    const q = (this.shake ** 1.5 * 0.16 + sp * sp * 0.006 + this.boost * 0.008 + (car.offroad && v > 10 ? 0.018 : 0)) * this.shakeGain;
    const n = (k) => Math.sin(this.t * (31 + k * 7.3) + k * 2.1) + Math.sin(this.t * (53 + k * 3.7) + k);
    c.position.set(px + n(1) * q, this.y + h - slopeY * d * 0.85 + n(2) * q, pz + n(3) * q);
    const ahead = orbit || intro > 0 ? 0 : m.rigid ? 20 : 3.5;
    c.up.set(0, 1, 0);
    c.lookAt(pose.x + fx * ahead + n(4) * q * 0.6, this.y + lk + slopeY * ahead + n(5) * q * 0.6, pose.z + fz * ahead + n(6) * q * 0.6);
    if (!orbit) c.rotateZ((m.rigid ? 0.6 : 0.30) * (car.roll ?? 0) * (lookBack ? -1 : 1));
    c.fov = orbit ? orbit.fov ?? 42 : m.fov + sp * 13 + this.boost * 9;
  }
}
