import { unstable_cache } from "next/cache";
import { Hero } from "@/components/hero/hero";
import { HeadlineStats } from "@/components/headline-stats/headline-stats";
import { createDb } from "@/db/client";
import { getHomeStats } from "@/lib/queries/home";

// Rendered per request (no DB at build time); the query result is cached for at most 5 minutes.
export const dynamic = "force-dynamic";

const loadStats = unstable_cache(
  async () => {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    return getHomeStats(db).finally(close);
  },
  ["home-stats"],
  { revalidate: 300 },
);

export default async function Home() {
  const stats = await loadStats();
  return (
    <main>
      <Hero />
      <HeadlineStats stats={stats} />
    </main>
  );
}
