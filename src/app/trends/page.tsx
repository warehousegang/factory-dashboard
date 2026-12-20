import { createDb } from "@/db/client";
import { TrendsView } from "@/components/trends";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { getTrends } from "@/lib/queries/trends";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  let nights;
  let receipt = null;
  try {
    nights = await getTrends(db);
    try {
      receipt = await getPageReceiptForRoute(db, "/trends");
    } catch {
      receipt = null; // a missing receipt must never break the page
    }
  } finally {
    await close();
  }

  return (
    <main>
      <h1>Trends</h1>
      <TrendsView nights={nights} />
      <PageReceipt receipt={receipt} />
    </main>
  );
}
