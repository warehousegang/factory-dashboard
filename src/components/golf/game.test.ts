import { describe, expect, it } from "vitest";
import type { Hole, ShotResult } from "@/lib/golf/types";
import { initialState, reduce, scoreName, statusText } from "./game";

const hole = (n: number, par: number): Hole => ({
  number: n,
  name: `H${n}`,
  par,
  width: 360,
  height: 600,
  tee: { x: 10 * n, y: 500 },
  cup: { x: 180, y: 60 },
  walls: [],
  solution: [],
  builtBy: "t",
  builtOn: "2026-01-01",
});
const course = [hole(1, 2), hole(2, 3)];
const stopped: ShotResult = { path: [], end: { x: 50, y: 200 }, sunk: false, steps: 5 };
const sunk: ShotResult = { path: [], end: { x: 180, y: 60 }, sunk: true, steps: 5 };
const shot = (s: ReturnType<typeof initialState>, r: ShotResult) =>
  reduce(reduce(s, { type: "shoot", result: r }), { type: "settle" });

describe("game reducer", () => {
  it("starts at hole 1 stroke 0", () => {
    const s = initialState(course);
    expect(s.holeIndex).toBe(0);
    expect(s.stroke).toBe(0);
    expect(s.ball).toEqual({ x: 10, y: 500 });
    expect(statusText(s)).toBe("Hole 1 · Par 2 · Stroke 0");
  });

  it("aim clamps power and wraps angle", () => {
    let s = reduce(initialState(course), { type: "aim", angle: -10, power: 3 });
    expect(s.angle).toBe(350);
    expect(s.power).toBe(1);
    s = reduce(s, { type: "aim", angle: 370, power: -1 });
    expect(s.angle).toBe(10);
    expect(s.power).toBe(0);
  });

  it("a stopped shot adds a stroke and moves the ball", () => {
    const s = reduce(initialState(course), { type: "shoot", result: stopped });
    expect(s.stroke).toBe(1);
    expect(s.ball).toEqual(stopped.end);
    expect(statusText(s)).toBe("Hole 1 · Par 2 · Stroke 1");
  });

  it("ignores shoot while rolling", () => {
    const s = reduce(initialState(course), { type: "shoot", result: stopped });
    expect(s.rolling).toBe(true);
    expect(reduce(s, { type: "shoot", result: stopped })).toBe(s);
    expect(reduce(s, { type: "settle" }).rolling).toBe(false);
  });

  it("sinking on stroke 1 is a hole in one", () => {
    const s = shot(initialState(course), sunk);
    expect(statusText(s)).toBe("Holed in 1. Hole in one!");
  });

  it("next moves to hole 2 at its tee", () => {
    const s = reduce(shot(initialState(course), sunk), { type: "next" });
    expect(s.holeIndex).toBe(1);
    expect(s.stroke).toBe(0);
    expect(s.ball).toEqual({ x: 20, y: 500 });
    expect(statusText(s)).toBe("Hole 2 · Par 3 · Stroke 0");
  });

  it("next does nothing mid-hole", () => {
    const s = initialState(course);
    expect(reduce(s, { type: "next" })).toBe(s);
  });

  it("finishes after the last hole and restarts", () => {
    let s = reduce(shot(initialState(course), sunk), { type: "next" });
    s = shot(shot(s, stopped), sunk);
    expect(s.phase).toBe("finished");
    expect(statusText(s)).toContain("3 strokes");
    expect(statusText(s)).toContain("par 5");
    expect(reduce(s, { type: "restart" })).toEqual(initialState(course));
  });

  it("picks up after 10 strokes", () => {
    let s = initialState(course);
    for (let i = 0; i < 10; i++) s = shot(s, stopped);
    expect(s.phase).toBe("pickedup");
    expect(statusText(s)).toContain("Picked up");
    expect(reduce(s, { type: "shoot", result: stopped })).toBe(s);
  });
});

describe("scoreName", () => {
  it("names every case", () => {
    expect(scoreName(1, 3)).toBe("Hole in one!");
    expect(scoreName(2, 3)).toBe("Birdie");
    expect(scoreName(3, 3)).toBe("Par");
    expect(scoreName(4, 3)).toBe("Bogey");
    expect(scoreName(5, 3)).toBe("Double bogey");
    expect(scoreName(7, 3)).toBe("+4");
  });
});
