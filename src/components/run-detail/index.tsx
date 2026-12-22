import Link from "next/link";
import type { Run } from "@/db/schema";
import { outcomeLabel } from "@/lib/outcome";
import { formatFinishedAt, prUrl } from "@/lib/queries/runs";

const UNKNOWN = "unknown";
const panel = {
  background: "var(--panel-from, #0a1330)",
  border: "1px solid var(--accent, #4f86f7)",
  borderRadius: 8,
  padding: "1rem",
  fontFamily: "var(--font-mono, ui-monospace, monospace)",
} as const;
const link = { color: "var(--accent, #4f86f7)", overflowWrap: "anywhere" } as const;
const wrap = { overflowWrap: "anywhere", minWidth: 0 } as const;

// Inline styles cannot express :focus-visible, so scope the rule to the run detail page.
const focusCss =
  "[data-testid=run-page] a:focus-visible,[data-testid=run-page] button:focus-visible{outline:3px solid var(--accent-2, var(--accent, #4f86f7));outline-offset:2px}";

export function RunDetailView({ run, others, prTitle }: { run: Run; others: Run[]; prTitle: string | null }) {
  const url = prUrl(run.prNumber);
  const fields: [string, string, string][] = [
    ["Ticket", "ticket", run.ticket],
    ["Status", "status", run.status],
    ["Model", "model", run.model],
    ["Turns", "turns", String(run.turns)],
    ["Minutes", "minutes", String(run.minutes)],
    ["Cost (USD)", "cost", `$${Number(run.costUsd).toFixed(2)}`],
    ["Started (America/Detroit)", "started", formatFinishedAt(run.startedAt)],
    ["Finished (America/Detroit)", "finished", formatFinishedAt(run.finishedAt)],
    ["Outcome", "outcome", outcomeLabel(run)],
    // Only show a date when the run is known to be merged; never a made-up one.
    ["Merged at", "merged-at", run.merged === true && run.mergedAt ? formatFinishedAt(run.mergedAt) : UNKNOWN],
    ["Review", "review", run.reviewConclusion || UNKNOWN],
    ["Autofix rounds", "autofix", run.autofixRounds == null ? UNKNOWN : String(run.autofixRounds)],
    ["Lines changed", "lines", run.linesChanged == null ? UNKNOWN : String(run.linesChanged)],
  ];
  return (
    <main data-testid="run-page" style={wrap}>
      <style>{focusCss}</style>
      <p>
        <Link href="/runs" style={link}>← All runs</Link>
      </p>
      <h1 style={wrap}>Run {run.id}</h1>
      <dl style={{ ...panel, overflowX: "auto", boxSizing: "border-box", maxWidth: "100%" }} data-testid="run-detail">
        {fields.map(([label, key, value]) => (
          <div key={key} style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem 1rem" }}>
            <dt style={wrap}>{label}</dt>
            <dd style={{ ...wrap, margin: 0 }} data-testid={`run-${key}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {url && (
        <p data-testid="run-pr" style={wrap}>
          Pull request: <a href={url} style={link}>{prTitle}</a>
        </p>
      )}
      {others.length > 0 && (
        <section data-testid="other-runs">
          <h2>Other runs of this ticket</h2>
          <ul>
            {others.map((o) => (
              <li key={o.id} style={wrap}>
                <Link href={`/runs/${o.id}`} style={link}>Run {o.id}</Link> · {o.status} · {formatFinishedAt(o.startedAt)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
