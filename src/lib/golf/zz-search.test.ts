import { it } from "vitest";
import { simulateShot } from "./physics";
import type { Hole } from "./types";

const hole: Hole = {
  number: 5, name: "The Funnel", par: 3, width: 360, height: 600,
  tee: { x: 180, y: 540 }, cup: { x: 180, y: 150 },
  walls: [
    { a: { x: 40, y: 260 }, b: { x: 165, y: 380 } },
    { a: { x: 320, y: 260 }, b: { x: 195, y: 380 } },
    { a: { x: 140, y: 90 }, b: { x: 220, y: 90 } },
  ],
  solution: [], builtBy: "FAC-122", builtOn: "2026-12-19",
};
it("search", () => {
  const one: string[] = [];
  for (let a = 260; a <= 280; a += 0.5)
    for (let p = 0.3; p <= 1; p += 0.01) {
      const r1 = simulateShot(hole, hole.tee, { angle: a, power: p });
      if (r1.sunk) one.push(`1shot ${a} ${p.toFixed(2)}`);
    }
  console.log(one.slice(0, 20).join("\n") || "no 1-shot");
  const two: string[] = [];
  for (let a = 268; a <= 272; a += 0.5)
    for (let p = 0.2; p <= 1; p += 0.02) {
      const r1 = simulateShot(hole, hole.tee, { angle: a, power: p });
      if (r1.sunk) continue;
      for (let a2 = 250; a2 <= 290; a2 += 1)
        for (let p2 = 0.1; p2 <= 1; p2 += 0.05) {
          const r2 = simulateShot(hole, r1.end, { angle: a2, power: p2 });
          if (r2.sunk) two.push(`${a} ${p.toFixed(2)} end=${r1.end.x.toFixed(0)},${r1.end.y.toFixed(0)} -> ${a2} ${p2.toFixed(2)}`);
        }
    }
  console.log(two.slice(0, 20).join("\n") || "no 2-shot");
});
