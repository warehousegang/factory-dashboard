import { createDb } from "@/db/client";
import { ChangelogView } from "@/components/changelog";
import { getChangelog } from "@/lib/queries/changelog";

export const dynamic = "force-dynamic";

export default async function ChangelogPage() {
  // A failed read throws, so Next.js shows its error page instead of the empty state.
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const changelog = await getChangelog(db).finally(close);
  return (
    <main>
      <h1>Changelog</h1>
      <ChangelogView changelog={changelog} />
    </main>
  );
}
