// Loads run-log artifacts from recent nightly runs into the runs table (FAC-7).
// Upserts by (ticket, started_at), never deletes. Invalid logs are skipped and counted.
// Needs DATABASE_URL, GITHUB_REPOSITORY and a token the gh CLI can use (GH_TOKEN).
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Db, createDb } from "../src/db/client";
import type { NewRun } from "../src/db/schema";
import { upsertRun } from "../src/lib/runs";
import { formatOutcomes, updateOutcomes } from "./github-outcomes";

export type NightlyRun = { id: number; runStartedAt: string };
export type Artifact = { id: number; name: string; expired: boolean; createdAt: string };
// startedAt is the nightly run's start; finishedAt is when its run-log artifact was uploaded.
export type LogEntry = { source: string; raw: string; startedAt: Date; finishedAt: Date | null };
export type IngestResult = { inserted: number; updated: number; skipped: { source: string; error: string }[] };

const WINDOW_HOURS = 48;
const ARTIFACT_NAME = /^run-log-fac-\d+$/;
// Every status scripts/run-agent.sh can write.
const STATUSES = ["agent-done", "pr-opened", "failed", "timeout", "no-changes"];

export function selectRuns(runs: NightlyRun[], now: Date): NightlyRun[] {
  const since = now.getTime() - WINDOW_HOURS * 3_600_000;
  return runs.filter((r) => Date.parse(r.runStartedAt) >= since);
}

export function selectArtifacts(artifacts: Artifact[]): Artifact[] {
  return artifacts.filter((a) => !a.expired && ARTIFACT_NAME.test(a.name));
}

const isCount = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0;
const isAmount = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;

// Validates the run-log.json shape that scripts/run-agent.sh writes. FAC-6 will replace this.
export function parseRunLog(e: LogEntry): NewRun {
  const log: unknown = JSON.parse(e.raw);
  if (typeof log !== "object" || log === null || Array.isArray(log)) throw new Error("not a JSON object");
  const l = log as Record<string, unknown>;
  if (typeof l.ticket !== "string" || !/^[A-Z]+-\d+$/.test(l.ticket)) throw new Error("ticket: expected FAC-<n>");
  const pr = l.pr === null ? null : typeof l.pr === "string" ? /\/pull\/(\d+)$/.exec(l.pr) : undefined;
  if (pr === undefined || (l.pr !== null && pr === null)) throw new Error("pr: expected null or a pull request URL");
  if (typeof l.status !== "string" || !STATUSES.includes(l.status)) throw new Error(`status: expected one of ${STATUSES.join(", ")}`);
  if (l.turns !== null && !isCount(l.turns)) throw new Error("turns: expected null or a whole number >= 0");
  if (!isAmount(l.minutes)) throw new Error("minutes: expected a number >= 0");
  if (l.total_cost_usd !== null && !isAmount(l.total_cost_usd)) throw new Error("total_cost_usd: expected null or a number >= 0");
  if (typeof l.model !== "string" || l.model === "") throw new Error("model: expected a non-empty string");
  return {
    ticket: l.ticket,
    prNumber: pr ? Number(pr[1]) : null,
    status: l.status,
    // A failed or timed-out run has no turns or cost in its log; store 0 so the run still shows up.
    turns: (l.turns as number | null) ?? 0,
    minutes: Math.round(l.minutes as number),
    costUsd: ((l.total_cost_usd as number | null) ?? 0).toFixed(4),
    model: l.model,
    startedAt: e.startedAt,
    finishedAt: e.finishedAt,
  };
}

export async function ingestLogs(db: Db, entries: LogEntry[]): Promise<IngestResult> {
  const result: IngestResult = { inserted: 0, updated: 0, skipped: [] };
  for (const e of entries) {
    let row: NewRun;
    try {
      row = parseRunLog(e);
    } catch (err) {
      result.skipped.push({ source: e.source, error: err instanceof Error ? err.message : String(err) });
      continue;
    }
    result[await upsertRun(db, row)] += 1;
  }
  return result;
}

export function formatSummary(r: IngestResult): string {
  const lines = [
    "## Ingest run logs",
    "",
    "| result | count |",
    "| --- | --- |",
    `| inserted | ${r.inserted} |`,
    `| updated | ${r.updated} |`,
    `| skipped (invalid) | ${r.skipped.length} |`,
  ];
  if (r.skipped.length > 0) {
    lines.push("", "### Skipped", "", ...r.skipped.map((s) => `- \`${s.source}\`: ${s.error}`));
  }
  return `${lines.join("\n")}\n`;
}

/* v8 ignore start -- talks to GitHub; covered by the local run and the workflow_dispatch run */
function gh(args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function jsonLines<T>(out: string): T[] {
  return out.split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);
}

export async function collectEntries(repo: string, now: Date): Promise<{ entries: LogEntry[]; failed: IngestResult["skipped"] }> {
  const since = new Date(now.getTime() - WINDOW_HOURS * 3_600_000).toISOString();
  const runs = selectRuns(
    jsonLines<NightlyRun>(
      gh(["api", "--paginate", `repos/${repo}/actions/workflows/nightly.yml/runs?per_page=100&created=>=${since}`,
        "--jq", ".workflow_runs[] | {id, runStartedAt: .run_started_at}"]),
    ),
    now,
  );
  const dir = mkdtempSync(join(tmpdir(), "ingest-"));
  const entries: LogEntry[] = [];
  const failed: IngestResult["skipped"] = [];
  try {
    for (const run of runs) {
      const artifacts = jsonLines<Artifact>(
        gh(["api", "--paginate", `repos/${repo}/actions/runs/${run.id}/artifacts?per_page=100`,
          "--jq", ".artifacts[] | {id, name, expired, createdAt: .created_at}"]),
      );
      for (const a of selectArtifacts(artifacts)) {
        const source = `${a.name} (run ${run.id})`;
        const out = join(dir, String(a.id));
        try {
          gh(["run", "download", String(run.id), "-R", repo, "-n", a.name, "-D", out]);
          const raw = readFileSync(join(out, "run-log.json"), "utf8");
          entries.push({ source, raw, startedAt: new Date(run.runStartedAt), finishedAt: new Date(a.createdAt) });
        } catch (err) {
          failed.push({ source, error: `download failed: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}` });
        }
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return { entries, failed };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) throw new Error("GITHUB_REPOSITORY is not set");
  const { entries, failed } = await collectEntries(repo, new Date());
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    const result = await ingestLogs(db, entries);
    result.skipped.push(...failed);
    const summary = formatSummary(result);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    console.log(summary);
    // PR outcomes (FAC-10) come after the run logs and their summary; a GitHub problem only warns.
    try {
      const outcomes = formatOutcomes(await updateOutcomes(db, { repo, token: process.env.GH_TOKEN ?? "" }));
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${outcomes}`);
      console.log(outcomes);
    } catch (err) {
      console.warn(`::warning::PR outcomes not updated: ${err instanceof Error ? err.message : String(err)}`);
    }
  } finally {
    await close();
  }
}
/* v8 ignore stop */
