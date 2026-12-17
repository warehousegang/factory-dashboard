import type { Run } from "@/db/schema";

export const OUTCOME_LABELS = ["merged", "not merged", "unknown"] as const;
export type OutcomeLabel = (typeof OUTCOME_LABELS)[number];

// `merged` is the single source of truth; mergedAt is deliberately ignored.
export function outcomeLabel(run: Pick<Run, "merged">): OutcomeLabel {
  if (run.merged === true) return "merged";
  if (run.merged === false) return "not merged";
  return "unknown";
}
