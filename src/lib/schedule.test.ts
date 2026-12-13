import { describe, expect, it } from "vitest";
import { nextRunAt, previousRunAt } from "./schedule";

const iso = (d: Date) => d.toISOString();

describe("nextRunAt", () => {
  it("returns today's 06:23 UTC just before it", () => {
    expect(iso(nextRunAt(new Date("2026-12-13T06:22:59.999Z")))).toBe("2026-12-13T06:23:00.000Z");
  });
  it("rolls to the next night exactly at 06:23 UTC", () => {
    expect(iso(nextRunAt(new Date("2026-12-13T06:23:00.000Z")))).toBe("2026-12-14T06:23:00.000Z");
  });
  it("rolls to the next night just after 06:23 UTC", () => {
    expect(iso(nextRunAt(new Date("2026-12-13T06:23:00.001Z")))).toBe("2026-12-14T06:23:00.000Z");
  });
  it("crosses a month end", () => {
    expect(iso(nextRunAt(new Date("2026-12-31T12:00:00Z")))).toBe("2027-01-01T06:23:00.000Z");
    expect(iso(nextRunAt(new Date("2026-02-28T07:00:00Z")))).toBe("2026-03-01T06:23:00.000Z");
  });
  it("does not mutate its input", () => {
    const now = new Date("2026-12-13T00:00:00Z");
    nextRunAt(now);
    expect(iso(now)).toBe("2026-12-13T00:00:00.000Z");
  });
});

describe("previousRunAt", () => {
  it("is the most recent 06:23 UTC at or before now", () => {
    expect(iso(previousRunAt(new Date("2026-12-13T06:22:00Z")))).toBe("2026-12-12T06:23:00.000Z");
    expect(iso(previousRunAt(new Date("2026-12-13T06:23:00Z")))).toBe("2026-12-13T06:23:00.000Z");
    expect(iso(previousRunAt(new Date("2027-01-01T00:00:00Z")))).toBe("2026-12-31T06:23:00.000Z");
  });
});
