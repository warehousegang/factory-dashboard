import type { Db } from "@/db/client";
import type { Run } from "@/db/schema";
import { getLatestRun } from "../runs";

export const REPO_URL = "https://github.com/warehousegang/factory-dashboard";

export type FooterReceipt = { text: string; prUrl: string | null };

export function footerReceipt(run: Run | null): FooterReceipt {
  if (!run) return { text: "Built by an AI agent swarm. First run coming soon.", prUrl: null };
  const cost = Number(run.costUsd).toFixed(2);
  const date = run.startedAt.toISOString().slice(0, 10);
  return {
    text: `Built by an AI agent swarm. Latest run: ${run.ticket} · ${run.status} · $${cost} · ${date}`,
    prUrl: run.prNumber ? `${REPO_URL}/pull/${run.prNumber}` : null,
  };
}

export async function getFooterReceipt(db: Db): Promise<FooterReceipt> {
  return footerReceipt(await getLatestRun(db));
}
