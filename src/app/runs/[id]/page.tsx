import { notFound } from "next/navigation";
import { createDb } from "@/db/client";
import { RunDetailView } from "@/components/run-detail";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { fetchPrTitles } from "@/lib/github-public";
import { getRunDetail, parseRunId, prTitleOrFallback } from "@/lib/queries/run-detail";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseRunId((await params).id);
  if (id === null) notFound();
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const detail = await getRunDetail(db, id).finally(close);
  if (!detail) notFound();
  const n = detail.run.prNumber;
  const prTitle = n ? prTitleOrFallback(n, await fetchPrTitles([n])) : null;
  let receipt = null;
  const receiptDb = createDb(process.env.DATABASE_URL ?? "");
  try {
    receipt = await getPageReceiptForRoute(receiptDb.db, "/runs/[id]");
  } catch {
    receipt = null; // a missing receipt must never break the page
  } finally {
    await receiptDb.close();
  }
  return (
    <>
      <RunDetailView run={detail.run} others={detail.others} prTitle={prTitle} />
      <PageReceipt receipt={receipt} />
    </>
  );
}
