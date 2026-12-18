import { it } from "vitest";
import { simulateShot } from "./physics";

it("p", () => {
  const hole = {
    number: 4,
    name: "x",
    par: 4,
    width: 360,
    height: 600,
    tee: { x: 60, y: 540 },
    cup: { x: 300, y: 80 },
    walls: [
      { a: { x: 0, y: 400 }, b: { x: 260, y: 400 } },
      { a: { x: 100, y: 220 }, b: { x: 360, y: 220 } },
    ],
    solution: [],
    builtBy: "FAC-121",
    builtOn: "2026-12-18",
  };
  const r1 = simulateShot(hole, hole.tee, { angle: 328, power: 0.85 });
  console.log("R1", JSON.stringify(r1.end), JSON.stringify(r1.hits));
  const r2 = simulateShot(hole, r1.end, { angle: 200, power: 1 });
  console.log("R2", r2.sunk, JSON.stringify(r2.hits));
});
