import { describe, expect, it } from "vitest";
import { simulateShot } from "./physics";
import type { Hole } from "./types";

const hole: Hole = {
  number: 1,
  name: "T",
  par: 3,
  width: 600,
  height: 300,
  tee: { x: 60, y: 150 },
  cup: { x: 520, y: 60 },
  walls: [{ a: { x: 300, y: 80 }, b: { x: 300, y: 220 } }],
  solution: [],
  builtBy: "t",
  builtOn: "2026-01-01",
};

// [end.x, end.y, sunk, steps, path.length, path checksum] captured from simulateShot before `hits` existed.
const OLD: [string, string, boolean, number, number, string][] = [
  ["126.199665", "158.128297", false, 151, 39, "18470.739356"],
  ["343.095769", "282.009725", false, 260, 67, "70846.759290"],
  ["199.838798", "131.423578", false, 270, 69, "57424.262226"],
  ["165.581749", "247.875654", false, 220, 57, "37916.729674"],
  ["139.425477", "30.238433", false, 277, 71, "33591.632285"],
  ["40.850694", "282.056234", false, 197, 51, "20143.956701"],
  ["80.784593", "163.212843", false, 243, 62, "23365.122921"],
  ["11.603295", "213.982771", false, 158, 41, "10561.965757"],
  ["192.124382", "283.800644", false, 246, 63, "41181.163428"],
  ["196.740152", "235.709885", false, 275, 70, "57363.312982"],
  ["164.211921", "123.887105", false, 226, 58, "27332.510946"],
  ["313.546401", "30.638573", false, 264, 68, "49595.188746"],
  ["68.459031", "40.568322", false, 202, 52, "10966.608527"],
  ["107.263142", "141.720273", false, 248, 64, "21072.762283"],
  ["37.780795", "35.692101", false, 186, 48, "9667.062388"],
  ["98.479140", "174.866400", false, 253, 65, "25200.901257"],
  ["276.725656", "261.728922", false, 281, 72, "64070.622734"],
  ["242.467020", "57.400372", false, 236, 61, "39118.561933"],
  ["491.549102", "100.428859", false, 287, 73, "90902.586430"],
  ["271.993588", "108.792621", false, 231, 59, "44995.965340"],
];

describe("simulateShot hits", () => {
  it("a shot straight into a wall records exactly one hit with speed above 0", () => {
    const open = { ...hole, walls: [] };
    const r = simulateShot(open, { x: 300, y: 150 }, { angle: 0, power: 0.7 });
    expect(r.hits).toHaveLength(1);
    expect(r.hits![0].speed).toBeGreaterThan(0);
    expect(r.hits![0].step).toBeGreaterThan(0);
    expect(r.hits![0].pos.x).toBeGreaterThan(500);
  });

  it("a shot that touches nothing records none", () => {
    const r = simulateShot(hole, hole.tee, { angle: 0, power: 0.1 });
    expect(r.hits).toEqual([]);
  });

  it("path, end, sunk and steps match the results from before hits existed", () => {
    OLD.forEach((old, i) => {
      const r = simulateShot(hole, hole.tee, { angle: i * 18 + 7, power: 0.15 + ((i * 37) % 85) / 100 });
      const sum = r.path.reduce((s, p) => s + p.x * 3 + p.y, 0);
      expect([r.end.x.toFixed(6), r.end.y.toFixed(6), r.sunk, r.steps, r.path.length, sum.toFixed(6)]).toEqual(old);
    });
  });
});
