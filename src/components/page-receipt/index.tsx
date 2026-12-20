import type { PageReceipt as Receipt } from "@/lib/page-receipts";
import { REPO_URL } from "@/lib/queries/latest-run";

export function PageReceipt({ receipt }: { receipt: Receipt | null }) {
  if (!receipt) return null;
  const date = receipt.mergedAt.toISOString().slice(0, 10);
  const cost = Number(receipt.costUsd).toFixed(2);
  return (
    <p data-testid="page-receipt" style={{ color: "var(--muted, #8a94a6)", fontSize: "var(--text-sm, 0.875rem)", margin: 0 }}>
      This page was last built by {receipt.ticket} on {date} for ${cost}{" "}
      <a href={REPO_URL + "/pull/" + receipt.prNumber} style={{ color: "var(--accent, #6ea8ff)" }}>
        PR #{receipt.prNumber}
      </a>
    </p>
  );
}
