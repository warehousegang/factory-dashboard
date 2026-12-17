import { describe, expect, it } from "vitest";
import type { Run } from "@/db/schema";
import { OUTCOME_LABELS, outcomeLabel } from "./outcome";

const asRun = (fields: object) => fields as Run;

describe("outcomeLabel", () => {
  it("lists the three labels", () => {
    expect(OUTCOME_LABELS).toEqual(["merged", "not merged", "unknown"]);
  });

  it("returns 'merged' when merged is true", () => {
    expect(outcomeLabel(asRun({ merged: true }))).toBe("merged");
  });

  it("returns 'not merged' when merged is false", () => {
    expect(outcomeLabel(asRun({ merged: false }))).toBe("not merged");
  });

  it("returns 'unknown' when merged is null", () => {
    expect(outcomeLabel(asRun({ merged: null }))).toBe("unknown");
  });

  it("returns 'unknown' without throwing when merged is undefined", () => {
    expect(() => outcomeLabel(asRun({ merged: undefined }))).not.toThrow();
    expect(outcomeLabel(asRun({ merged: undefined }))).toBe("unknown");
  });

  it("returns 'unknown' when the run has no merged field at all", () => {
    expect(outcomeLabel(asRun({}))).toBe("unknown");
  });

  it("ignores mergedAt when merged is false", () => {
    expect(outcomeLabel(asRun({ merged: false, mergedAt: new Date() }))).toBe("not merged");
  });
});
