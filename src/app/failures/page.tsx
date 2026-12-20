import { createDb } from "@/db/client";
import { FailuresView } from "@/components/failures";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { getFailures } from "@/lib/queries/failures";

export const dynamic = "force-dynamic";

export default async function FailuresPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  let data;
  let receipt = null;
  try {
    data = await getFailures(db);
    try {
      receipt = await getPageReceiptForRoute(db, "/failures");
    } catch {
      receipt = null; // a missing receipt must never break the page
    }
  } finally {
    await close();
  }

  return (
    <main>
      <h1>Failures</h1>
      <FailuresView data={data} />
      <PageReceipt receipt={receipt} />
    </main>
  );
}
