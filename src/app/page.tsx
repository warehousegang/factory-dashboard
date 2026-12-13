import { createDb } from "@/db/client";
import { Hero } from "@/components/hero";
import { HeadlineStats } from "@/components/headline-stats";
import { getHomeStats } from "@/lib/queries/home";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const stats = await getHomeStats(db).finally(close);

  return (
    <main>
      <Hero />
      <HeadlineStats stats={stats} />
    </main>
  );
}
