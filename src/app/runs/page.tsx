import { createDb } from "@/db/client";
import { RunsTable } from "@/components/runs-table";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { getRunsPage, getStatusCounts, parsePage } from "@/lib/queries/runs";

export const dynamic = "force-dynamic";

export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; status?: string | string[] }>;
}) {
  const { page, status } = await searchParams;
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  let data, counts;
  let receipt = null;
  try {
    [data, counts] = await Promise.all([getRunsPage(db, parsePage(page), status), getStatusCounts(db)]);
    try {
      receipt = await getPageReceiptForRoute(db, "/runs");
    } catch {
      receipt = null; // a missing receipt must never break the page
    }
  } finally {
    await close();
  }

  return (
    <main>
      <h1>Runs</h1>
      {counts.length === 0 ? <p>No runs yet.</p> : <RunsTable data={data} counts={counts} />}
      <PageReceipt receipt={receipt} />
    </main>
  );
}
