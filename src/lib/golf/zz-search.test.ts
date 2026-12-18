import { it } from "vitest";
import { simulateShot } from "./physics";
import { validateHole } from "./validate";
import { COURSE } from "./course";
import type { Hole, Shot, Vec } from "./types";

const hole: Hole = {
  number: 4,
  name: "The Zig-Zag",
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

it(
  "search",
  () => {
    let straight = 0;
    for (let a = 0; a <= 358; a += 2) {
      for (let i = 0; i <= 14; i++) {
        const p = 0.3 + i * 0.05;
        if (simulateShot(hole, hole.tee, { angle: a, power: p }).sunk) straight++;
      }
    }
    console.log("STRAIGHT SINKS", straight);
    type Node = { pos: Vec; shots: Shot[] };
    let layer: Node[] = [{ pos: hole.tee, shots: [] }];
    for (let depth = 1; depth <= 4; depth++) {
      const seen = new Set<string>();
      const next: Node[] = [];
      for (const n of layer) {
        for (let a = 0; a < 360; a += 2) {
          for (let i = 0; i <= 14; i++) {
            const shot = { angle: a, power: +(0.3 + i * 0.05).toFixed(2) };
            const r = simulateShot(hole, n.pos, shot);
            if (r.sunk) {
              const sol = [...n.shots, shot];
              console.log("SOLUTION", depth, JSON.stringify(sol), validateHole({ ...hole, solution: sol }, COURSE[2]));
              return;
            }
            const k = `${Math.round(r.end.x / 12)},${Math.round(r.end.y / 12)}`;
            if (!seen.has(k)) {
              seen.add(k);
              next.push({ pos: r.end, shots: [...n.shots, shot] });
            }
          }
        }
      }
      console.log("depth", depth, "nodes", next.length);
      layer = next;
    }
  },
  600000,
);
