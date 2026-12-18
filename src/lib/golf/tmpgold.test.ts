import { it } from "vitest";
import { simulateShot } from "./physics";
it("gold", () => {
  const hole = {
    number: 1, name: "T", par: 3, width: 600, height: 300, tee: { x: 60, y: 150 }, cup: { x: 520, y: 60 },
    walls: [{ a: { x: 300, y: 80 }, b: { x: 300, y: 220 } }], solution: [], builtBy: "t", builtOn: "2026-01-01",
  };
  const out = [];
  for (let i = 0; i < 20; i++) {
    const r = simulateShot(hole, hole.tee, { angle: i * 18 + 7, power: 0.15 + ((i * 37) % 85) / 100 });
    out.push([r.end.x.toFixed(6), r.end.y.toFixed(6), r.sunk, r.steps, r.path.length, r.path.reduce((s, p) => s + p.x * 3 + p.y, 0).toFixed(6)]);
  }
  console.log("GOLD" + JSON.stringify(out));
});
