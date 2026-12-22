import Link from "next/link";
import type { NightSummary } from "@/lib/queries/night";
import { nightHeadline } from "@/lib/queries/night";
import { formatFinishedAt } from "@/lib/queries/runs";

const link = { color: "var(--accent, #4f86f7)", overflowWrap: "anywhere" } as const;
const wrap = { overflowWrap: "anywhere" } as const;

export function NightView({ night }: { night: NightSummary }) {
  const count = night.runs.length;
  return (
    <main style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <h1 style={wrap}>{nightHeadline(night)}</h1>
      <p style={wrap}>
        <span data-testid="night-run-count">{count} {count === 1 ? "run" : "runs"}</span>
        {" · "}
        <span data-testid="night-cost">${night.costUsd.toFixed(2)} total cost</span>
      </p>
      {count === 0 ? (
        <p data-testid="night-empty" style={wrap}>No runs this night.</p>
      ) : (
        <ul data-testid="night-runs" style={{ ...wrap, paddingInlineStart: "1.25rem" }}>
          {night.runs.map((r) => (
            <li key={r.id} style={wrap}>
              <Link href={`/runs/${r.id}`} style={link}>
                {r.ticket} · {r.status} · {formatFinishedAt(r.startedAt)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link href="/changelog" style={link}>Changelog</Link>
        {" · "}
        <Link href="/trends" style={link}>Trends</Link>
      </p>
    </main>
  );
}
