import { it } from "vitest";
import { simulateShot } from "./physics";

const base = { number: 1, name: "", par: 2, width: 360, height: 600, tee: { x: 180, y: 540 }, cup: { x: 180, y: 60 }, walls: [], solution: [], builtBy: "FAC-116", builtOn: "2026-12-17" };

it("search", () => {
  const h1 = base as any;
  for (let p = 0.3; p <= 1.001; p += 0.02) {
    const r = simulateShot(h1, h1.tee, { angle: 270, power: p });
    console.log("H1", p.toFixed(2), r.sunk, JSON.stringify(r.end));
  }
  const h2 = { ...base, number: 2, par: 3, cup: { x: 60, y: 60 }, walls: [{ a: { x: 0, y: 300 }, b: { x: 240, y: 300 } }] } as any;
  let found = 0;
  for (let a1 = 200; a1 < 340 && found < 5; a1 += 1) {
    for (let p1 = 0.3; p1 <= 1 && found < 5; p1 += 0.05) {
      const r1 = simulateShot(h2, h2.tee, { angle: a1, power: p1 });
      if (r1.sunk) continue;
      for (let a2 = 0; a2 < 360 && found < 5; a2 += 1) {
        for (let p2 = 0.3; p2 <= 1; p2 += 0.05) {
          const r2 = simulateShot(h2, r1.end, { angle: a2, power: p2 });
          if (r2.sunk) {
            console.log("H2 two-shot", a1, p1.toFixed(2), a2, p2.toFixed(2), JSON.stringify(r1.end));
            found++;
            break;
          }
        }
      }
    }
  }
});
