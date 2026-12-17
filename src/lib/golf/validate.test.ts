import { describe, expect, it } from "vitest";
import { COURSE } from "./course";
import type { Hole } from "./types";
import { validateHole } from "./validate";

const base = (): Hole => structuredClone(COURSE[0]);
const has = (h: Hole, text: string, prev?: Hole) =>
  validateHole(h, prev).some((p) => p.toLowerCase().includes(text));

describe("validateHole", () => {
  it("accepts every hole in the course", () => {
    COURSE.forEach((h, i) => expect(validateHole(h, COURSE[i - 1])).toEqual([]));
  });
  it("catches a wrong hole number", () => {
    expect(has({ ...base(), number: 3 }, "number", undefined)).toBe(true);
    expect(has({ ...base(), number: 5 }, "number", COURSE[0])).toBe(true);
  });
  it("catches a tee outside the course or near a wall", () => {
    expect(has({ ...base(), tee: { x: -5, y: 10 } }, "tee")).toBe(true);
    expect(has({ ...base(), tee: { x: 180, y: 595 } }, "tee")).toBe(true);
  });
  it("catches a cup outside the course or near an inner wall", () => {
    expect(has({ ...base(), cup: { x: 400, y: 10 } }, "cup")).toBe(true);
    const h = { ...base(), walls: [{ a: { x: 100, y: 60 }, b: { x: 250, y: 60 } }] };
    expect(has(h, "cup")).toBe(true);
  });
  it("catches a bad par", () => {
    expect(has({ ...base(), par: 1 }, "par")).toBe(true);
    expect(has({ ...base(), par: 7 }, "par")).toBe(true);
  });
  it("catches a bad solution length", () => {
    expect(has({ ...base(), solution: [] }, "solution")).toBe(true);
    const s = base().solution[0];
    expect(has({ ...base(), solution: [s, s, s] }, "solution")).toBe(true);
  });
  it("catches a solution that does not sink", () => {
    expect(has({ ...base(), solution: [{ angle: 0, power: 0.1 }] }, "sink")).toBe(true);
  });
  it("catches a bad builtBy", () => {
    expect(has({ ...base(), builtBy: "ticket-1" }, "builtby")).toBe(true);
  });
  it("catches a bad builtOn", () => {
    expect(has({ ...base(), builtOn: "2026-02-30" }, "builton")).toBe(true);
    expect(has({ ...base(), builtOn: "yesterday" }, "builton")).toBe(true);
  });
});
