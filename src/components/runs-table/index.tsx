import Link from "next/link";
import type { RunsPage, StatusCount } from "@/lib/queries/runs";
import { outcomeLabel } from "@/lib/outcome";
import { formatFinishedAt, prUrl } from "@/lib/queries/runs";
import styles from "./runs-table.module.css";

function href(page: number, status: string | null): string {
  const q = new URLSearchParams();
  if (status) q.set("status", status);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `/runs?${s}` : "/runs";
}

export function RunsTable({ data, counts }: { data: RunsPage; counts: StatusCount[] }) {
  const { rows, page, pageCount, status } = data;
  const all = counts.reduce((n, c) => n + c.count, 0);
  return (
    <>
      <nav aria-label="Filter by status" data-testid="status-filter" className={styles.filter}>
        <Link href="/runs" aria-current={status === null ? "true" : undefined} className={styles.chip}>
          All ({all})
        </Link>
        {counts.map((c) => (
          <Link
            key={c.status}
            href={href(1, c.status)}
            aria-current={status === c.status ? "true" : undefined}
            className={styles.chip}
          >
            {c.status} ({c.count})
          </Link>
        ))}
      </nav>
      <div className={styles.scroll} role="region" aria-label="Runs table" tabIndex={0}>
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
      </div>
      <nav aria-label="Pagination" className={styles.pager}>
        {page > 1 && <Link href={href(page - 1, status)}>Previous</Link>}
        <span>
          {" "}Page {page} of {pageCount}{" "}
        </span>
        {page < pageCount && <Link href={href(page + 1, status)}>Next</Link>}
      </nav>
    </>
  );
}
