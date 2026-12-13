import Link from "next/link";
import type { RunsPage } from "@/lib/queries/runs";
import { formatFinishedAt, prUrl } from "@/lib/queries/runs";

export function RunsTable({ data }: { data: RunsPage }) {
  const { rows, page, pageCount } = data;
  return (
    <>
      <table data-testid="runs-table">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>PR</th>
            <th>Status</th>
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
                <td>{r.ticket}</td>
                <td>{url ? <a href={url}>#{r.prNumber}</a> : "—"}</td>
                <td>{r.status}</td>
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
        {page > 1 && <Link href={`/runs?page=${page - 1}`}>Previous</Link>}
        <span>
          {" "}Page {page} of {pageCount}{" "}
        </span>
        {page < pageCount && <Link href={`/runs?page=${page + 1}`}>Next</Link>}
      </nav>
    </>
  );
}
