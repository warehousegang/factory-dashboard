import { createDb } from "@/db/client";
import { TrendsView } from "@/components/trends";
import { getTrends } from "@/lib/queries/trends";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const nights = await getTrends(db).finally(close);

  return (
    <main>
      <h1>Trends</h1>
      <TrendsView nights={nights} />
    </main>
  );
}
