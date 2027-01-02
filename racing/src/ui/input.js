import { clamp } from "../sim/math.js";

/** Keys by physical position, so they work in any keyboard layout. */
const MAPS = [
  { left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], gas: ["KeyW", "ArrowUp"], brake: ["KeyS", "ArrowDown"], drift: ["Space"], boost: ["ShiftLeft", "ShiftRight"], fire: ["KeyE", "Enter"], back: ["KeyQ"], next: ["KeyF", "Tab"], look: ["KeyV"], cam: ["KeyC"], reset: ["KeyR"], pause: ["Escape", "KeyP"] },
  { left: ["ArrowLeft"], right: ["ArrowRight"], gas: ["ArrowUp"], brake: ["ArrowDown"], drift: ["ControlRight", "Numpad0"], boost: ["ShiftRight", "NumpadDecimal"], fire: ["Enter", "Numpad1"], back: ["Numpad2", "Period"], next: ["Numpad3", "Slash"], look: ["Numpad5"], cam: ["Numpad4"], reset: ["Backspace"], pause: [] },
];
const SOLO_LEFT = { ...MAPS[0], left: ["KeyA"], right: ["KeyD"], gas: ["KeyW"], brake: ["KeyS"], boost: ["ShiftLeft"], fire: ["KeyE"] };

export class Input {
  constructor() {
    this.down = new Set();
    this.hits = new Set();
    this.touch = { steer: 0, gas: false, brake: false, drift: false, boost: false, on: false };
    this.taps = new Set();
    this.padPrev = [];
    this.padHits = [new Set(), new Set()];
    this.steer = [0, 0];
    addEventListener("keydown", (e) => {
      if (e.target.matches?.("input,select,textarea")) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab", "Enter"].includes(e.code) && this.grab) e.preventDefault();
      if (!e.repeat) this.hits.add(e.code);
      this.down.add(e.code);
    });
    addEventListener("keyup", (e) => this.down.delete(e.code));
    addEventListener("blur", () => this.down.clear());
  }

  /** Once per frame, before reading. */
  poll() {
    let all = [];
    try {
      all = navigator.getGamepads?.() ?? [];
    } catch {
      /* Some frames forbid gamepads: keyboard and touch still work. */
    }
    const pads = [...all].filter((p) => p?.connected && p.buttons.length >= 10);
    this.pads = pads;
    pads.slice(0, 2).forEach((p, i) => {
      const prev = this.padPrev[i] ?? [];
      const now = p.buttons.map((b) => b.pressed);
      now.forEach((v, k) => v && !prev[k] && this.padHits[i].add(k));
      this.padPrev[i] = now;
    });
  }
  /** Once per frame, after reading. */
  flush() {
    this.hits.clear();
    this.taps.clear();
    this.padHits.forEach((h) => h.clear());
  }

  #any(codes, set = this.down) {
    return codes.some((c) => set.has(c));
  }

  /** Controls of player i out of n. */
  read(i, n, dt) {
    const m = n > 1 ? (i ? MAPS[1] : SOLO_LEFT) : MAPS[0];
    const pad = n > 1 && this.pads?.length === 1 ? (i ? this.pads[0] : null) : this.pads?.[i];
    const ph = this.padHits[n > 1 && this.pads?.length === 1 ? 0 : i];
    const o = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false, fire: false, back: false, next: 0, look: false, cam: false, reset: false, pause: false };
    const key = (this.#any(m.left) ? 1 : 0) - (this.#any(m.right) ? 1 : 0);
    this.steer[i] += clamp(key - this.steer[i], -8 * dt, 8 * dt);
    o.steer = this.steer[i];
    o.throttle = this.#any(m.gas) ? 1 : 0;
    o.brake = this.#any(m.brake) ? 1 : 0;
    o.handbrake = this.#any(m.drift);
    o.boost = this.#any(m.boost);
    o.look = this.#any(m.look);
    for (const k of ["fire", "back", "cam", "reset", "pause"]) o[k] = this.#any(m[k], this.hits);
    o.next = this.#any(m.next, this.hits) ? 1 : 0;
    if (pad) {
      const b = (k) => pad.buttons[k]?.value ?? 0;
      const x = pad.axes[0] ?? 0;
      const ax = Math.abs(x) < 0.12 ? 0 : (x - Math.sign(x) * 0.12) / 0.88;
      const dp = b(14) - b(15);
      if (Math.abs(ax) > 0.01 || dp) o.steer = dp || -Math.sign(ax) * Math.abs(ax) ** 1.35;
      o.throttle = Math.max(o.throttle, b(7));
      o.brake = Math.max(o.brake, b(6));
      o.handbrake ||= b(1) > 0.5;
      o.boost ||= b(0) > 0.5;
      o.look ||= b(11) > 0.5;
      o.fire ||= ph.has(2) || ph.has(5);
      o.back ||= ph.has(3) || ph.has(4);
      if (ph.has(12) || ph.has(13)) o.next = ph.has(12) ? 1 : -1;
      o.cam ||= ph.has(8);
      o.pause ||= ph.has(9);
    }
    if (i === 0 && this.touch.on) {
      const t = this.touch;
      if (t.steer) o.steer = t.steer;
      o.throttle = t.brake ? 0 : 1;
      o.brake = Math.max(o.brake, t.brake ? 1 : 0);
      o.handbrake ||= t.drift;
      o.boost ||= t.boost;
      for (const k of ["fire", "back", "pause"]) o[k] ||= this.taps.has(k);
      if (this.taps.has("next")) o.next = 1;
    }
    return o;
  }

  /** Short buzz on gamepads and phones. */
  rumble(i, strong, ms) {
    this.pads?.[i]?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => {});
    if (this.touch.on && strong > 0.4) navigator.vibrate?.(ms * 0.4);
  }
}
