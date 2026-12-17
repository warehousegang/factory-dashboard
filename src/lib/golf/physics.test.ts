import { describe, expect, it } from "vitest";
import { BALL_R, CUP_R, MAX_STEPS, simulateShot } from "./physics";
import type { Hole } from "./types";

function makeHole(over: Partial<Hole> = {}): Hole {
  return {
    number: 1,
    name: "Test",
    par: 2,
    width: 600,
    height: 200,
    tee: { x: 50, y: 100 },
    cup: { x: 550, y: 30 },
    walls: [],
    solution: [],
    builtBy: "test",
    builtOn: "2026-01-01",
    ...over,
  };
}

describe("simulateShot", () => {
  it("a soft straight shot stops short and in line with the tee", () => {
    const hole = makeHole();
    const r = simulateShot(hole, hole.tee, { angle: 0, power: 0.2 });
    expect(r.sunk).toBe(false);
    expect(r.end.y).toBeCloseTo(100, 6);
    expect(r.end.x).toBeGreaterThan(80);
    expect(r.end.x).toBeLessThan(400);
  });

  it("a shot straight at a wall comes back (x velocity flips)", () => {
    const hole = makeHole({ width: 300, cup: { x: 150, y: 30 } });
    const r = simulateShot(hole, { x: 100, y: 100 }, { angle: 0, power: 0.5 });
    const maxX = Math.max(...r.path.map((p) => p.x));
    // path is sampled every 4 steps, so allow for that resolution
    expect(maxX).toBeLessThanOrEqual(300 - BALL_R + 1e-6);
    expect(maxX).toBeGreaterThan(300 - BALL_R - 8);
    expect(r.end.x).toBeLessThan(maxX - 10);
    expect(r.end.y).toBeCloseTo(100, 6);
  });

  it("reflects off an interior wall segment", () => {
    const hole = makeHole({
      walls: [{ a: { x: 300, y: 0 }, b: { x: 300, y: 200 } }],
    });
    const r = simulateShot(hole, hole.tee, { angle: 0, power: 0.6 });
    expect(Math.max(...r.path.map((p) => p.x))).toBeLessThanOrEqual(300 - BALL_R + 1e-6);
    expect(r.end.x).toBeLessThan(300 - BALL_R);
  });

  it("a full-power shot cannot tunnel through a close interior wall", () => {
    const hole = makeHole({
      walls: [{ a: { x: 100, y: 0 }, b: { x: 100, y: 200 } }],
    });
    const r = simulateShot(hole, { x: 50, y: 100 }, { angle: 0, power: 1 });
    expect(Math.max(...r.path.map((p) => p.x))).toBeLessThanOrEqual(100 - BALL_R + 1e-6);
    expect(r.end.x).toBeLessThan(100 - BALL_R);
  });

  it("a slow ball rolling over the cup is sunk", () => {
    const hole = makeHole({ cup: { x: 110, y: 100 } });
    const r = simulateShot(hole, hole.tee, { angle: 0, power: 0.2 });
    expect(r.sunk).toBe(true);
    expect(r.end).toEqual(hole.cup);
    expect(r.path[r.path.length - 1]).toEqual(hole.cup);
  });

  it("a full-power ball over the cup lips out", () => {
    const hole = makeHole({ width: 2000, cup: { x: 200, y: 100 } });
    const r = simulateShot(hole, hole.tee, { angle: 0, power: 1 });
    expect(r.sunk).toBe(false);
    expect(r.end.x).toBeGreaterThan(200 + CUP_R);
  });

  it("the ball never leaves the course for 20 varied shots", () => {
    const hole = makeHole({
      walls: [{ a: { x: 200, y: 40 }, b: { x: 350, y: 160 } }],
    });
    for (let i = 0; i < 20; i++) {
      const r = simulateShot(hole, hole.tee, { angle: i * 18 + 7, power: 0.3 + (i % 7) * 0.1 });
      for (const p of [...r.path, r.end]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(hole.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(hole.height);
      }
    }
  });

  it("gives an identical result on a second run", () => {
    const hole = makeHole();
    const shot = { angle: 33, power: 0.8 };
    expect(simulateShot(hole, hole.tee, shot)).toEqual(simulateShot(hole, hole.tee, shot));
  });

  it("steps never exceeds MAX_STEPS", () => {
    const hole = makeHole({ width: 100, height: 100, cup: { x: 10, y: 10 } });
    for (const power of [0, 0.5, 1]) {
      const r = simulateShot(hole, { x: 50, y: 50 }, { angle: 45, power });
      expect(r.steps).toBeLessThanOrEqual(MAX_STEPS);
    }
  });
});
