import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { REPO_URL, footerReceipt, getFooterReceipt } from "./latest-run";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

describe("footerReceipt", () => {
  it("shows the first-run message with no runs", () => {
    expect(footerReceipt(null)).toEqual({
      text: "Built by an AI agent swarm. First run coming soon.",
      prUrl: null,
    });
  });

  it("formats the latest run and links its PR", () => {
    const [r] = generateFakeRuns(1, 3);
    const out = footerReceipt({ ...r, id: 1, ticket: "FAC-12", status: "succeeded", costUsd: "3.5000", prNumber: 42, startedAt: new Date("2026-12-02T10:00:00Z"), finishedAt: null });
    expect(out.text).toBe("Built by an AI agent swarm. Latest run: FAC-12 · succeeded · $3.50 · 2026-12-02");
    expect(out.prUrl).toBe(`${REPO_URL}/pull/42`);
  });

  it("has no link when the run has no PR", () => {
    const [r] = generateFakeRuns(1, 3);
    expect(footerReceipt({ ...r, id: 1, prNumber: null, finishedAt: null }).prUrl).toBeNull();
  });
});

describe("getFooterReceipt", () => {
  it("reads the no-runs state from the database", async () => {
    expect((await getFooterReceipt(db)).text).toBe("Built by an AI agent swarm. First run coming soon.");
  });

  it("uses the newest run", async () => {
    const [a, b] = generateFakeRuns(2, 7);
    await db.insert(runs).values([
      { ...a, ticket: "FAC-1", startedAt: new Date("2026-01-01T00:00:00Z") },
      { ...b, ticket: "FAC-2", startedAt: new Date("2026-02-01T00:00:00Z") },
    ]);
    expect((await getFooterReceipt(db)).text).toContain("Latest run: FAC-2 ·");
  });
});
