import type { HomeStats } from "@/lib/queries/home";

export function HeadlineStats({ stats }: { stats: HomeStats }) {
  const counters = [
    { id: "runs", label: "Agent runs", value: stats.runs.toLocaleString("en-US") },
    { id: "prs", label: "PRs opened", value: stats.prs.toLocaleString("en-US") },
    { id: "cost", label: "Total cost", value: stats.totalCost },
    { id: "avg-cost", label: "Average cost per PR", value: stats.avgCostPerPr },
  ];
  return (
    <section aria-label="Live counters">
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(10rem, 1fr))", gap: "1rem" }}>
        {counters.map((c) => (
          <div key={c.id} data-testid={`counter-${c.id}`}>
            <dt>{c.label}</dt>
            <dd style={{ margin: 0, fontSize: "1.75rem", fontWeight: 600 }}>{c.value}</dd>
          </div>
        ))}
      </dl>
      <p data-testid="last-night">
        Last night ({stats.lastNight.date}): {stats.lastNight.runs.toLocaleString("en-US")} runs
      </p>
    </section>
  );
}
