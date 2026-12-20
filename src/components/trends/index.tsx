import { type Night, nightsSummary } from "@/lib/queries/trends";

const mono = "var(--font-mono, ui-monospace, monospace)";
const W = 320;
const H = 140;
const PAD = { l: 44, r: 8, t: 8, b: 22 };

type ChartDef = { id: string; title: string; unit: string; value: (n: Night) => number | null; format: (v: number) => string };

const CHARTS: ChartDef[] = [
  { id: "runs", title: "Runs per night", unit: "Runs", value: (n) => n.runs, format: (v) => String(v) },
  { id: "prs", title: "PRs opened per night", unit: "PRs", value: (n) => n.prs, format: (v) => String(v) },
  { id: "cost", title: "Cost per night (USD)", unit: "Cost (USD)", value: (n) => n.cost, format: (v) => `$${v.toFixed(2)}` },
  { id: "success", title: "Success rate per night", unit: "Success rate", value: (n) => n.successRate, format: (v) => `${v.toFixed(0)}%` },
  { id: "merged", title: "PRs merged per night", unit: "PRs merged", value: (n) => n.merged, format: (v) => String(v) },
  { id: "cost-per-merged", title: "Cost per merged PR (USD)", unit: "Cost per merged PR (USD)", value: (n) => n.costPerMerged, format: (v) => `$${v.toFixed(2)}` },
];

function Chart({ def, nights }: { def: ChartDef; nights: Night[] }) {
  const values = nights.map(def.value).filter((v): v is number => v !== null);
  const show = (v: number | null) => (v === null ? "n/a" : def.format(v));
  const max = Math.max(...values, 0);
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const slot = innerW / nights.length;
  const barW = Math.max(1, slot * 0.7);
  const first = nights[0].night;
  const last = nights[nights.length - 1].night;
  return (
    <figure data-testid={`trend-chart-${def.id}`} style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>
      <figcaption style={{ fontFamily: mono, color: "var(--accent, #4f86f7)", marginBottom: "0.25rem" }}>{def.title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${def.title}: ${nights.length} nights, max ${def.format(max)}`} style={{ width: "100%", height: "auto" }}>
        <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + innerH} stroke="var(--muted, #a9b4c8)" strokeWidth={1} />
        <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + innerH} y2={PAD.t + innerH} stroke="var(--muted, #a9b4c8)" strokeWidth={1} />
        <text x={PAD.l - 4} y={PAD.t + 8} textAnchor="end" fontSize={9} fontFamily={mono} fill="var(--muted, #a9b4c8)">
          {def.format(max)}
        </text>
        {nights.map((n, i) => {
          const v = def.value(n);
          if (v === null) return null;
          const h = max > 0 ? (v / max) * innerH : 0;
          return (
            <rect key={n.night} x={PAD.l + i * slot + (slot - barW) / 2} y={PAD.t + innerH - h} width={barW} height={h} fill="var(--accent, #4f86f7)">
              <title>{`${n.night}: ${show(v)}`}</title>
            </rect>
          );
        })}
        <text x={PAD.l} y={H - 6} fontSize={9} fontFamily={mono} fill="var(--muted, #a9b4c8)">
          {first}
        </text>
        <text x={W - PAD.r} y={H - 6} textAnchor="end" fontSize={9} fontFamily={mono} fill="var(--muted, #a9b4c8)">
          {last}
        </text>
      </svg>
      <details>
        <summary style={{ color: "var(--muted, #a9b4c8)", fontFamily: mono, fontSize: "0.85rem" }}>Table version</summary>
        <div style={{ overflowX: "auto", maxWidth: "100%" }}>
        <table style={{ fontFamily: mono, fontSize: "0.85rem" }}>
          <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{def.title}</caption>
          <thead>
            <tr>
              <th scope="col">Night</th>
              <th scope="col">{def.unit}</th>
            </tr>
          </thead>
          <tbody>
            {nights.map((n) => (
              <tr key={n.night}>
                <td>{n.night}</td>
                <td>{show(def.value(n))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </details>
    </figure>
  );
}

export function TrendsView({ nights }: { nights: Night[] }) {
  if (nights.length === 0) {
    return (
      <p data-testid="trends-empty" style={{ overflowWrap: "anywhere", color: "var(--muted, #a9b4c8)" }}>
        No runs yet. Trends appear after the first night.
      </p>
    );
  }
  const summary = nightsSummary({
    nights: nights.length,
    runs: nights.reduce((a, n) => a + n.runs, 0),
    prs: nights.reduce((a, n) => a + n.prs, 0),
    cost: nights.reduce((a, n) => a + n.cost, 0),
  });
  return (
    <>
      <p data-testid="trends-summary" style={{ overflowWrap: "anywhere", fontFamily: mono, color: "var(--accent-2, #7ef0c8)" }}>
        {summary}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", gap: "1.5rem" }}>
        {CHARTS.map((c) => (
          <Chart key={c.id} def={c} nights={nights} />
        ))}
      </div>
    </>
  );
}
