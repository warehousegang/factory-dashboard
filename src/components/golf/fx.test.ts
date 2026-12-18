import { describe, expect, it } from "vitest";
import { createFx, SHAKE_MS } from "./fx";

const at = { x: 100, y: 100 };

describe("fx", () => {
  it("particles die and are removed", () => {
    const fx = createFx(1);
    fx.spark(at, 500);
    expect(fx.count()).toBeGreaterThanOrEqual(6);
    expect(fx.count()).toBeLessThanOrEqual(14);
    fx.update(5000);
    expect(fx.count()).toBe(0);
  });

  it("never holds more than 300 alive", () => {
    const fx = createFx(2);
    for (let i = 0; i < 10; i++) fx.confetti(at);
    for (let i = 0; i < 20; i++) fx.spark(at, 900);
    expect(fx.count()).toBe(300);
  });

  it("same seed gives the same particles", () => {
    const a = createFx(7);
    const b = createFx(7);
    const c = createFx(8);
    for (const f of [a, b, c]) {
      f.confetti(at);
      f.spark(at, 400);
      f.update(100);
    }
    expect(a.particles()).toEqual(b.particles());
    expect(a.particles()).not.toEqual(c.particles());
  });

  it("shake decays to 0 by 180 ms", () => {
    const fx = createFx(3);
    fx.spark(at, 900);
    const start = Math.hypot(fx.shakeOffset().x, fx.shakeOffset().y);
    expect(start).toBeLessThanOrEqual(4 * Math.SQRT2 + 1e-9);
    fx.update(SHAKE_MS);
    expect(fx.shakeOffset()).toEqual({ x: 0, y: 0 });
  });

  it("confetti falls: y grows over time", () => {
    const fx = createFx(4);
    fx.confetti(at);
    const mean = () => fx.particles().reduce((s, p) => s + p.y, 0) / fx.count();
    fx.update(400);
    const y1 = mean();
    fx.update(600);
    expect(mean()).toBeGreaterThan(y1);
    expect(fx.count()).toBe(80);
  });

  it("draws without throwing", () => {
    const fx = createFx(5);
    fx.confetti(at);
    const calls: string[] = [];
    const ctx = new Proxy({}, { get: (_t, k) => (typeof k === "string" ? (() => calls.push(k)) : undefined), set: () => true });
    fx.draw(ctx as unknown as CanvasRenderingContext2D);
    expect(calls.length).toBeGreaterThan(0);
  });
});
