import type { Run } from "@/db/schema";
import type { Totals } from "@/lib/queries/live";

const REPO = "https://github.com/warehousegang/factory-dashboard";

export function LastNight({ runs, totals }: { runs: Run[]; totals: Totals }) {
  return (
    <section>
      <h2>Last night</h2>
      {runs.length === 0 ? (
        <p>No runs yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Status</th>
              <th>PR</th>
              <th>Minutes</th>
              <th>Cost (USD)</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} data-testid="last-night-run">
                <td>{r.ticket}</td>
                <td>{r.status}</td>
                <td>{r.prNumber ? <a href={`${REPO}/pull/${r.prNumber}`}>#{r.prNumber}</a> : "—"}</td>
                <td>{r.minutes}</td>
                <td>{Number(r.costUsd).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr data-testid="last-night-totals">
              <th colSpan={3}>Total</th>
              <td>{totals.minutes}</td>
              <td>{totals.costUsd.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
