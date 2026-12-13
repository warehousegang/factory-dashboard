import { describe, expect, it } from "vitest";
import { nextRunAt } from "./schedule";

const d = (s: string) => new Date(s);

describe("nextRunAt (cron 0 6 * * * UTC)", () => {
  it("just before 06:00 returns today 06:00", () => {
    expect(nextRunAt(d("2026-12-13T05:59:59.999Z"))).toEqual(d("2026-12-13T06:00:00.000Z"));
  });
  it("exactly at 06:00 returns tomorrow 06:00", () => {
    expect(nextRunAt(d("2026-12-13T06:00:00.000Z"))).toEqual(d("2026-12-14T06:00:00.000Z"));
  });
  it("just after 06:00 returns tomorrow 06:00", () => {
    expect(nextRunAt(d("2026-12-13T06:00:00.001Z"))).toEqual(d("2026-12-14T06:00:00.000Z"));
  });
  it("rolls over a month end", () => {
    expect(nextRunAt(d("2026-01-31T12:00:00Z"))).toEqual(d("2026-02-01T06:00:00.000Z"));
    expect(nextRunAt(d("2026-12-31T23:00:00Z"))).toEqual(d("2027-01-01T06:00:00.000Z"));
  });
});
