import type { Run } from "@/db/schema";
import { formatCost, formatFinishedAt, prUrl } from "@/lib/queries/runs";

export function RunsTable({ rows }: { rows: Run[] }) {
  return (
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
        {rows.map((r) => (
          <tr key={r.id} data-testid="run-row">
            <td data-testid="run-ticket">{r.ticket}</td>
            <td>{r.prNumber == null ? "—" : <a href={prUrl(r.prNumber)}>#{r.prNumber}</a>}</td>
            <td>{r.status}</td>
            <td>{r.turns}</td>
            <td>{r.minutes}</td>
            <td>{formatCost(r.costUsd)}</td>
            <td>{r.model}</td>
            <td>{formatFinishedAt(r.finishedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
