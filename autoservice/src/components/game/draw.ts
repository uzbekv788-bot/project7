import {
  CAR_H,
  CAR_W,
  CAR_Y,
  H,
  LANES,
  LANE_W,
  ROAD_X,
  W,
  laneX,
  type Obstacle,
  type State,
} from "@/lib/game/engine";

const C = {
  verge: "#0b0f17",
  road: "#131924",
  dash: "#2b3445",
  edge: "#3a4558",
  led: "#2a5ff0",
  player: "#2a5ff0",
  playerRoof: "#7fa5ff",
  glass: "#0c1220",
  cone: "#ff7a29",
  hole: "#05070b",
  amber: "#ffb340",
  tail: "#ff4a4a",
};
const PAINT = ["#d9dde4", "#8b93a1", "#2a2e36", "#b33a3a"];

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawRoad(ctx: CanvasRenderingContext2D, s: State) {
  ctx.fillStyle = C.verge;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.road;
  ctx.fillRect(ROAD_X - 6, 0, LANES * LANE_W + 12, H);

  const off = s.dist % 64;
  // edge lines
  ctx.fillStyle = C.edge;
  ctx.fillRect(ROAD_X - 4, 0, 3, H);
  ctx.fillRect(ROAD_X + LANES * LANE_W + 1, 0, 3, H);
  // lane dashes
  ctx.fillStyle = C.dash;
  for (let l = 1; l < LANES; l++) {
    const x = ROAD_X + l * LANE_W - 1.5;
    for (let y = -64 + off; y < H; y += 64) ctx.fillRect(x, y, 3, 30);
  }
  // roadside LED posts, like the bay lights in the hero film
  const postOff = s.dist % 120;
  for (let y = -120 + postOff; y < H; y += 120) {
    for (const x of [ROAD_X - 22, ROAD_X + LANES * LANE_W + 22]) {
      ctx.fillStyle = "#1a2130";
      ctx.fillRect(x - 3, y, 6, 14);
      ctx.fillStyle = C.led;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x - 2, y + 2, 4, 4);
      ctx.globalAlpha = 1;
    }
  }
  // speed streaks once the road gets fast
  if (s.speed > 600) {
    const a = Math.min(0.35, (s.speed - 600) / 2400);
    ctx.strokeStyle = `rgba(127,165,255,${a})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const x = (i * 47 + 13) % W;
      if (x > ROAD_X - 8 && x < ROAD_X + LANES * LANE_W + 8) continue;
      const y = ((s.dist * 1.6 + i * 97) % (H + 120)) - 120;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 60 + s.speed / 30);
      ctx.stroke();
    }
  }
}

function drawCarBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  paint: string,
  roof: string,
  facingUp: boolean,
) {
  const l = x - CAR_W / 2;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,.45)";
  rr(ctx, l + 3, y + 5, CAR_W, CAR_H, 9);
  ctx.fill();
  // body
  ctx.fillStyle = paint;
  rr(ctx, l, y, CAR_W, CAR_H, 9);
  ctx.fill();
  // glass + roof
  ctx.fillStyle = C.glass;
  rr(ctx, l + 6, y + (facingUp ? 14 : 30), CAR_W - 12, 13, 4);
  ctx.fill();
  rr(ctx, l + 6, y + (facingUp ? 52 : 12), CAR_W - 12, 9, 3);
  ctx.fill();
  ctx.fillStyle = roof;
  rr(ctx, l + 7, y + 28, CAR_W - 14, 22, 3);
  ctx.fill();
}

function drawPlayer(ctx: CanvasRenderingContext2D, s: State, t: number) {
  const x = s.carX;
  // headlight cones
  const g = ctx.createLinearGradient(0, CAR_Y - 150, 0, CAR_Y);
  g.addColorStop(0, "rgba(200,215,255,0)");
  g.addColorStop(1, "rgba(200,215,255,.22)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 16, CAR_Y + 2);
  ctx.lineTo(x - 40, CAR_Y - 150);
  ctx.lineTo(x + 40, CAR_Y - 150);
  ctx.lineTo(x + 16, CAR_Y + 2);
  ctx.closePath();
  ctx.fill();

  const tilt = (laneX(s.lane) - x) / LANE_W; // lean into the lane change
  ctx.save();
  ctx.translate(x, CAR_Y + CAR_H / 2);
  ctx.rotate(-tilt * 0.18);
  ctx.translate(-x, -(CAR_Y + CAR_H / 2));
  drawCarBody(ctx, x, CAR_Y, C.player, C.playerRoof, true);
  ctx.fillStyle = "#eaf0ff";
  ctx.fillRect(x - CAR_W / 2 + 4, CAR_Y + 2, 9, 4);
  ctx.fillRect(x + CAR_W / 2 - 13, CAR_Y + 2, 9, 4);
  ctx.fillStyle = C.tail;
  ctx.fillRect(x - CAR_W / 2 + 4, CAR_Y + CAR_H - 5, 8, 3);
  ctx.fillRect(x + CAR_W / 2 - 12, CAR_Y + CAR_H - 5, 8, 3);
  // stripe
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.fillRect(x - 2, CAR_Y + 4, 4, CAR_H - 8);
  ctx.restore();
  void t;
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, t: number) {
  if (o.kind === "cone") {
    const cx = o.x;
    const cy = o.y + o.h / 2;
    ctx.fillStyle = "#1c1f26";
    rr(ctx, cx - 16, cy - 16, 32, 32, 4);
    ctx.fill();
    ctx.fillStyle = C.cone;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.cone;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (o.kind === "pothole") {
    const cx = o.x;
    const cy = o.y + o.h / 2;
    ctx.fillStyle = "#222a37";
    ctx.beginPath();
    ctx.ellipse(cx, cy, o.w / 2 + 3, o.h / 2 + 3, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.hole;
    ctx.beginPath();
    ctx.ellipse(cx, cy, o.w / 2 - 2, o.h / 2 - 3, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b3445";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - o.w / 2 - 4, cy + 4);
    ctx.lineTo(cx - o.w / 2 - 12, cy + 10);
    ctx.moveTo(cx + o.w / 2 + 2, cy - 6);
    ctx.lineTo(cx + o.w / 2 + 10, cy - 12);
    ctx.stroke();
    return;
  }
  // cars ahead: we see their rear (bottom side)
  const paint = PAINT[o.tint % PAINT.length];
  drawCarBody(ctx, o.x, o.y, paint, paint === "#2a2e36" ? "#3a404c" : "#c3c8d1", false);
  ctx.fillStyle = C.tail;
  ctx.fillRect(o.x - CAR_W / 2 + 4, o.y + CAR_H - 6, 9, 4);
  ctx.fillRect(o.x + CAR_W / 2 - 13, o.y + CAR_H - 6, 9, 4);
  if (o.kind === "swerve" && o.toLane !== undefined && o.lane !== o.toLane) {
    // indicator blinks on the side it will cut to
    if (Math.floor(t * 6) % 2 === 0) {
      const side = o.toLane > o.lane ? 1 : -1;
      const ix = o.x + side * (CAR_W / 2 - 3);
      ctx.fillStyle = C.amber;
      ctx.shadowColor = C.amber;
      ctx.shadowBlur = 12;
      ctx.fillRect(ix - 4, o.y + 2, 8, 6);
      ctx.fillRect(ix - 4, o.y + CAR_H - 8, 8, 6);
      ctx.shadowBlur = 0;
    }
  }
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  s: State,
  t: number,
  fx: { shake: number; flash: number },
) {
  ctx.save();
  if (fx.shake > 0) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  }
  drawRoad(ctx, s);
  for (const o of s.obstacles) drawObstacle(ctx, o, t);
  drawPlayer(ctx, s, t);
  ctx.restore();
  if (fx.flash > 0) {
    ctx.fillStyle = `rgba(255,74,74,${fx.flash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
}
