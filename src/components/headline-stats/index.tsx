import type { HomeStats } from "@/lib/queries/home";
import styles from "./headline-stats.module.css";

function money(v: string) {
  return v === "—" ? v : `$${v}`;
}

export function HeadlineStats({ stats }: { stats: HomeStats }) {
  const items = [
    { id: "runs", label: "Agent runs", value: String(stats.runs) },
    { id: "prs", label: "PRs opened", value: String(stats.prs) },
    { id: "cost", label: "Total cost", value: money(stats.totalCost) },
    { id: "avg", label: "Avg cost per PR", value: money(stats.avgCostPerPr) },
  ];
  return (
    <>
      <dl className={styles.grid}>
        {items.map((i) => (
          <div key={i.id} className={styles.card}>
            <dt>{i.label}</dt>
            <dd data-testid={`counter-${i.id}`}>{i.value}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.night} aria-label="Last night">
        <h2>Last night</h2>
        <p data-testid="last-night">
          {stats.lastNight.runs} {stats.lastNight.runs === 1 ? "run" : "runs"} started overnight, evening of{" "}
          <time dateTime={stats.lastNight.date}>{stats.lastNight.date}</time> (6 p.m.–6 a.m. Detroit)
        </p>
        {stats.latestTicket && (
          <p>
            Latest run: <span data-testid="latest-run-ticket">{stats.latestTicket}</span>
          </p>
        )}
      </section>
    </>
  );
}
