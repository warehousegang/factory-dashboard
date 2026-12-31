import Link from "next/link";
import type { Records } from "@/lib/queries/records";

const mono = "var(--font-mono, ui-monospace, monospace)";

type RunRecord = Records["cheapestMerged"];

const big = { fontFamily: mono, color: "var(--accent-2, #7ef0c8)", fontSize: "1.5rem", margin: 0 } as const;

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section data-testid={`record-${id}`} style={{ border: "1px solid var(--muted, #a9b4c8)", borderRadius: 8, padding: "1rem" }}>
      <h2 style={{ fontFamily: mono, color: "var(--accent, #4f86f7)", fontSize: "1rem", marginTop: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

function NoData() {
  return <p style={{ color: "var(--muted, #a9b4c8)", margin: 0 }}>No data yet</p>;
}

function RunBlock({ id, title, record, format }: { id: string; title: string; record: RunRecord; format: (v: number) => string }) {
  return (
    <Block id={id} title={title}>
      {record === null ? (
        <NoData />
      ) : (
        <>
          <p style={big}>{format(record.value)}</p>
          <p style={{ margin: "0.25rem 0 0" }}>
            <Link href={`/runs/${record.runId}`}>{record.ticket}</Link>
          </p>
        </>
      )}
    </Block>
  );
}

export function RecordsView({ records }: { records: Records }) {
  const { rate, merged, firstTry } = records.firstTryRate;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem" }}>
      <RunBlock id="cheapest" title="Cheapest merged PR" record={records.cheapestMerged} format={(v) => `$${v.toFixed(2)}`} />
      <RunBlock id="priciest" title="Priciest run" record={records.priciest} format={(v) => `$${v.toFixed(2)}`} />
      <RunBlock id="fastest" title="Fastest PR" record={records.fastest} format={(v) => `${v} min`} />
      <RunBlock id="turns" title="Most turns" record={records.mostTurns} format={(v) => `${v} turns`} />
      <Block id="first-try" title="First-try merge rate">
        {rate === null || !Number.isFinite(rate) ? (
          <NoData />
        ) : (
          <p style={big}>{`${Math.round(rate * 1000) / 10}% · ${firstTry} of ${merged} merged PRs`}</p>
        )}
      </Block>
      <Block id="lines" title="Total lines shipped">
        <p style={big}>{records.linesShipped}</p>
      </Block>
    </div>
  );
}
