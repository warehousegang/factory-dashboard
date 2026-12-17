import Link from "next/link";
import type { RunsPage, StatusCount } from "@/lib/queries/runs";
import { outcomeLabel } from "@/lib/outcome";
import { formatFinishedAt, prUrl } from "@/lib/queries/runs";

function href(page: number, status: string | null): string {
  const q = new URLSearchParams();
  if (status) q.set("status", status);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `/runs?${s}` : "/runs";
}

function chipStyle(active: boolean): React.CSSProperties {
  return {
    display: "inline-block",
    padding: "0.25rem 0.75rem",
    marginRight: "0.5rem",
    borderRadius: "999px",
    fontFamily: "var(--font-mono, ui-monospace, monospace)",
    textDecoration: "none",
    border: "1px solid var(--accent, #4f86f7)",
    background: active ? "var(--accent, #4f86f7)" : "transparent",
    color: active ? "#fff" : "var(--muted, #a9b4c8)",
    fontWeight: active ? 700 : 400,
  };
}

export function RunsTable({ data, counts }: { data: RunsPage; counts: StatusCount[] }) {
  const { rows, page, pageCount, status } = data;
  const all = counts.reduce((n, c) => n + c.count, 0);
  return (
    <>
      <nav aria-label="Filter by status" data-testid="status-filter" style={{ margin: "1rem 0" }}>
        <Link href="/runs" aria-current={status === null ? "true" : undefined} style={chipStyle(status === null)}>
          All ({all})
        </Link>
        {counts.map((c) => (
          <Link
            key={c.status}
            href={href(1, c.status)}
            aria-current={status === c.status ? "true" : undefined}
            style={chipStyle(status === c.status)}
          >
            {c.status} ({c.count})
          </Link>
        ))}
      </nav>
      <table data-testid="runs-table">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>PR</th>
            <th>Status</th>
            <th>Outcome</th>
            <th>Turns</th>
            <th>Minutes</th>
            <th>Cost (USD)</th>
            <th>Model</th>
            <th>Finished at (America/Detroit)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const url = prUrl(r.prNumber);
            return (
              <tr key={r.id} data-testid="run-row">
                <td>
                  <Link href={`/runs/${r.id}`}>{r.ticket}</Link>
                </td>
                <td>{url ? <a href={url}>#{r.prNumber}</a> : "—"}</td>
                <td>{r.status}</td>
                <td data-testid="run-outcome">{outcomeLabel(r)}</td>
                <td>{r.turns}</td>
                <td>{r.minutes}</td>
                <td>${Number(r.costUsd).toFixed(2)}</td>
                <td>{r.model}</td>
                <td>{formatFinishedAt(r.finishedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <nav aria-label="Pagination">
        {page > 1 && <Link href={href(page - 1, status)}>Previous</Link>}
        <span>
          {" "}Page {page} of {pageCount}{" "}
        </span>
        {page < pageCount && <Link href={href(page + 1, status)}>Next</Link>}
      </nav>
    </>
  );
}
