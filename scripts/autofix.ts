// Autofix (FAC-8) decisions for .github/workflows/autofix.yml, which makes every GitHub and Linear call.
// Usage: npx tsx scripts/autofix.ts plan|trim|findings|check|evidence|log  (input on stdin, see the CLI below)
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { allowedPaths } from "./pick-tickets";
import { HOME_REPO, NEEDS_HUMAN, type ChangedFile, isProtectedChange } from "./protected-paths";

export type PrState = { headRef: string; headRepo: string; headSha: string; isDraft: boolean; labels: string[] };
export type Plan = { action: "skip"; reason: string } | { action: "round"; round: 1 | 2 } | { action: "stop"; reason: string };

export const STOPPED = "[agent] stopped after 2 autofix rounds";
// The review workflow posts its findings with the workflow's GITHUB_TOKEN, as this account.
const REVIEW_BOT = "github-actions[bot]";
const MUST_FIX = /^\[item \d+ · [^\]]* · must-fix\]/;

// startedShas: commits a round already started on (from the workflow's own "[agent] autofix round" comments).
export function planRound(pr: PrState, run: { conclusion: string; headSha: string }, startedShas: string[]): Plan {
  const skip = (reason: string): Plan => ({ action: "skip", reason });
  if (run.conclusion !== "failure") return skip(`run ${run.conclusion}`);
  if (!/^fac-/.test(pr.headRef)) return skip("not a fac-* branch");
  if (pr.headRepo !== HOME_REPO) return skip("fork");
  if (pr.isDraft) return skip("draft");
  if (pr.labels.includes(NEEDS_HUMAN)) return skip(`labelled ${NEEDS_HUMAN}`);
  if (run.headSha !== pr.headSha) return skip("run is for an older commit");
  if (startedShas.includes(pr.headSha)) return skip("a round already ran on this commit");
  if (pr.labels.includes("autofix-2")) return { action: "stop", reason: STOPPED };
  return { action: "round", round: pr.labels.includes("autofix-1") ? 2 : 1 };
}

type ReviewComment = { user: { login: string } | null; body: string; path: string; line: number | null; original_commit_id: string };

// Only the review bot's must-fix findings on the current commit; anyone else's comments are ignored.
export function mustFixFindings(comments: ReviewComment[], headSha: string): string[] {
  return comments
    .filter((c) => c.user?.login === REVIEW_BOT && c.original_commit_id === headSha && MUST_FIX.test(c.body))
    .map((c) => `${c.path}:${c.line ?? "?"} ${c.body.replace(/\s+/g, " ").trim()}`);
}

export const trimLog = (log: string, lines = 300) => log.split("\n").slice(-lines).join("\n");

// Quoted ("a/…") or spaced names don't match: checkPatch then rejects the whole patch (fail closed).
const HEADER = /^diff --git a\/(\S+) b\/(\S+)$/;

export function parsePatch(patch: string): ChangedFile[] {
  const files: ChangedFile[] = [];
  let f: ChangedFile | undefined;
  let hunk = false; // +/- lines count only inside a hunk, so content like "-- x" can't pass as a header
  for (const line of patch.split("\n")) {
    const head = line.match(HEADER);
    if (head) {
      [f, hunk] = [{ path: head[2], status: "modified", additions: 0, deletions: 0 }, false];
      if (head[1] !== head[2]) Object.assign(f, { previousPath: head[1], status: "renamed" });
      files.push(f);
    } else if (!f) continue;
    else if (line.startsWith("@@")) hunk = true;
    else if (!hunk) f.status = line.startsWith("new file mode") ? "added" : line.startsWith("deleted file mode") ? "removed" : f.status;
    else if (line[0] === "+") f.additions += 1;
    else if (line[0] === "-") f.deletions += 1;
  }
  return files;
}

// Only files inside the contract's allowed paths, never a protected path (incl. changed lines in a test).
export function checkPatch(patch: string, prBody: string): { ok: boolean; reasons: string[] } {
  const bad = patch.split("\n").filter((l) => l.startsWith("diff --git ") && !HEADER.test(l));
  if (bad.length > 0) return { ok: false, reasons: bad.map((l) => `unparseable file header: ${l}`) };
  const files = parsePatch(patch);
  if (files.length === 0) return { ok: false, reasons: ["empty patch"] };
  const allowed = allowedPaths(prBody);
  const inside = (p: string) => allowed.some((a) => p === a || p.startsWith(`${a}/`));
  const reasons: string[] = [];
  for (const f of files) {
    if (isProtectedChange(f)) reasons.push(`protected: ${f.path}`);
    else for (const p of [f.previousPath, f.path]) if (p && !inside(p)) reasons.push(`outside allowed paths: ${p}`);
  }
  return { ok: reasons.length === 0, reasons };
}

// The Evidence block (up to "Opened by", the next "## " or the end) becomes the agent's text: fenced, no backticks, 60 lines/4000 chars.
export function refreshEvidence(body: string, evidence: string): string {
  const e = evidence.replace(/[`\r]/g, "").replace(/\s+$/, "");
  const at = body.indexOf("- **Evidence:**");
  if (e === "" || at < 0) return body;
  const lines = e.split("\n");
  const kept = lines.slice(0, 60).join("\n");
  const cut = lines.length > 60 || kept.length > 4000 ? "\n(truncated)" : "";
  const block = `- **Evidence:**\n\n\`\`\`text\n${kept.slice(0, 4000)}\n\`\`\`${cut}`;
  const end = body.slice(at).search(/\n\n(Opened by|## )/);
  return body.slice(0, at) + block + (end < 0 ? "" : body.slice(at + end));
}

type AgentResult = { num_turns?: number; total_cost_usd?: number; modelUsage?: Record<string, { costUSD?: number }> } | null;

export function runLog(r: AgentResult, m: { ticket: string; pr: string; seconds: number; model: string }) {
  const usage = Object.entries(r?.modelUsage ?? {}).sort((a, b) => (b[1].costUSD ?? 0) - (a[1].costUSD ?? 0));
  return {
    ticket: m.ticket,
    pr: m.pr,
    status: "autofix",
    turns: r?.num_turns ?? null,
    minutes: Math.round((m.seconds / 60) * 10) / 10,
    total_cost_usd: r?.total_cost_usd ?? null,
    model: usage[0]?.[0] ?? m.model,
  };
}

/* v8 ignore start -- thin CLI over the functions above; exercised by autofix.sh's tests and the workflow */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const input = readFileSync(0, "utf8");
  const json = () => JSON.parse(input);
  const env = (k: string) => process.env[k] ?? "";
  const out = (v: unknown) => console.log(typeof v === "string" ? v : JSON.stringify(v));
  const cmd = process.argv[2];
  if (cmd === "plan") out(planRound(json().pr, json().run, json().startedShas));
  else if (cmd === "trim") out(trimLog(input));
  else if (cmd === "findings") out(mustFixFindings(json(), env("HEAD_SHA")).join("\n"));
  else if (cmd === "check") out(checkPatch(input, readFileSync(env("BODY_FILE"), "utf8")));
  else if (cmd === "evidence") out(refreshEvidence(input, readFileSync(env("EVIDENCE_FILE"), "utf8")));
  else if (cmd === "log") {
    let r: AgentResult = null;
    try { r = json(); } catch { /* agent crashed or timed out: no result */ }
    out(runLog(r, { ticket: env("TICKET"), pr: env("PR_URL"), seconds: Number(env("SECONDS_TAKEN")), model: env("MODEL") }));
  } else throw new Error(`unknown command: ${cmd}`);
}
/* v8 ignore stop */
