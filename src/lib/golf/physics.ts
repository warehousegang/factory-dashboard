import type { Hole, Rect, Shot, ShotResult, Vec, Wall } from "./types";

export const BALL_R = 6;
export const CUP_R = 9;
export const MAX_SPEED = 900;
export const DT = 1 / 120;
export const MAX_STEPS = 12000;
export const CAPTURE_SPEED = 380;
export const STOP_SPEED = 4;

const DECAY = Math.exp(-1.2 * DT);
const FRICTION = 40 * DT;
const KEEP = 0.8;
const SAND_DECAY = Math.exp(-4 * DT);
const SAND_FRICTION = 260 * DT;
const PATH_EVERY = 4;

export function inRect(p: Vec, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function edges(hole: Hole): Wall[] {
  const { width: w, height: h } = hole;
  return [
    { a: { x: 0, y: 0 }, b: { x: w, y: 0 } },
    { a: { x: w, y: 0 }, b: { x: w, y: h } },
    { a: { x: w, y: h }, b: { x: 0, y: h } },
    { a: { x: 0, y: h }, b: { x: 0, y: 0 } },
  ];
}

/** Push the ball out of a wall and bounce its velocity. */
function collide(pos: Vec, vel: Vec, wall: Wall, onBounce?: (speed: number) => void): void {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len2 = dx * dx + dy * dy;
  const raw = len2 === 0 ? 0 : ((pos.x - wall.a.x) * dx + (pos.y - wall.a.y) * dy) / len2;
  const t = Math.max(0, Math.min(1, raw));
  const cx = wall.a.x + t * dx;
  const cy = wall.a.y + t * dy;
  let nx = pos.x - cx;
  let ny = pos.y - cy;
  const dist = Math.hypot(nx, ny);
  if (dist >= BALL_R) return;
  if (dist > 1e-9) {
    nx /= dist;
    ny /= dist;
  } else {
    // Centre exactly on the segment: use the segment normal facing against the velocity.
    const len = Math.sqrt(len2) || 1;
    nx = -dy / len;
    ny = dx / len;
    if (nx * vel.x + ny * vel.y > 0) {
      nx = -nx;
      ny = -ny;
    }
  }
  pos.x = cx + nx * BALL_R;
  pos.y = cy + ny * BALL_R;
  const dot = vel.x * nx + vel.y * ny;
  if (dot < 0) {
    onBounce?.(Math.hypot(vel.x, vel.y));
    vel.x = (vel.x - 2 * dot * nx) * KEEP;
    vel.y = (vel.y - 2 * dot * ny) * KEEP;
  }
}

export function simulateShot(hole: Hole, start: Vec, shot: Shot): ShotResult {
  const walls = [...edges(hole), ...hole.walls];
  const rad = (shot.angle * Math.PI) / 180;
  const speed0 = Math.max(0, Math.min(1, shot.power)) * MAX_SPEED;
  const pos = { x: start.x, y: start.y };
  const vel = { x: Math.cos(rad) * speed0, y: Math.sin(rad) * speed0 };
  const path: Vec[] = [{ ...pos }];
  let steps = 0;
  let sunk = false;
  let splash = false;
  const hits: NonNullable<ShotResult["hits"]> = [];
  const onBounce = (speed: number) => hits.push({ step: steps, pos: { x: pos.x, y: pos.y }, speed });

  while (steps < MAX_STEPS) {
    const speed = Math.hypot(vel.x, vel.y);
    if (speed < STOP_SPEED) break;
    const inSand = hole.sand?.some((r) => inRect(pos, r)) ?? false;
    const k = Math.max(0, inSand ? speed * SAND_DECAY - SAND_FRICTION : speed * DECAY - FRICTION) / speed;
    vel.x *= k;
    vel.y *= k;

    // Sub-move so the ball never travels more than BALL_R / 2 between wall checks.
    const n = Math.max(1, Math.ceil((Math.hypot(vel.x, vel.y) * DT) / (BALL_R / 2)));
    for (let i = 0; i < n; i++) {
      pos.x += (vel.x * DT) / n;
      pos.y += (vel.y * DT) / n;
      for (const wall of walls) collide(pos, vel, wall, onBounce);
      // Hard guarantee: never outside the course.
      pos.x = Math.max(BALL_R, Math.min(hole.width - BALL_R, pos.x));
      pos.y = Math.max(BALL_R, Math.min(hole.height - BALL_R, pos.y));
      if (hole.water?.some((r) => inRect(pos, r))) {
        splash = true;
        break;
      }
    }
    steps++;
    if (splash) break;

    const nearCup = Math.hypot(pos.x - hole.cup.x, pos.y - hole.cup.y) < CUP_R;
    if (nearCup && Math.hypot(vel.x, vel.y) < CAPTURE_SPEED) {
      sunk = true;
      break;
    }
    if (steps % PATH_EVERY === 0) path.push({ x: pos.x, y: pos.y });
  }

  if (splash) {
    path.push({ x: pos.x, y: pos.y });
    return { path, end: { ...start }, sunk: false, steps, hits, splash: true };
  }

  const end = sunk ? { x: hole.cup.x, y: hole.cup.y } : { x: pos.x, y: pos.y };
  path.push({ ...end });
  return { path, end, sunk, steps, hits };
}
