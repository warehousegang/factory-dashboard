import { describe, expect, it } from "vitest";
import { COURSE } from "./course";
import { BALL_R, simulateShot } from "./physics";
import { validateHole } from "./validate";

describe("COURSE", () => {
  it("has no problems in any hole", () => {
    COURSE.forEach((h, i) => expect(validateHole(h, COURSE[i - 1])).toEqual([]));
  });
  it("numbers holes in order, all 360x600", () => {
    COURSE.forEach((h, i) => {
      expect(h.number).toBe(i + 1);
      expect([h.width, h.height]).toEqual([360, 600]);
    });
  });
  it("has the first two holes", () => {
    expect(COURSE.slice(0, 2).map((h) => [h.name, h.par])).toEqual([
      ["The Runway", 2],
      ["The Dogleg", 3],
    ]);
    expect(COURSE[0].walls).toEqual([]);
  });
  it("Hole 2 has no straight-line sink", () => {
    const hole = COURSE[1];
    const touches = (p: { x: number; y: number }) =>
      hole.walls.some((w) => {
        const dx = w.b.x - w.a.x;
        const dy = w.b.y - w.a.y;
        const t = Math.max(0, Math.min(1, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(p.x - (w.a.x + t * dx), p.y - (w.a.y + t * dy)) <= BALL_R + 1;
      });
    const direct: string[] = [];
    for (let i = 0; i <= 14; i++) {
      const power = 0.3 + i * 0.05;
      for (let angle = 0; angle < 360; angle += 2) {
        const r = simulateShot(hole, hole.tee, { angle, power });
        if (r.sunk && !r.path.some(touches)) direct.push(angle + "@" + power);
      }
    }
    expect(direct).toEqual([]);
  });
});
