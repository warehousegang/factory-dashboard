import Link from "next/link";
import type { NightSummary } from "@/lib/queries/night";
import { nightHeadline } from "@/lib/queries/night";
import { formatFinishedAt } from "@/lib/queries/runs";

const link = { color: "var(--accent, #4f86f7)" } as const;

export function NightView({ night }: { night: NightSummary }) {
  const count = night.runs.length;
  return (
    <main>
      <h1>{nightHeadline(night)}</h1>
      <p>
        <span data-testid="night-run-count">{count} {count === 1 ? "run" : "runs"}</span>
        {" · "}
        <span data-testid="night-cost">${night.costUsd.toFixed(2)} total cost</span>
      </p>
      <ul data-testid="night-runs">
        {night.runs.map((r) => (
          <li key={r.id}>
            <Link href={`/runs/${r.id}`} style={link}>
              {r.ticket} · {r.status} · {formatFinishedAt(r.startedAt)}
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/changelog" style={link}>Changelog</Link>
        {" · "}
        <Link href="/trends" style={link}>Trends</Link>
      </p>
    </main>
  );
}
