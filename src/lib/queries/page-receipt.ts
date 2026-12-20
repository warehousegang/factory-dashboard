import type { Db } from "@/db/client";
import { runs } from "@/db/schema";
import { type PageReceipt, getPageReceipts } from "../page-receipts";

// The receipt for one route (e.g. "/trends"), or null when no merged run touched it.
export async function getPageReceiptForRoute(
  db: Db,
  route: string,
  fetchFiles?: (prNumber: number) => Promise<string[] | null>,
): Promise<PageReceipt | null> {
  try {
    const rows = await db.select().from(runs);
    const receipts = await getPageReceipts(rows, fetchFiles);
    return receipts[route] ?? null;
  } catch {
    return null;
  }
}
