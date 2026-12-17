import type { Hole } from "./types";

export const COURSE: Hole[] = [
  {
    number: 1,
    name: "The Runway",
    par: 2,
    width: 360,
    height: 600,
    tee: { x: 180, y: 540 },
    cup: { x: 180, y: 60 },
    walls: [],
    solution: [{ angle: 270, power: 0.8 }],
    builtBy: "FAC-116",
    builtOn: "2026-12-17",
  },
  {
    number: 2,
    name: "The Dogleg",
    par: 3,
    width: 360,
    height: 600,
    tee: { x: 180, y: 540 },
    cup: { x: 60, y: 60 },
    // One long wall across the left and middle; the way through is the right-hand gap.
    walls: [{ a: { x: 0, y: 300 }, b: { x: 240, y: 300 } }],
    solution: [
      { angle: 200, power: 0.9 },
      { angle: 240, power: 0.8 },
    ],
    builtBy: "FAC-116",
    builtOn: "2026-12-17",
  },
];
