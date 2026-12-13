import fc from "fast-check";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import {
  INGESTED_WORKFLOWS,
  type Artifact,
  type LogEntry,
  type NightlyRun,
  formatSummary,
  ingestLogs,
  selectArtifacts,
  selectRuns,
} from "./ingest-runs";

// Integration tests: need Postgres at DATABASE_URL with migrations applied.
const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});

afterAll(async () => {
  await close();
});

const T0 = new Date("2026-12-12T15:27:00Z");

// Same shape as the run-log.json that scripts/run-agent.sh writes.
function log(over: Record<string, unknown> = {}) {
  return JSON.stringify({
    ticket: "FAC-22",
    pr: "https://github.com/warehousegang/factory-dashboard/pull/9",
    status: "pr-opened",
    turns: 8,
    minutes: 0.3,
    total_cost_usd: 0.0412544,
    model: "claude-sonnet-5-5",
    ...over,
  });
}

function entry(raw: string, startedAt = T0, source = "run-log-fac-22"): LogEntry {
  return { source, raw, startedAt, finishedAt: new Date(startedAt.getTime() + 60_000) };
}

describe("ingestLogs", () => {
  it("1. one valid and one invalid log inserts exactly one row and counts the invalid one", async () => {
    const result = await ingestLogs(db, [entry(log()), entry(log({ ticket: 42 }), T0, "run-log-fac-23")]);
    expect(await db.$count(runs)).toBe(1);
    expect(result.inserted).toBe(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0].source).toBe("run-log-fac-23");
  });

  it("2. ingesting the same log twice keeps one row and updates its fields", async () => {
    await ingestLogs(db, [entry(log({ status: "agent-done", pr: null }))]);
    const second = await ingestLogs(db, [entry(log())]);
    expect(second).toMatchObject({ inserted: 0, updated: 1 });
    const rows = await db.select().from(runs);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ticket: "FAC-22", status: "pr-opened", prNumber: 9 });
  });

  it("3. same ticket with a different started_at gives two rows", async () => {
    await ingestLogs(db, [entry(log()), entry(log(), new Date(T0.getTime() + 86_400_000))]);
    expect(await db.$count(runs)).toBe(2);
  });

  it("4. a file that is not JSON is skipped and counted, not thrown", async () => {
    const result = await ingestLogs(db, [entry("{not json"), entry(log(), new Date(T0.getTime() + 1000))]);
    expect(result).toMatchObject({ inserted: 1 });
    expect(result.skipped).toHaveLength(1);
  });

  it("5. when every log is invalid the job still succeeds with 0 inserted", async () => {
    const bad = [log({ model: "" }), log({ status: "exploded" }), log({ minutes: "3" }), "[]"];
    const result = await ingestLogs(db, bad.map((raw) => entry(raw)));
    expect(result).toMatchObject({ inserted: 0, updated: 0 });
    expect(result.skipped).toHaveLength(4);
    expect(await db.$count(runs)).toBe(0);
  });

  it("9. leaves rows that are not in the input alone", async () => {
    await ingestLogs(db, [entry(log({ ticket: "FAC-1" }))]);
    await ingestLogs(db, [entry(log({ ticket: "FAC-2" }))]);
    expect(await db.$count(runs)).toBe(2);
  });

  it("maps the run log onto a row", async () => {
    await ingestLogs(db, [entry(log({ minutes: 12.6 }))]);
    const [row] = await db.select().from(runs);
    expect(row).toMatchObject({
      ticket: "FAC-22",
      prNumber: 9,
      status: "pr-opened",
      turns: 8,
      minutes: 13,
      costUsd: "0.0413",
      model: "claude-sonnet-5-5",
      startedAt: T0,
      finishedAt: new Date(T0.getTime() + 60_000),
    });
  });

  it("stores a failed run whose turns and cost are null as 0", async () => {
    await ingestLogs(db, [entry(log({ status: "failed", pr: null, turns: null, total_cost_usd: null }))]);
    const [row] = await db.select().from(runs);
    expect(row).toMatchObject({ status: "failed", prNumber: null, turns: 0, costUsd: "0.0000" });
  });

  it("10. ingesting any set of logs twice gives the same row count as once", async () => {
    const logArb = fc.record({
      ticket: fc.integer({ min: 1, max: 5 }).map((n) => `FAC-${n}`),
      hour: fc.integer({ min: 0, max: 3 }),
      status: fc.constantFrom("agent-done", "pr-opened", "failed", "timeout", "no-changes"),
      turns: fc.option(fc.integer({ min: 0, max: 200 })),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(logArb, { maxLength: 8 }), async (logs) => {
        await db.delete(runs);
        const entries = logs.map((l) =>
          entry(log({ ticket: l.ticket, status: l.status, turns: l.turns }), new Date(T0.getTime() + l.hour * 3_600_000)),
        );
        await ingestLogs(db, entries);
        const once = await db.$count(runs);
        await ingestLogs(db, entries);
        expect(await db.$count(runs)).toBe(once);
        expect(once).toBe(new Set(logs.map((l) => `${l.ticket}@${l.hour}`)).size);
      }),
      { numRuns: 25 },
    );
  });
});

describe("selectRuns", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const run = (id: number, hoursAgo: number): NightlyRun => ({
    id,
    runStartedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
  });

  it("6. keeps nightly runs from the last 48 hours, including exactly 48h, drops older ones", () => {
    const picked = selectRuns([run(1, 1), run(2, 48), run(3, 48.001), run(4, 100)], now);
    expect(picked.map((r) => r.id)).toEqual([1, 2]);
  });
});

describe("selectArtifacts", () => {
  const art = (name: string, expired = false): Artifact => ({
    id: name.length,
    name,
    expired,
    createdAt: T0.toISOString(),
  });

  it("7. keeps only unexpired run-log-fac-* artifacts", () => {
    const picked = selectArtifacts([
      art("run-log-fac-22"),
      art("agent-fac-22"),
      art("run-log-fac-23", true),
      art("run-log-fac-x"),
      art("playwright-report"),
    ]);
    expect(picked.map((a) => a.name)).toEqual(["run-log-fac-22"]);
  });
});

describe("formatSummary", () => {
  it("8. shows inserted, updated and skipped counts and names each skipped log", () => {
    const md = formatSummary({
      inserted: 2,
      updated: 1,
      skipped: [{ source: "run-log-fac-23 (run 7)", error: "ticket: expected FAC-<n>" }],
    });
    expect(md).toContain("| inserted | 2 |");
    expect(md).toContain("| updated | 1 |");
    expect(md).toContain("| skipped (invalid) | 1 |");
    expect(md).toContain("run-log-fac-23 (run 7)");
    expect(md).toContain("ticket: expected FAC-<n>");
  });
});

describe("FAC-8. autofix run logs", () => {
  it("9. an autofix run log (status autofix) is ingested like a nightly one", async () => {
    const result = await ingestLogs(db, [entry(log({ status: "autofix" }))]);
    expect(result).toEqual({ inserted: 1, updated: 0, skipped: [] });
    const [row] = await db.select().from(runs);
    expect(row).toMatchObject({ ticket: "FAC-22", status: "autofix", prNumber: 9 });
  });

  it("10. ingest reads run logs from both the Nightly and the Autofix workflows", () => {
    expect(INGESTED_WORKFLOWS).toEqual(["nightly.yml", "autofix.yml"]);
  });
});
