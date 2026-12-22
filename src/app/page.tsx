import { createDb } from "@/db/client";
import { Hero } from "@/components/hero";
import { HeadlineStats } from "@/components/headline-stats";
import { GolfTeaser } from "@/components/golf-teaser";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { COURSE } from "@/lib/golf/course";
import { getHomeStats } from "@/lib/queries/home";
import { getLatestRun } from "@/lib/runs";
import { isRecentlyFinished } from "@/lib/pipeline-animation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  let stats;
  let latest;
  let receipt = null;
  try {
    [stats, latest] = await Promise.all([getHomeStats(db), getLatestRun(db)]);
    try {
      receipt = await getPageReceiptForRoute(db, "/");
    } catch {
      receipt = null; // a missing receipt must never break the page
    }
  } finally {
    await close();
  }
  const live = isRecentlyFinished(latest?.finishedAt ?? null);

  return (
    <main>
      <Hero live={live}>
        <HeadlineStats stats={stats} />
      </Hero>
      <GolfTeaser holes={COURSE.length} />
      <PageReceipt receipt={receipt} />
    </main>
  );
}
