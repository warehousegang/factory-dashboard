import { it } from "vitest";
import { simulateShot, BALL_R } from "./physics";
import { validateHole } from "./validate";
import type { Hole, Shot } from "./types";

const hole: Hole = {
  number: 3,
  name: "The Bank Shot",
  par: 3,
  width: 360,
  height: 600,
  tee: { x: 180, y: 540 },
  cup: { x: 180, y: 230 },
  walls: [
    { a: { x: 70, y: 320 }, b: { x: 290, y: 320 } },
    { a: { x: 250, y: 120 }, b: { x: 330, y: 180 } },
  ],
  solution: [],
  builtBy: "FAC-120",
  builtOn: "2026-12-18",
};

it("search", { timeout: 600000 }, () => {
  const touches = (p: { x: number; y: number }) =>
    hole.walls.some((w) => {
      const dx = w.b.x - w.a.x;
      const dy = w.b.y - w.a.y;
      const t = Math.max(0, Math.min(1, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(p.x - (w.a.x + t * dx), p.y - (w.a.y + t * dy)) <= BALL_R + 1;
    });
  const direct: string[] = [];
  for (let i = 0; i <= 14; i++)
    for (let a = 0; a < 360; a += 2) {
      const r = simulateShot(hole, hole.tee, { angle: a, power: 0.3 + i * 0.05 });
      if (r.sunk && !r.path.some(touches)) direct.push(a + "@" + (0.3 + i * 0.05));
    }
  console.log("DIRECT", JSON.stringify(direct));

  const seen = new Set<string>();
  const found: Shot[][] = [];
  for (let i = 0; i <= 14 && found.length < 5; i++)
    for (let a = 0; a < 360; a += 2) {
      const s1 = { angle: a, power: +(0.3 + i * 0.05).toFixed(2) };
      const r1 = simulateShot(hole, hole.tee, s1);
      if (r1.sunk) {
        found.push([s1]);
        continue;
      }
      const key = Math.round(r1.end.x / 4) + "," + Math.round(r1.end.y / 4);
      if (seen.has(key)) continue;
      seen.add(key);
      for (let j = 0; j <= 14; j++)
        for (let b = 0; b < 360; b += 2) {
          const s2 = { angle: b, power: +(0.3 + j * 0.05).toFixed(2) };
          if (simulateShot(hole, r1.end, s2).sunk) found.push([s1, s2]);
        }
    }
  console.log("FOUND", seen.size, JSON.stringify(found.slice(0, 8)));
  for (const f of found.slice(0, 3))
    console.log("VALID", JSON.stringify(validateHole({ ...hole, solution: f }, { number: 2 } as Hole)));
});
