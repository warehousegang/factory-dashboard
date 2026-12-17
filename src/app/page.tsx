import { createDb } from "@/db/client";
import { Hero } from "@/components/hero";
import { HeadlineStats } from "@/components/headline-stats";
import { GolfTeaser } from "@/components/golf-teaser";
import { COURSE } from "@/lib/golf/course";
import { getHomeStats } from "@/lib/queries/home";
import { getLatestRun } from "@/lib/runs";
import { isRecentlyFinished } from "@/lib/pipeline-animation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [stats, latest] = await Promise.all([getHomeStats(db), getLatestRun(db)]).finally(close);
  const live = isRecentlyFinished(latest?.finishedAt ?? null);

  return (
    <main>
      <Hero live={live}>
        <HeadlineStats stats={stats} />
      </Hero>
      <GolfTeaser holes={COURSE.length} />
    </main>
  );
}
