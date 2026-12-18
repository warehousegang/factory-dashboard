import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COURSE } from "@/lib/golf/course";
import type { Hole } from "@/lib/golf/types";
import { drawScene, type View } from "./art";

type Call = [string, ...unknown[]];

/** A context stub that records every method call and every property set, in order. */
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

const view: View = { ball: { x: 100, y: 200 }, ballScale: 1, aim: null, hint: true, reducedMotion: false };
let log: Call[];
const fresh = (h: Hole): Hole => structuredClone(h); // the static layer is cached per hole object
const run = (h: Hole, v: Partial<View>, t = 0) => {
  log = [];
  drawScene(makeCtx(log), fresh(h), { ...view, ...v }, t);
  return log;
};

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx(log) }) });
});
afterEach(() => vi.unstubAllGlobals());

describe("drawScene", () => {
  it("runs for every hole in the course", () => {
    for (const h of COURSE) expect(() => run(h, {}, 123)).not.toThrow();
  });

  it("is deterministic", () => {
    const a = run(COURSE[0], {}, 250).slice();
    const b = run(COURSE[0], {}, 250).slice();
    expect(a.length).toBeGreaterThan(50);
    expect(b).toEqual(a);
  });

  it("strokes the rail body once per wall plus four edges", () => {
    for (const h of COURSE) {
      const bodies = run(h, {}).filter((c) => c[0] === "stroke" && c[1] === "#7a4b26");
      expect(bodies).toHaveLength(h.walls.length + 4);
    }
  });

  it("caches the static layer per hole", () => {
    const h = fresh(COURSE[0]);
    log = [];
    drawScene(makeCtx(log), h, view, 0);
    const first = log.length;
    log = [];
    drawScene(makeCtx(log), h, view, 0);
    expect(log.length).toBeLessThan(first / 2);
  });

  const flagTip = (calls: Call[]) => {
    const i = calls.findIndex((c) => c[0] === "set:fillStyle" && c[1] === "#fa5252");
    return calls.slice(i).find((c) => c[0] === "lineTo");
  };

  it("waves the flag over time", () => {
    expect(flagTip(run(COURSE[0], {}, 0))).not.toEqual(flagTip(run(COURSE[0], {}, 400)));
  });

  it("keeps the flag still under reduced motion", () => {
    const rm = { reducedMotion: true };
    expect(flagTip(run(COURSE[0], rm, 0))).toEqual(flagTip(run(COURSE[0], rm, 400)));
  });

  it("draws the aim arrow only when aiming", () => {
    const arrow = (c: Call[]) => c.some((x) => x[0] === "set:fillStyle" && x[1] === "#ff6b6b");
    expect(arrow(run(COURSE[0], { aim: { angle: 30, power: 0.9 } }))).toBe(true);
    expect(arrow(run(COURSE[0], { aim: null }))).toBe(false);
  });

  it("draws a cached frame in under 4 ms of JS time (no-op context)", () => {
    const noop = () => undefined;
    const grad = { addColorStop: noop };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, p: string) => (p in t ? t[p] : p.startsWith("create") ? () => grad : noop),
      set: (t, p: string, v) => ((t[p] = v), true),
    }) as unknown as CanvasRenderingContext2D;
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
    const v: View = { ...view, aim: { angle: 30, power: 0.9 } };
    const times: number[] = [];
    for (const h of COURSE) {
      const hole = fresh(h);
      drawScene(ctx, hole, v, 0); // builds the static layer
      for (let i = 0; i < 50; i++) {
        const s = performance.now();
        drawScene(ctx, hole, v, i * 16);
        times.push(performance.now() - s);
      }
    }
    times.sort((a, b) => a - b);
    const p95 = times[Math.floor(times.length * 0.95)];
    console.log(`frame JS time, ${times.length} frames: median ${times[times.length >> 1].toFixed(3)} ms, p95 ${p95.toFixed(3)} ms, max ${times[times.length - 1].toFixed(3)} ms`);
    expect(p95).toBeLessThan(4);
  });
});
