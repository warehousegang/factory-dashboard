import { createDb } from "@/db/client";
import { ChangelogCard } from "@/components/changelog/ChangelogCard";
import { getChangelog, summaryLine } from "@/lib/queries/changelog";

export const dynamic = "force-dynamic";

export default async function ChangelogPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const changelog = await getChangelog(db).finally(close);

  return (
    <main>
      <h1>Changelog</h1>
      {changelog.runCount === 0 ? (
        <p>Nothing built yet. The swarm runs nightly at about 1 a.m. Eastern.</p>
      ) : (
        <>
          <p data-testid="changelog-summary">{summaryLine(changelog)}</p>
          {changelog.nights.map((n) => (
            <section key={n.night} data-testid="changelog-night">
              <h2>Night of {n.night}</h2>
              <ul>{n.cards.map((c) => <ChangelogCard key={c.id} card={c} />)}</ul>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
