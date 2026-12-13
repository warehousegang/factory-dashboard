import { describe, expect, it } from "vitest";
import { allowedPaths } from "./pick-tickets";
import {
  type Existing,
  type Proposal,
  assertSonnet,
  formatSummary,
  parseProposals,
  plan,
  renderDescription,
  run,
} from "./plan-tickets";

const proposal = (over: Partial<Proposal> = {}): Proposal => ({
  title: "Trends page: weekly cost chart",
  why: "Thomas wants to see spend per week.",
  scenario: 2,
  allowedPaths: ["src/app/trends/page.tsx", "src/lib/queries/trends.ts"],
  testingNote: "Unit-test the query; one Playwright spec for the page.",
  acceptance: ["The page shows one bar per week.", "Weeks with no runs show $0."],
  failureCases: ["An empty runs table shows 'No runs yet', not an error."],
  testCommand: "npm test -- trends",
  forbidden: "Changing the runs schema.",
  evidence: "PR link, test output, screenshot.",
  dependsOn: [],
  ...over,
});

const existing = (over: Partial<Existing> = {}): Existing => ({
  identifier: "FAC-90",
  title: "Something else",
  description: "**Allowed paths:** `src/app/other/page.tsx`",
  stateType: "unstarted",
  ...over,
});

const json = (ps: unknown) => "Here is the plan:\n```json\n" + JSON.stringify(ps) + "\n```\n";

describe("parseProposals (FAC-32)", () => {
  it("P1. reads the JSON array from the model's fenced output", () => {
    expect(parseProposals(json([proposal()]))).toEqual([proposal()]);
  });

  it("P2. malformed output fails loudly: no JSON, bad JSON, wrong shape, missing failure case", () => {
    const bad = [
      "I could not plan anything.",
      "```json\n[{\"title\": \"x\",]\n```",
      json({ title: "not an array" }),
      json([{ ...proposal(), allowedPaths: "src/a.ts" }]),
      json([{ ...proposal(), scenario: 7 }]),
      json([{ ...proposal(), acceptance: [] }]),
      json([{ ...proposal(), failureCases: [] }]),
      json([{ ...proposal(), title: "" }]),
    ];
    for (const b of bad) expect(() => parseProposals(b), b).toThrow(/malformed planner output/);
  });
});

describe("renderDescription", () => {
  it("R1. writes a full task contract in the house format that the pick step can read", () => {
    const d = renderDescription(proposal(), 2);
    for (const h of ["**Why:**", "**Scenario:** 2", "**Allowed paths:**", "**Testing note:**", "**Acceptance**", "**Test command:** `npm test -- trends`", "**Forbidden:**", "**Evidence:**"]) {
      expect(d, h).toContain(h);
    }
    expect(d).toContain("1. The page shows one bar per week.\n2. Weeks with no runs show $0.\n3. Failure case (test first): An empty runs table shows 'No runs yet', not an error.");
    expect(allowedPaths(d)).toEqual(["src/app/trends/page.tsx", "src/lib/queries/trends.ts", "src/lib/queries/trends.test.ts"]);
  });
});

describe("plan", () => {
  it("T1. a proposal touching .github/ (or another protected path) is never agent-ready: it becomes scenario-4", () => {
    const r = plan([proposal({ title: "CI: cache Playwright", scenario: 1, allowedPaths: [".github/workflows/ci.yml"] })], [], 20);
    expect(r.create).toHaveLength(1);
    expect(r.create[0].labels).toEqual(["scenario-4"]);
    expect(r.create[0].description).toContain("**Scenario:** 4");
    const dir = plan([proposal({ title: "x", allowedPaths: [".github/"] })], [], 20);
    expect(dir.create[0].labels).toEqual(["scenario-4"]);
  });

  it("T2. two proposals with overlapping paths: the second is dropped", () => {
    const a = proposal({ title: "A", allowedPaths: ["src/lib/queries/"] });
    const b = proposal({ title: "B", allowedPaths: ["src/lib/queries/trends.ts"] });
    const r = plan([a, b], [], 20);
    expect(r.create.map((c) => c.proposal.title)).toEqual(["A"]);
    expect(r.dropped).toEqual([{ title: "B", reason: "allowed paths overlap A" }]);
  });

  it("T3. a feature already ticketed (same title, overlapping paths; open or done) is skipped", () => {
    for (const stateType of ["unstarted", "started", "completed"]) {
      const e = existing({ identifier: "FAC-77", title: "trends page: Weekly cost chart ", description: "**Allowed paths:** `src/app/trends/page.tsx`", stateType });
      const r = plan([proposal()], [e], 20);
      expect(r.create, stateType).toEqual([]);
      expect(r.skipped).toEqual([{ title: proposal().title, reason: "already ticketed as FAC-77" }]);
    }
  });

  it("T4. a canceled ticket with the same scope doesn't block; same title with other paths isn't a duplicate but must not overlap", () => {
    const canceled = existing({ title: proposal().title, description: "**Allowed paths:** `src/app/trends/page.tsx`", stateType: "canceled" });
    expect(plan([proposal()], [canceled], 20).create).toHaveLength(1);
    const otherPaths = existing({ title: proposal().title, description: "**Allowed paths:** `src/app/x.tsx`" });
    expect(plan([proposal()], [otherPaths], 20).create).toHaveLength(1);
  });

  it("T5. paths overlapping any open ticket drop the proposal", () => {
    const open = existing({ identifier: "FAC-60", description: "**Allowed paths:** `src/lib/queries/`" });
    expect(plan([proposal()], [open], 20).dropped).toEqual([{ title: proposal().title, reason: "allowed paths overlap FAC-60" }]);
    const done = existing({ identifier: "FAC-61", description: "**Allowed paths:** `src/lib/queries/`", stateType: "completed" });
    expect(plan([proposal()], [done], 20).create).toHaveLength(1);
  });

  it("T6. at most PLAN_MAX tickets; the rest are skipped", () => {
    const ps = [1, 2, 3].map((n) => proposal({ title: `T${n}`, allowedPaths: [`src/app/p${n}/page.tsx`] }));
    const r = plan(ps, [], 2);
    expect(r.create.map((c) => c.proposal.title)).toEqual(["T1", "T2"]);
    expect(r.skipped).toEqual([{ title: "T3", reason: "over PLAN_MAX (2)" }]);
  });

  it("T7. normal tickets get agent-ready and their scenario label; dependencies become blockedBy", () => {
    const a = proposal({ title: "A", scenario: 1, allowedPaths: ["src/a.ts"] });
    const b = proposal({ title: "B", scenario: 3, allowedPaths: ["src/b.ts"], dependsOn: ["A", "FAC-12"] });
    const r = plan([a, b], [existing({ identifier: "FAC-12" })], 20);
    expect(r.create.map((c) => c.labels)).toEqual([["agent-ready", "scenario-1"], ["agent-ready", "scenario-3"]]);
    expect(r.create[1].blockedBy).toEqual(["A", "FAC-12"]);
  });

  it("T8. a proposal depending on one that was dropped or unknown is skipped", () => {
    const a = proposal({ title: "A", allowedPaths: ["src/a.ts"] });
    const a2 = proposal({ title: "A2", allowedPaths: ["src/a.ts"] });
    const b = proposal({ title: "B", allowedPaths: ["src/b.ts"], dependsOn: ["A2"] });
    const c = proposal({ title: "C", allowedPaths: ["src/c.ts"], dependsOn: ["Nope"] });
    const r = plan([a, a2, b, c], [], 20);
    expect(r.create.map((x) => x.proposal.title)).toEqual(["A"]);
    expect(r.skipped).toEqual([
      { title: "B", reason: "depends on A2, which is not being created" },
      { title: "C", reason: "depends on Nope, which is not being created" },
    ]);
  });
});

describe("formatSummary", () => {
  it("S1. lists tickets created, skipped (with reason) and dropped", () => {
    const md = formatSummary(
      { created: [{ identifier: "FAC-95", title: "A" }], skipped: [{ title: "B", reason: "already ticketed as FAC-1" }], dropped: [{ title: "C", reason: "allowed paths overlap A" }] },
    );
    expect(md).toContain("- FAC-95: A");
    expect(md).toContain("- B: already ticketed as FAC-1");
    expect(md).toContain("- C: allowed paths overlap A");
  });
});

describe("assertSonnet", () => {
  it("M1. the planner runs Sonnet only, never Opus", () => {
    expect(() => assertSonnet("claude-sonnet-5-5")).not.toThrow();
    expect(() => assertSonnet("claude-opus-5-5")).toThrow(/Sonnet only/);
  });
});

// A fake Linear: records every call, answers team lookup and creates.
function fakeLinear() {
  const calls: { query: string; variables: Record<string, unknown>; auth: string }[] = [];
  let n = 100;
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    calls.push({ query, variables, auth: (init.headers as Record<string, string>).Authorization });
    if (query.includes("teams(")) {
      const labels = ["agent-ready", "scenario-1", "scenario-2", "scenario-3", "scenario-4"].map((name) => ({ id: `l-${name}`, name }));
      return Response.json({ data: { teams: { nodes: [{ id: "team-fac", labels: { nodes: labels }, states: { nodes: [{ id: "s-todo", name: "Todo" }] } }] } } });
    }
    if (query.includes("issueCreate")) {
      n += 1;
      return Response.json({ data: { issueCreate: { success: true, issue: { id: `uuid-${n}`, identifier: `FAC-${n}` } } } });
    }
    if (query.includes("issueRelationCreate")) return Response.json({ data: { issueRelationCreate: { success: true } } });
    return Response.json({ errors: [{ message: "unexpected" }] });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe("run", () => {
  it("T9. malformed model output creates no tickets and fails loudly", async () => {
    const { calls, fetchImpl } = fakeLinear();
    await expect(run({ modelOutput: "Sorry, no plan.", existing: [], max: 20, apiKey: "lin_k", fetchImpl })).rejects.toThrow(/malformed planner output/);
    expect(calls).toEqual([]);
  });

  it("T10. creates Todo tickets with label ids in the FAC team, then blocks links; key only in the header", async () => {
    const { calls, fetchImpl } = fakeLinear();
    const a = proposal({ title: "A", scenario: 1, allowedPaths: ["src/a.ts"] });
    const b = proposal({ title: "B", allowedPaths: ["src/b.ts"], dependsOn: ["A"] });
    const out = await run({ modelOutput: json([a, b]), existing: [], max: 20, apiKey: "lin_k", fetchImpl });
    expect(out.created).toEqual([{ identifier: "FAC-101", title: "A" }, { identifier: "FAC-102", title: "B" }]);
    const creates = calls.filter((c) => c.query.includes("issueCreate"));
    expect(creates[0].variables.input).toMatchObject({ teamId: "team-fac", stateId: "s-todo", title: "A", labelIds: ["l-agent-ready", "l-scenario-1"] });
    const rel = calls.find((c) => c.query.includes("issueRelationCreate"));
    expect(rel?.variables.input).toEqual({ issueId: "uuid-101", relatedIssueId: "uuid-102", type: "blocks" });
    for (const c of calls) {
      expect(c.auth).toBe("lin_k");
      expect(JSON.stringify(c.variables)).not.toContain("lin_k");
    }
  });
});
