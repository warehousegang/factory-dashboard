import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import type { Hole } from "@/lib/golf/types";
import { getHoleReceipts, signText } from "./golf";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

async function add(ticket: string, iso: string, o: { pr?: number; merged?: boolean | null; cost?: string; minutes?: number } = {}) {
  const [row] = await db
    .insert(runs)
    .values({
      ticket,
      prNumber: o.pr ?? null,
      status: "succeeded",
      turns: 1,
      minutes: o.minutes ?? 5,
      costUsd: o.cost ?? "1.0000",
      model: "m",
      startedAt: new Date(iso),
      finishedAt: null,
      merged: o.merged === undefined ? null : o.merged,
    })
    .returning();
  return row;
}

describe("getHoleReceipts", () => {
  it("picks the newest merged run over a newer unmerged one", async () => {
    const merged = await add("FAC-1", "2026-12-10T00:00:00Z", { pr: 10, merged: true });
    await add("FAC-1", "2026-12-12T00:00:00Z", { pr: 11, merged: false });
    const r = await getHoleReceipts(db, ["FAC-1"]);
    expect(r.get("FAC-1")).toMatchObject({ runId: merged.id, prNumber: 10 });
  });

  it("falls back to the newest run when none merged", async () => {
    await add("FAC-1", "2026-12-10T00:00:00Z", { pr: 10, merged: false });
    const newest = await add("FAC-1", "2026-12-12T00:00:00Z", { pr: 11, merged: null });
    const r = await getHoleReceipts(db, ["FAC-1"]);
    expect(r.get("FAC-1")?.runId).toBe(newest.id);
  });

  it("leaves out tickets with no runs", async () => {
    await add("FAC-1", "2026-12-10T00:00:00Z");
    const r = await getHoleReceipts(db, ["FAC-1", "FAC-2"]);
    expect([...r.keys()]).toEqual(["FAC-1"]);
    expect((await getHoleReceipts(db, [])).size).toBe(0);
  });

  it("returns cost as a number", async () => {
    await add("FAC-1", "2026-12-10T00:00:00Z", { cost: "0.4200", minutes: 6, pr: 97 });
    const r = await getHoleReceipts(db, ["FAC-1"]);
    expect(r.get("FAC-1")).toMatchObject({ costUsd: 0.42, minutes: 6, prNumber: 97 });
    expect(typeof r.get("FAC-1")?.costUsd).toBe("number");
  });
});

describe("signText", () => {
  const hole = { builtBy: "FAC-116", builtOn: "2026-12-18" } as Hole;
  it("shows date, minutes, cost and PR with a receipt", () => {
    expect(signText(hole, { runId: 1, costUsd: 0.42, minutes: 6, prNumber: 97 })).toBe(
      "Built by FAC-116 on Dec 18 · 6 min · $0.42 · PR #97",
    );
  });
  it("says receipt pending without a receipt", () => {
    expect(signText(hole, undefined)).toBe("Built by FAC-116 on Dec 18 · receipt pending");
  });
});
