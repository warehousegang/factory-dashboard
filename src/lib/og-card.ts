export const OG_ALT = "agent swarm: a website built every night by an AI agent swarm";
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_LABEL = "OPEN SOURCE · BUILT NIGHTLY BY AI AGENTS";

export type OgStats = { runs: number; prs: number; totalCost: string };

/** "<runs> runs · <prs> PRs · $<cost>", or null when stats are unavailable. */
export function buildNumbersLine(stats: OgStats | null): string | null {
  if (!stats) return null;
  const runs = `${stats.runs} ${stats.runs === 1 ? "run" : "runs"}`;
  const prs = `${stats.prs} ${stats.prs === 1 ? "PR" : "PRs"}`;
  return `${runs} · ${prs} · $${stats.totalCost}`;
}

/** Runs the read; any failure yields null so the card renders without numbers. */
export async function loadOgStats(read: () => Promise<OgStats>): Promise<OgStats | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}
