import { type Changelog, changelogHeadline } from "@/lib/queries/changelog";

const wrap = { overflowWrap: "anywhere", minWidth: 0 } as const;

// Inline styles cannot express :focus-visible, so scope the rule to the changelog.
const focusCss =
  "[data-testid=changelog-card] a:focus-visible,[data-testid=changelog-card] button:focus-visible,[data-testid=changelog-card] summary:focus-visible{outline:3px solid var(--accent, #4f86f7);outline-offset:2px}";

export function ChangelogView({ changelog }: { changelog: Changelog }) {
  const headline = changelogHeadline(changelog);
  if (headline.kind === "empty")
    return (
      <p data-testid="changelog-empty" style={wrap}>
        {headline.text}
      </p>
    );
  return (
    <>
      <style>{focusCss}</style>
      <p data-testid="changelog-summary" style={wrap}>
        {headline.text}
      </p>
      {changelog.nights.map((n) => (
        <section key={n.night} data-testid="changelog-night" aria-label={"Night of " + n.night} style={wrap}>
          <h2 style={wrap}>Night of {n.night}</h2>
          <ul
            style={{
              listStyle: "none",
              padding: 0,
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              gap: "0.75rem",
            }}
          >
            {n.cards.map((c) => (
              <li
                key={c.ticket + "-" + c.prNumber}
                data-testid="changelog-card"
                style={{ border: "1px solid #8884", borderRadius: 8, padding: "0.75rem", ...wrap }}
              >
                <strong>{c.ticket}</strong> · <a href={c.prUrl}>{c.title}</a>
                <div style={wrap}>
                  {c.status} · {c.model} · {c.minutes} min · ${c.cost}
                </div>
                <div data-testid="changelog-outcome" style={wrap}>
                  {c.outcome}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
