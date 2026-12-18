import { describe, expect, it } from "vitest";
import type { Hole, ShotResult } from "@/lib/golf/types";
import { initialState, reduce, statusText } from "./game";

const hole = (n: number, par: number): Hole => ({
  number: n,
  name: `H${n}`,
  par,
  width: 360,
  height: 600,
  tee: { x: 100 + n, y: 540 },
  cup: { x: 180, y: 60 },
  walls: [],
  solution: [],
  builtBy: "FAC-1",
  builtOn: "2026-12-17",
});
const course = [hole(1, 2), hole(2, 3), hole(3, 3)];
const sunk: ShotResult = { path: [], end: { x: 180, y: 60 }, sunk: true, steps: 5 };
const stopped: ShotResult = { path: [], end: { x: 50, y: 200 }, sunk: false, steps: 5 };

describe("goto", () => {
  it("jumps to any hole from its tee with stroke 0", () => {
    const mid = reduce(reduce(initialState(course), { type: "shoot", result: stopped }), { type: "settle" });
    const s = reduce(mid, { type: "goto", holeIndex: 2 });
    expect(s.holeIndex).toBe(2);
    expect(s.stroke).toBe(0);
    expect(s.phase).toBe("aiming");
    expect(s.ball).toEqual(course[2].tee);
  });
  it("is ignored while the ball is rolling", () => {
    const rolling = reduce(initialState(course), { type: "shoot", result: stopped });
    expect(reduce(rolling, { type: "goto", holeIndex: 1 })).toBe(rolling);
  });
  it("is ignored for a hole that doesn't exist", () => {
    const s = initialState(course);
    expect(reduce(s, { type: "goto", holeIndex: 3 })).toBe(s);
    expect(reduce(s, { type: "goto", holeIndex: -1 })).toBe(s);
    expect(reduce(s, { type: "goto", holeIndex: 0.5 })).toBe(s);
  });
  it("keeps the scores of holes already finished", () => {
    const done = reduce(reduce(initialState(course), { type: "shoot", result: sunk }), { type: "settle" });
    const s = reduce(done, { type: "goto", holeIndex: 2 });
    expect(s.scores).toEqual([1, null, null]);
  });
  it("skipping ahead and finishing the last hole doesn't end the round", () => {
    let s = reduce(initialState(course), { type: "goto", holeIndex: 2 });
    s = reduce(reduce(s, { type: "shoot", result: sunk }), { type: "settle" });
    expect(s.phase).toBe("holed");
    expect(statusText(s)).not.toContain("Course complete");
    // Next goes to the first hole still without a score, wrapping around.
    s = reduce(s, { type: "next" });
    expect(s.holeIndex).toBe(0);
    expect(s.scores).toEqual([null, null, 1]);
  });
  it("replaying a hole overwrites its score instead of counting it twice", () => {
    const play = (st: ReturnType<typeof initialState>, strokes: number) => {
      for (let i = 1; i < strokes; i++) st = reduce(reduce(st, { type: "shoot", result: stopped }), { type: "settle" });
      return reduce(reduce(st, { type: "shoot", result: sunk }), { type: "settle" });
    };
    let s = play(initialState(course), 3);
    s = play(reduce(s, { type: "goto", holeIndex: 0 }), 2);
    expect(s.scores).toEqual([2, null, null]);
  });
  it("finishes only when every hole has a score, and totals each hole once", () => {
    const play = (st: ReturnType<typeof initialState>) => reduce(reduce(st, { type: "shoot", result: sunk }), { type: "settle" });
    let s = play(initialState(course));
    s = play(reduce(s, { type: "goto", holeIndex: 2 }));
    expect(s.phase).toBe("holed");
    s = play(reduce(s, { type: "next" }));
    expect(s.phase).toBe("finished");
    expect(statusText(s)).toContain("3 strokes, par 8");
  });
});
