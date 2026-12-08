/**
 * «Дорога к скидке» — top-down lane runner. Pure logic, no DOM: the canvas
 * component draws a State, the server replays the speed schedule to check that
 * a claimed score is reachable in the claimed time.
 *
 * Units: logical canvas 360×640 px, time in seconds, 10 px of road = 1 point.
 */

export const W = 360;
export const H = 640;
export const LANES = 3;
export const LANE_W = 84;
export const ROAD_X = (W - LANES * LANE_W) / 2;
export const CAR_W = 44;
export const CAR_H = 76;
export const CAR_Y = H - 128;
export const PX_PER_POINT = 10;

/** Discount levels. Points are far apart on purpose: each level costs real effort. */
export const LEVELS = [
  { at: 0, discount: 0 },
  { at: 1800, discount: 5 },
  { at: 4400, discount: 10 },
  { at: 7500, discount: 15 },
] as const;

export type Discount = 0 | 5 | 10 | 15;

/** Difficulty per level (index = levels earned so far). Every earned discount makes the road harder. */
export const TUNING = [
  // speed ×step every 5 s · seconds between obstacle rows · chance two lanes are blocked
  { step: 1.06, gap: 0.9, double: 0.22, swerve: 0, burst: 0 },
  { step: 1.07, gap: 0.78, double: 0.4, swerve: 0.14, burst: 0 },
  { step: 1.08, gap: 0.68, double: 0.52, swerve: 0.24, burst: 0.14 },
  { step: 1.09, gap: 0.6, double: 0.62, swerve: 0.3, burst: 0.22 },
] as const;

export const BASE_SPEED = 320; // px/s at start
export const SPEEDUP_EVERY = 5; // seconds
export const LEVEL_JUMP = 1.1; // extra speed the moment a discount is earned
const STEER_SPEED = 1100; // px/s sideways
const SPAWN_Y = -90;

export function levelFor(score: number): number {
  let lvl = 0;
  for (let i = 1; i < LEVELS.length; i++) if (score >= LEVELS[i].at) lvl = i;
  return lvl;
}

export function discountFor(score: number): Discount {
  return LEVELS[levelFor(score)].discount as Discount;
}

/** Points still needed for the next discount, or null at the top level. */
export function toNext(
  score: number,
): { discount: Discount; left: number; progress: number } | null {
  const lvl = levelFor(score);
  const next = LEVELS[lvl + 1];
  if (!next) return null;
  const from = LEVELS[lvl].at;
  return {
    discount: next.discount as Discount,
    left: Math.ceil(next.at - score),
    progress: (score - from) / (next.at - from),
  };
}

export type ObstacleKind = "cone" | "pothole" | "car" | "swerve";

export type Obstacle = {
  id: number;
  kind: ObstacleKind;
  lane: number;
  x: number; // centre
  y: number; // top
  w: number;
  h: number;
  tint: number; // paint variant for cars
  /** swerve cars: lane they move into and the y where they start */
  toLane?: number;
  swerveAt?: number;
};

export type GameEvent =
  | { type: "speedup"; speed: number }
  | { type: "level"; level: number; discount: Discount }
  | { type: "crash" };

export type State = {
  t: number;
  dist: number;
  score: number;
  speed: number;
  level: number;
  lane: number;
  carX: number;
  queue: number[]; // pending lane moves (−1 / +1)
  obstacles: Obstacle[];
  rowIn: number; // seconds until next obstacle row
  nextSpeedup: number;
  over: boolean;
  seed: number;
  nextId: number;
};

export const laneX = (lane: number) => ROAD_X + LANE_W * lane + LANE_W / 2;

export function createState(seed = Date.now() % 2147483647 || 1): State {
  return {
    t: 0,
    dist: 0,
    score: 0,
    speed: BASE_SPEED,
    level: 0,
    lane: 1,
    carX: laneX(1),
    queue: [],
    obstacles: [],
    rowIn: 1.2,
    nextSpeedup: SPEEDUP_EVERY,
    over: false,
    seed: seed % 2147483647 || 1,
    nextId: 1,
  };
}

function rnd(s: State): number {
  s.seed = (s.seed * 16807) % 2147483647;
  return (s.seed - 1) / 2147483646;
}

export function steer(s: State, dir: -1 | 1) {
  if (s.over || s.queue.length >= 2) return;
  s.queue.push(dir);
}

const SIZES: Record<ObstacleKind, [number, number]> = {
  cone: [34, 34],
  pothole: [56, 40],
  car: [CAR_W, CAR_H],
  swerve: [CAR_W, CAR_H],
};

function spawn(s: State, kind: ObstacleKind, lane: number, yOffset = 0): Obstacle {
  const [w, h] = SIZES[kind];
  const o: Obstacle = {
    id: s.nextId++,
    kind,
    lane,
    x: laneX(lane),
    y: SPAWN_Y - h - yOffset,
    w,
    h,
    tint: Math.floor(rnd(s) * 4),
  };
  s.obstacles.push(o);
  return o;
}

function pickKind(s: State): ObstacleKind {
  const r = rnd(s);
  return r < 0.4 ? "cone" : r < 0.65 ? "pothole" : "car";
}

function spawnRow(s: State, yOffset = 0) {
  const tune = TUNING[s.level];
  const lanes = [0, 1, 2];
  // shuffle
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
  }
  const blocked = rnd(s) < tune.double ? 2 : 1;
  if (blocked === 1 && rnd(s) < tune.swerve) {
    // a car that signals, then cuts into the next lane; the row keeps two free lanes either way
    const lane = lanes[0];
    const to = lane === 0 ? 1 : lane === 2 ? 1 : rnd(s) < 0.5 ? 0 : 2;
    const o = spawn(s, "swerve", lane, yOffset);
    o.toLane = to;
    o.swerveAt = H * (0.18 + rnd(s) * 0.14);
    return;
  }
  for (let i = 0; i < blocked; i++) spawn(s, pickKind(s), lanes[i], yOffset);
}

const hit = (s: State, o: Obstacle) => {
  const pad = o.kind === "cone" ? 7 : 6;
  const cx = s.carX - CAR_W / 2 + 4;
  const cw = CAR_W - 8;
  return (
    cx < o.x + o.w / 2 - pad &&
    cx + cw > o.x - o.w / 2 + pad &&
    CAR_Y + 6 < o.y + o.h - pad &&
    CAR_Y + CAR_H - 6 > o.y + pad
  );
};

/**
 * Advance the game by dt seconds. `obstacles: false` runs only the clock and
 * speed schedule (used for the server's plausibility bound).
 */
export function step(s: State, dt: number, opts: { obstacles?: boolean } = {}): GameEvent[] {
  if (s.over) return [];
  const events: GameEvent[] = [];
  const withObstacles = opts.obstacles !== false;

  s.t += dt;
  if (s.t >= s.nextSpeedup) {
    s.nextSpeedup += SPEEDUP_EVERY;
    s.speed *= TUNING[s.level].step;
    events.push({ type: "speedup", speed: s.speed });
  }

  const dy = s.speed * dt;
  s.dist += dy;
  s.score = s.dist / PX_PER_POINT;

  const lvl = levelFor(s.score);
  if (lvl > s.level) {
    s.level = lvl;
    s.speed *= LEVEL_JUMP;
    events.push({ type: "level", level: lvl, discount: LEVELS[lvl].discount as Discount });
  }

  if (!withObstacles) return events;

  // steering: one lane at a time, buffered
  if (s.queue.length && Math.abs(s.carX - laneX(s.lane)) < 0.5) {
    const dir = s.queue.shift()!;
    s.lane = Math.min(LANES - 1, Math.max(0, s.lane + dir));
  }
  const target = laneX(s.lane);
  const dx = target - s.carX;
  const move = STEER_SPEED * dt;
  s.carX = Math.abs(dx) <= move ? target : s.carX + Math.sign(dx) * move;

  for (const o of s.obstacles) {
    o.y += dy;
    if (o.kind === "swerve" && o.toLane !== undefined && o.y > o.swerveAt!) {
      const tx = laneX(o.toLane);
      const step = 260 * dt;
      o.x = Math.abs(tx - o.x) <= step ? tx : o.x + Math.sign(tx - o.x) * step;
      if (o.x === tx) o.lane = o.toLane;
    }
  }
  s.obstacles = s.obstacles.filter((o) => o.y < H + 40);

  s.rowIn -= dt;
  if (s.rowIn <= 0) {
    const tune = TUNING[s.level];
    spawnRow(s);
    let extra = 0;
    // burst: a second row right behind the first, still at least 0.45 s apart
    if (tune.burst && rnd(s) < tune.burst) {
      extra = Math.max(0.45, tune.gap * 0.6);
      spawnRow(s, extra * s.speed);
    }
    s.rowIn = extra + tune.gap * (0.85 + rnd(s) * 0.3);
  }

  if (s.obstacles.some((o) => hit(s, o))) {
    s.over = true;
    events.push({ type: "crash" });
  }
  return events;
}

/** Highest score reachable in `seconds` of driving (perfect play). Server-side sanity bound. */
export function maxScoreAt(seconds: number): number {
  const s = createState(1);
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) step(s, dt, { obstacles: false });
  return s.score;
}

/** Seconds of perfect driving needed to reach `score`. */
export function secondsFor(score: number): number {
  const s = createState(1);
  const dt = 1 / 60;
  while (s.score < score && s.t < 3600) step(s, dt, { obstacles: false });
  return s.t;
}
