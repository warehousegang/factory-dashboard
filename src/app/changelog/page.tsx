import { createDb } from "@/db/client";
import { ChangelogView } from "@/components/changelog";
import { type Changelog, getChangelog } from "@/lib/queries/changelog";

export const dynamic = "force-dynamic";

export default async function ChangelogPage() {
  let changelog: Changelog = { nights: [], runCount: 0, totalCostUsd: 0 };
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    changelog = await getChangelog(db).finally(close);
  } catch {
    // fall through to the empty state
  }
  return (
    <main>
      <h1>Changelog</h1>
      <ChangelogView changelog={changelog} />
    </main>
  );
}
