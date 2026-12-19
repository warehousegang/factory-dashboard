import { describe, expect, it } from "vitest";
import { COURSE } from "./course";
import { simulateShot } from "./physics";
import type { Hole, Rect } from "./types";
import { validateHole } from "./validate";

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
    solution: [{ angle: -45, power: 0.5 }],
    builtBy: "FAC-130",
    builtOn: "2026-01-01",
    ...over,
  };
}

const sandMid: Rect = { x: 80, y: 60, w: 50, h: 80 };

describe("sand", () => {
  it("stops a soft shot sooner than open grass", () => {
    const shot = { angle: 0, power: 0.2 };
    const grass = simulateShot(makeHole(), { x: 50, y: 100 }, shot);
    const sand = simulateShot(makeHole({ sand: [sandMid] }), { x: 50, y: 100 }, shot);
    expect(grass.end.x).toBeGreaterThan(sandMid.x + sandMid.w);
    expect(sand.end.x).toBeLessThan(grass.end.x);
    expect(sand.end.x).toBeGreaterThan(sandMid.x);
    expect(sand.end.x).toBeLessThan(sandMid.x + sandMid.w);
  });

  it("lets a hard shot roll through and out", () => {
    const r = simulateShot(makeHole({ sand: [sandMid] }), { x: 50, y: 100 }, { angle: 0, power: 0.7 });
    expect(Math.max(...r.path.map((p) => p.x))).toBeGreaterThan(sandMid.x + sandMid.w + 50);
  });
});

describe("water", () => {
  it("sends the ball back to the start with a splash", () => {
    const water: Rect = { x: 200, y: 0, w: 50, h: 200 };
    const start = { x: 50, y: 100 };
    const r = simulateShot(makeHole({ water: [water] }), start, { angle: 0, power: 0.8 });
    expect(r.splash).toBe(true);
    expect(r.sunk).toBe(false);
    expect(r.end).toEqual(start);
    const last = r.path[r.path.length - 1];
    expect(last.x).toBeGreaterThanOrEqual(water.x);
    expect(last.x).toBeLessThan(water.x + 10);
  });
});

describe("no hazards", () => {
  it("undefined and [] give identical results on COURSE[0]", () => {
    const base = COURSE[0];
    const empty: Hole = { ...base, sand: [], water: [] };
    const none: Hole = { ...base, sand: undefined, water: undefined };
    for (let i = 0; i < 20; i++) {
      const shot = { angle: i * 17 - 90, power: 0.1 + (i % 10) * 0.09 };
      const a = simulateShot(none, base.tee, shot);
      const b = simulateShot(empty, base.tee, shot);
      expect(b).toEqual(a);
      expect(a.splash).toBeUndefined();
    }
  });
});

describe("validateHole hazards", () => {
  const hasMsg = (h: Hole, re: RegExp) => validateHole(h).some((m) => re.test(m));

  it("accepts a clean hazard hole", () => {
    const h: Hole = { ...COURSE[0], sand: [{ x: 20, y: 100, w: 50, h: 50 }], water: [{ x: 290, y: 100, w: 50, h: 50 }] };
    expect(validateHole(h)).toEqual([]);
  });
  it("catches tee in water", () => {
    expect(hasMsg(makeHole({ water: [{ x: 30, y: 80, w: 40, h: 40 }] }), /tee.*water/)).toBe(true);
  });
  it("catches cup in water", () => {
    expect(hasMsg(makeHole({ water: [{ x: 530, y: 10, w: 40, h: 40 }] }), /cup.*water/)).toBe(true);
  });
  it("catches tee in sand", () => {
    expect(hasMsg(makeHole({ sand: [{ x: 30, y: 80, w: 40, h: 40 }] }), /tee.*sand/)).toBe(true);
  });
  it("catches cup in sand", () => {
    expect(hasMsg(makeHole({ sand: [{ x: 530, y: 10, w: 40, h: 40 }] }), /cup.*sand/)).toBe(true);
  });
  it("catches zero or negative size", () => {
    expect(hasMsg(makeHole({ sand: [{ x: 200, y: 50, w: 0, h: 10 }] }), /size/)).toBe(true);
    expect(hasMsg(makeHole({ water: [{ x: 200, y: 50, w: 10, h: -5 }] }), /size/)).toBe(true);
  });
  it("catches a rect outside the course", () => {
    expect(hasMsg(makeHole({ sand: [{ x: 0, y: 0, w: 700, h: 200 }] }), /outside/)).toBe(true);
    expect(hasMsg(makeHole({ water: [{ x: -5, y: 10, w: 20, h: 20 }] }), /outside/)).toBe(true);
  });
});
