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
  {
    number: 3,
    name: "The Bank Shot",
    par: 3,
    width: 360,
    height: 600,
    tee: { x: 180, y: 540 },
    cup: { x: 180, y: 230 },
    walls: [
      // A wide wall blocks the middle; go around an end of it.
      { a: { x: 70, y: 320 }, b: { x: 290, y: 320 } },
      // A short angled wall near the top right to bank off.
      { a: { x: 250, y: 120 }, b: { x: 330, y: 180 } },
    ],
    solution: [
      { angle: 10, power: 0.3 },
      { angle: 268, power: 0.9 },
    ],
    builtBy: "FAC-120",
    builtOn: "2026-12-18",
  },
  {
    number: 4,
    name: "The Zig-Zag",
    par: 4,
    width: 360,
    height: 600,
    tee: { x: 60, y: 540 },
    cup: { x: 300, y: 80 },
    walls: [
      // Gap on the right.
      { a: { x: 0, y: 400 }, b: { x: 260, y: 400 } },
      // Gap on the left.
      { a: { x: 100, y: 220 }, b: { x: 360, y: 220 } },
    ],
    solution: [
      { angle: 328, power: 0.85 },
      { angle: 200, power: 1 },
    ],
    builtBy: "FAC-121",
    builtOn: "2026-12-18",
  },
  {
    number: 5,
    name: "The Funnel",
    par: 3,
    width: 360,
    height: 600,
    tee: { x: 180, y: 540 },
    cup: { x: 180, y: 150 },
    walls: [
      // Two angled walls form a V; the gap between their ends is 30 wide.
      { a: { x: 40, y: 260 }, b: { x: 165, y: 380 } },
      { a: { x: 320, y: 260 }, b: { x: 195, y: 380 } },
      // A short wall behind the cup so an overhit ball comes back.
      { a: { x: 140, y: 90 }, b: { x: 220, y: 90 } },
    ],
    solution: [{ angle: 269, power: 0.7 }],
    builtBy: "FAC-122",
    builtOn: "2026-12-19",
  },
];
