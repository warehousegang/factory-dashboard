import Link from "next/link";
import { type Failures, STATUS_EXPLANATIONS, summaryLine } from "@/lib/queries/failures";
import { formatFinishedAt } from "@/lib/queries/runs";
import styles from "./failures.module.css";

const mono = "var(--font-mono, ui-monospace, monospace)";

export function FailuresView({ data }: { data: Failures }) {
  if (data.failed === 0) {
    return (
      <p data-testid="failures-empty" style={{ overflowWrap: "anywhere", color: "var(--muted, #a9b4c8)" }}>
        No failures yet.
      </p>
    );
  }
  return (
    <>
      <p data-testid="failures-summary" style={{ overflowWrap: "anywhere" }}>{summaryLine(data.failed, data.total, data.cost)}</p>
      {data.sections.map((s) => (
        <section key={s.status} data-testid={`failures-${s.status}`} style={{ margin: "1.5rem 0", minWidth: 0 }}>
          <h2 style={{ fontFamily: mono, color: "var(--accent, #4f86f7)" }}>{s.status}</h2>
          <p style={{ color: "var(--muted, #a9b4c8)" }}>{STATUS_EXPLANATIONS[s.status]}</p>
          <div style={{ overflowX: "auto", maxWidth: "100%" }}>
          <table style={{ fontFamily: mono }}>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Started (America/Detroit)</th>
                <th>Minutes</th>
                <th>Cost (USD)</th>
                <th>Run</th>
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.id} data-testid="failure-row">
                  <td style={{ overflowWrap: "anywhere" }}>{r.ticket}</td>
                  <td>{formatFinishedAt(r.startedAt)}</td>
                  <td>{r.minutes}</td>
                  <td>${Number(r.costUsd).toFixed(2)}</td>
                  <td>
                    <Link className={styles.link} href={`/runs/${r.id}`}>Details</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {s.more > 0 && <p data-testid="failures-more">and {s.more} more</p>}
        </section>
      ))}
    </>
  );
}
