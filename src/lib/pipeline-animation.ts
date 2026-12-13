export type Stage = "pick" | "build" | "review" | "merge";

export const STAGES: readonly Stage[] = ["pick", "build", "review", "merge"];

const DAY_MS = 24 * 60 * 60 * 1000;

function clamp01(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return Math.min(1, Math.max(0, p));
}

export function stageAt(progress: number): Stage {
  const p = clamp01(progress);
  return STAGES[Math.min(STAGES.length - 1, Math.floor(p * STAGES.length))];
}

export function tokenLabel(progress: number): "ticket" | "PR" {
  return clamp01(progress) < 0.5 ? "ticket" : "PR";
}

// Horizontal position (percent of track) of the token; PICK and MERGE chip centres at the ends.
export function tokenX(progress: number): number {
  return 12.5 + 75 * clamp01(progress);
}

export function trailPositions(progress: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => tokenX(progress - 0.05 * (i + 1)));
}

export function isRecentlyFinished(finishedAt: Date | null, now: Date = new Date()): boolean {
  return finishedAt !== null && now.getTime() - finishedAt.getTime() < DAY_MS;
}
