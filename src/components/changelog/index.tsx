import { type Changelog, changelogHeadline } from "@/lib/queries/changelog";

export function ChangelogView({ changelog }: { changelog: Changelog }) {
  const headline = changelogHeadline(changelog);
  if (headline.kind === "empty") return <p data-testid="changelog-empty">{headline.text}</p>;
  return (
    <>
      <p data-testid="changelog-summary">{headline.text}</p>
      {changelog.nights.map((n) => (
        <section key={n.night} data-testid="changelog-night" aria-label={"Night of " + n.night}>
          <h2>Night of {n.night}</h2>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
            {n.cards.map((c) => (
              <li
                key={c.ticket + "-" + c.prNumber}
                data-testid="changelog-card"
                style={{ border: "1px solid #8884", borderRadius: 8, padding: "0.75rem" }}
              >
                <strong>{c.ticket}</strong> · <a href={c.prUrl}>{c.title}</a>
                <div>
                  {c.status} · {c.model} · {c.minutes} min · ${c.cost}
                </div>
                <div data-testid="changelog-outcome">{c.outcome}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
