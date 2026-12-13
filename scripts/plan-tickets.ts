// Planner (FAC-32): turns the model's proposed task contracts into Linear tickets for the swarm.
// Used by .github/workflows/plan.yml in three steps:
//   context      - (LINEAR_API_KEY) writes the feature list and the FAC tickets to OUT_DIR for the prompt
//   check-model  - refuses any model but Sonnet
//   create       - (LINEAR_API_KEY) checks the model's proposals and creates up to PLAN_MAX tickets
// The model step in between has only ANTHROPIC_API_KEY and read-only tools; it never writes to the repo.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { allowedPaths } from "./pick-tickets";
import { isProtected } from "./protected-paths";

export type Proposal = {
  title: string; why: string; scenario: 1 | 2 | 3 | 4; allowedPaths: string[]; testingNote: string;
  acceptance: string[]; failureCases: string[]; testCommand: string; forbidden: string; evidence: string; dependsOn: string[];
};
export type Existing = { identifier: string; title: string; description: string; stateType: string };
export type Planned = { proposal: Proposal; labels: string[]; description: string; blockedBy: string[] };
type Note = { title: string; reason: string };
type Opts = { apiKey: string; fetchImpl?: typeof fetch };

const CLOSED = ["completed", "canceled", "duplicate"];
// Representative files of every protected area: a proposed folder that contains one of them is protected,
// whenever scripts/protected-paths.ts (the source of truth) says that file is.
const PROBES = [".github/x", "CLAUDE.md", "AGENTS.md", "scripts/x.ts", "drizzle/x.sql", "src/db/x.ts", "src/lib/runs.ts",
  "docs/review-checklist.md", "package.json", "package-lock.json", "vitest.config.ts", "playwright.config.ts",
  "eslint.config.mjs", "tsconfig.json", "next.config.ts", "vercel.json"];

const norm = (p: string) => p.split("*")[0].replace(/^\.\//, "").replace(/\/$/, "");
const inside = (x: string, y: string) => x === y || y === "" || x.startsWith(`${y}/`);
const overlaps = (a: string[], b: string[]) => a.some((x) => b.some((y) => inside(x, y) || inside(y, x)));
const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const touchesProtected = (p: string) =>
  isProtected(p) || isProtected(`${p}/x`) || PROBES.some((q) => isProtected(q) && inside(q, p));

export function assertSonnet(model: string): void {
  if (!/sonnet/.test(model)) throw new Error(`refusing model ${model}: the planner runs Sonnet only`);
}

export function parseProposals(text: string): Proposal[] {
  const fail = (why: string): never => { throw new Error(`malformed planner output: ${why}`); };
  const raw = text.match(/```json\s*\n([\s\S]*?)\n```/)?.[1] ?? fail("no ```json block");
  let data: unknown;
  try { data = JSON.parse(raw); } catch { fail("invalid JSON"); }
  if (!Array.isArray(data)) fail("expected a JSON array");
  const str = (v: unknown) => typeof v === "string" && v.trim() !== "";
  const strs = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(str);
  return (data as Record<string, unknown>[]).map((p, i) => {
    for (const k of ["title", "why", "testingNote", "testCommand", "forbidden", "evidence"]) if (!str(p?.[k])) fail(`item ${i}: ${k}`);
    for (const k of ["allowedPaths", "acceptance", "failureCases"]) if (!strs(p[k])) fail(`item ${i}: ${k} must be a non-empty list`);
    if (![1, 2, 3, 4].includes(p.scenario as number)) fail(`item ${i}: scenario must be 1-4`);
    if (p.dependsOn !== undefined && !(Array.isArray(p.dependsOn) && p.dependsOn.every(str))) fail(`item ${i}: dependsOn`);
    return { ...(p as Proposal), dependsOn: (p.dependsOn as string[] | undefined) ?? [] };
  });
}

export function renderDescription(p: Proposal, scenario: number): string {
  const items = [...p.acceptance, ...p.failureCases.map((f) => `Failure case (test first): ${f}`)];
  return [
    `**Why:** ${p.why}`,
    `**Scenario:** ${scenario}${scenario === 4 ? " (touches a protected path: a supervised Claude Code session, Thomas merges)" : ""}`,
    `**Allowed paths:** ${p.allowedPaths.map((a) => `\`${a.replace(/`/g, "")}\``).join(", ")}`,
    `**Testing note:** ${p.testingNote}`,
    `**Acceptance**\n\n${items.map((t, i) => `${i + 1}. ${t}`).join("\n")}`,
    `**Test command:** \`${p.testCommand.replace(/`/g, "")}\``,
    `**Forbidden:** ${p.forbidden}`,
    `**Evidence:** ${p.evidence}`,
    "_Written by the planner (FAC-32)._",
  ].join("\n\n");
}

export function plan(proposals: Proposal[], existing: Existing[], max: number) {
  const create: Planned[] = [];
  const skipped: Note[] = [];
  const dropped: Note[] = [];
  const taken: { name: string; paths: string[] }[] = existing
    .filter((e) => !CLOSED.includes(e.stateType))
    .map((e) => ({ name: e.identifier, paths: allowedPaths(e.description) }));
  for (const p of proposals) {
    const paths = p.allowedPaths.map(norm);
    const dup = existing.find((e) => e.stateType !== "canceled" && sameTitle(e.title, p.title) && overlaps(allowedPaths(e.description), paths));
    const missing = p.dependsOn.find((d) => !create.some((c) => c.proposal.title === d) && !existing.some((e) => e.identifier === d));
    const clash = taken.find((t) => overlaps(t.paths, paths));
    if (dup) skipped.push({ title: p.title, reason: `already ticketed as ${dup.identifier}` });
    else if (clash) dropped.push({ title: p.title, reason: `allowed paths overlap ${clash.name}` });
    else if (missing) skipped.push({ title: p.title, reason: `depends on ${missing}, which is not being created` });
    else if (create.length >= max) skipped.push({ title: p.title, reason: `over PLAN_MAX (${max})` });
    else {
      const scenario = p.scenario === 4 || paths.some(touchesProtected) ? 4 : p.scenario;
      const labels = scenario === 4 ? ["scenario-4"] : ["agent-ready", `scenario-${scenario}`];
      create.push({ proposal: p, labels, description: renderDescription(p, scenario), blockedBy: p.dependsOn });
      taken.push({ name: p.title, paths });
    }
  }
  return { create, skipped, dropped };
}

export function formatSummary(r: { created: { identifier: string; title: string }[]; skipped: Note[]; dropped: Note[] }): string {
  const list = (xs: string[]) => (xs.length ? xs.join("\n") : "- none");
  return [
    "## Planner", "",
    `### Created (${r.created.length})`, list(r.created.map((c) => `- ${c.identifier}: ${c.title}`)), "",
    `### Skipped (${r.skipped.length})`, list(r.skipped.map((s) => `- ${s.title}: ${s.reason}`)), "",
    `### Dropped (${r.dropped.length})`, list(r.dropped.map((s) => `- ${s.title}: ${s.reason}`)), "",
  ].join("\n");
}

async function linear(opts: Opts, query: string, variables: Record<string, unknown> = {}) {
  const res = await (opts.fetchImpl ?? fetch)("https://api.linear.app/graphql", {
    method: "POST",
    headers: { Authorization: opts.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = res.ok ? await res.json().catch(() => null) : null;
  if (!json || json.errors || !json.data) throw new Error(`Linear API error (HTTP ${res.status})`);
  return json.data;
}

const TEAM = `query { teams(filter: { key: { eq: "FAC" } }) { nodes { id labels { nodes { id name } } states { nodes { id name } } } } }`;
const CREATE = `mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id identifier } } }`;
const RELATE = `mutation($input: IssueRelationCreateInput!) { issueRelationCreate(input: $input) { success } }`;

// Parses first, so malformed output fails before any Linear call; checks every label exists before creating.
export async function run(i: Opts & { modelOutput: string; existing: Existing[]; max: number }) {
  const r = plan(parseProposals(i.modelOutput), i.existing, i.max);
  const created: { identifier: string; title: string }[] = [];
  if (r.create.length === 0) return { created, skipped: r.skipped, dropped: r.dropped };
  const team = (await linear(i, TEAM)).teams.nodes[0];
  if (!team) throw new Error("Linear: team FAC not found");
  const todo = team.states.nodes.find((s: { name: string }) => s.name === "Todo")?.id;
  const label = (n: string) => team.labels.nodes.find((l: { name: string }) => l.name === n)?.id as string | undefined;
  const need = [...new Set(r.create.flatMap((c) => c.labels))].filter((n) => !label(n));
  if (!todo || need.length) throw new Error(`Linear: FAC team is missing ${todo ? `labels ${need.join(", ")}` : "the Todo state"}`);
  const ids = new Map<string, string>();
  for (const c of r.create) {
    const input = { teamId: team.id, stateId: todo, title: c.proposal.title, description: c.description, labelIds: c.labels.map(label) };
    const out = (await linear(i, CREATE, { input })).issueCreate;
    if (!out?.success) throw new Error(`Linear: creating "${c.proposal.title}" failed`);
    ids.set(c.proposal.title, out.issue.id);
    created.push({ identifier: out.issue.identifier, title: c.proposal.title });
    for (const b of c.blockedBy) {
      const blocker = ids.get(b) ?? b; // a title created this run, or an existing FAC-<n>
      await linear(i, RELATE, { input: { issueId: blocker, relatedIssueId: out.issue.id, type: "blocks" } });
    }
  }
  return { created, skipped: r.skipped, dropped: r.dropped };
}

/* v8 ignore start -- talks to Linear; covered by the workflow_dispatch run */
const ISSUES = `query($after: String) { issues(first: 100, after: $after, filter: { team: { key: { eq: "FAC" } } }) {
  nodes { identifier title description state { type } } pageInfo { hasNextPage endCursor } } }`;

async function fetchExisting(opts: Opts): Promise<Existing[]> {
  const out: Existing[] = [];
  let after: string | null = null;
  do {
    const { issues } = await linear(opts, ISSUES, { after });
    for (const n of issues.nodes) out.push({ identifier: n.identifier, title: n.title, description: n.description ?? "", stateType: n.state.type });
    after = issues.pageInfo.hasNextPage ? issues.pageInfo.endCursor : null;
  } while (after);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const env = (k: string) => process.env[k] ?? "";
  const opts = { apiKey: env("LINEAR_API_KEY") };
  const dir = env("OUT_DIR");
  const cmd = process.argv[2];
  if (cmd === "check-model") assertSonnet(process.argv[3] ?? "");
  else if (cmd === "context") {
    if (!env("FEATURE_LIST_DOC_ID")) throw new Error("FEATURE_LIST_DOC_ID is not set");
    const doc = await linear(opts, `query($id: String!) { document(id: $id) { content } }`, { id: env("FEATURE_LIST_DOC_ID") });
    writeFileSync(join(dir, "feature-list.md"), doc.document?.content ?? "");
    writeFileSync(join(dir, "existing.json"), JSON.stringify(await fetchExisting(opts)));
  } else if (cmd === "create") {
    const max = Number(env("PLAN_MAX") || 20);
    if (!Number.isInteger(max) || max < 0) throw new Error(`PLAN_MAX must be a whole number, got "${env("PLAN_MAX")}"`);
    const model = JSON.parse(readFileSync(join(dir, "model.json"), "utf8"));
    if (model.is_error) throw new Error("the planner model run failed");
    const existing = JSON.parse(readFileSync(join(dir, "existing.json"), "utf8")) as Existing[];
    const md = formatSummary(await run({ ...opts, modelOutput: String(model.result ?? ""), existing, max }));
    if (env("GITHUB_STEP_SUMMARY")) appendFileSync(env("GITHUB_STEP_SUMMARY"), md);
    console.log(md);
  } else throw new Error(`unknown command: ${cmd}`);
}
/* v8 ignore stop */
