import type { LastNight } from "@/lib/queries/live";
import styles from "./live.module.css";

export function LastNightPanel({ data }: { data: LastNight }) {
  return (
    <section aria-labelledby="last-night-heading" data-testid="last-night">
      <h2 id="last-night-heading">Last night</h2>
      {data.rows.length === 0 ? (
        <p>No runs yet.</p>
      ) : (
        <div className={styles.scroll} tabIndex={0} role="region" aria-labelledby="last-night-heading">
        <table className={styles.table}>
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
            {data.rows.map((r, i) => (
              <tr key={`${r.ticket}-${i}`}>
                <td>{r.ticket}</td>
                <td>{r.status}</td>
                <td>{r.prUrl ? <a href={r.prUrl}>PR</a> : "—"}</td>
                <td>{r.minutes}</td>
                <td>${r.costUsd}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Total</th>
              <td data-testid="total-minutes">{data.totalMinutes}</td>
              <td data-testid="total-cost">${data.totalCostUsd}</td>
            </tr>
          </tfoot>
        </table>
        </div>
      )}
    </section>
  );
}
