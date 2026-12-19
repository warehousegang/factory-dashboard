import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COURSE } from "@/lib/golf/course";
import type { Hole } from "@/lib/golf/types";
import { drawScene, type View } from "./art";

type Call = [string, ...unknown[]];

/** The same recording stub context as art.test.ts. */
function makeCtx(log: Call[]) {
  const target: Record<string, unknown> = {};
  const grad = () => ({ addColorStop: (...a: unknown[]) => void log.push(["addColorStop", ...a]) });
  return new Proxy(target, {
    get(t, prop: string) {
      if (prop in t) return t[prop];
      if (prop === "createRadialGradient" || prop === "createLinearGradient") {
        return (...a: unknown[]) => {
          log.push([prop, ...a]);
          return grad();
        };
      }
      return (...a: unknown[]) => {
        log.push([prop, ...(prop === "stroke" ? [t.strokeStyle] : prop === "drawImage" ? ["layer"] : a)]);
      };
    },
    set(t, prop: string, v) {
      t[prop] = v;
      log.push([`set:${prop}`, typeof v === "object" ? "[gradient]" : v]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const view: View = { ball: { x: 100, y: 200 }, ballScale: 1, aim: null, hint: false, reducedMotion: false };
let log: Call[];
const run = (h: Hole, v: Partial<View> = {}, t = 0) => {
  log = [];
  drawScene(makeCtx(log), structuredClone(h), { ...view, ...v }, t);
  return log;
};
const base = COURSE[0];
const SAND = { x: 200, y: 100, w: 100, h: 100 };
const WATER = { x: 400, y: 150, w: 120, h: 80 };
const hazardous: Hole = { ...base, sand: [SAND, { x: 50, y: 250, w: 60, h: 40 }], water: [WATER] };
const ripples = (calls: Call[]) => calls.filter((c) => c[0] === "quadraticCurveTo");

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx(log) }) });
});
afterEach(() => vi.unstubAllGlobals());

describe("hazard art", () => {
  it("draws a hole with sand and water without throwing", () => {
    expect(() => run({ ...base, sand: [SAND], water: [WATER] }, {}, 123)).not.toThrow();
  });

  it("fills the sand base colour once per sand rect", () => {
    const fills = run(hazardous).filter((c) => c[0] === "set:fillStyle" && c[1] === "#e9d8a6");
    expect(fills).toHaveLength(2);
  });

  it("draws water every frame, with a gradient and foam edge", () => {
    const h = { ...base, water: [WATER] };
    for (const t of [0, 16, 1500]) {
      const calls = run(h, {}, t);
      expect(calls.some((c) => c[0] === "addColorStop" && c[2] === "#1c7ed6")).toBe(true);
      expect(calls.some((c) => c[0] === "set:strokeStyle" && c[1] === "rgba(255,255,255,0.5)")).toBe(true);
    }
  });

  it("drifts the ripples with time, unless reduced motion", () => {
    const h = { ...base, water: [WATER] };
    const at = (t: number, reducedMotion = false) => ripples(run(h, { reducedMotion }, t));
    expect(at(0).length).toBeGreaterThanOrEqual(3);
    expect(at(0).length).toBeLessThanOrEqual(5);
    expect(at(1500)).not.toEqual(at(0));
    expect(at(1500, true)).toEqual(at(0, true));
  });

  it("draws water between the grass layer and the rest of the layers", () => {
    const calls = run({ ...base, water: [WATER] });
    const draws = calls.map((c, i) => (c[0] === "drawImage" ? i : -1)).filter((i) => i >= 0);
    const pond = calls.findIndex((c) => c[0] === "createLinearGradient");
    expect(draws).toHaveLength(2);
    expect(draws[0]).toBeLessThan(pond);
    expect(pond).toBeLessThan(draws[1]);
  });

  it("draws a hole without hazards exactly as before", () => {
    const plain = run(base, {}, 250).slice();
    expect(run({ ...base, sand: [], water: [] }, {}, 250)).toEqual(plain);
    expect(plain.filter((c) => c[0] === "drawImage")).toHaveLength(1);
    expect(plain.some((c) => c[0] === "createLinearGradient")).toBe(false);
  });
});
