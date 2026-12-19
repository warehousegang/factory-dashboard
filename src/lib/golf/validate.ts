import { BALL_R, inRect, simulateShot } from "./physics";
import type { Hole, Rect, Vec } from "./types";

function distToSegment(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const raw = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  const t = Math.max(0, Math.min(1, raw));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function checkPoint(label: string, p: Vec, hole: Hole, out: string[]): void {
  const min = 2 * BALL_R;
  const { width: w, height: h } = hole;
  if (!(p.x >= min && p.x <= w - min && p.y >= min && p.y <= h - min)) {
    out.push(`${label} is outside the course or within ${min} of the edge`);
    return;
  }
  if (hole.walls.some((wall) => distToSegment(p, wall.a, wall.b) < min)) {
    out.push(`${label} is within ${min} of an inner wall`);
  }
}

function checkRects(kind: "sand" | "water", rects: Rect[] | undefined, hole: Hole, out: string[]): void {
  (rects ?? []).forEach((r, i) => {
    if (!(r.w > 0 && r.h > 0)) out.push(`${kind}[${i}] has zero or negative size`);
    else if (r.x < 0 || r.y < 0 || r.x + r.w > hole.width || r.y + r.h > hole.height) {
      out.push(`${kind}[${i}] reaches outside the course`);
    }
    for (const [label, p] of [["tee", hole.tee], ["cup", hole.cup]] as const) {
      if (inRect(p, r)) out.push(`${label} is inside ${kind}`);
    }
  });
}

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * Returns a list of problems (empty means valid). `prev` is the hole before this
 * one in the course (omit for hole 1); numbers must run 1, 2, 3... with no gaps.
 */
export function validateHole(hole: Hole, prev?: Hole): string[] {
  const out: string[] = [];
  const expected = prev ? prev.number + 1 : 1;
  if (hole.number !== expected) out.push(`hole number is ${hole.number}, expected ${expected}`);

  checkPoint("tee", hole.tee, hole, out);
  checkPoint("cup", hole.cup, hole, out);
  checkRects("sand", hole.sand, hole, out);
  checkRects("water", hole.water, hole, out);

  if (!Number.isInteger(hole.par) || hole.par < 2 || hole.par > 6) {
    out.push(`par ${hole.par} must be 2 to 6`);
  }

  const shots = hole.solution.length;
  if (shots < 1 || shots > hole.par) {
    out.push(`solution has ${shots} shots, needs 1 to par (${hole.par})`);
  } else {
    let from = hole.tee;
    let sunk = false;
    for (const shot of hole.solution) {
      const r = simulateShot(hole, from, shot);
      from = r.end;
      sunk = r.sunk;
      if (sunk) break;
    }
    if (!sunk) out.push("solution does not sink the ball");
  }

  if (!/^FAC-\d+$/.test(hole.builtBy)) out.push(`builtBy "${hole.builtBy}" must look like FAC-<number>`);
  if (!isRealDate(hole.builtOn)) out.push(`builtOn "${hole.builtOn}" is not a real YYYY-MM-DD date`);
  return out;
}
