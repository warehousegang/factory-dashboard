import type { HomeStats } from "./queries/home";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://thomashoward.dev",
} as const;

export type StatsBody = {
  runs: number;
  prs: number;
  totalCostUsd: number;
  avgCostPerPrUsd: number | null;
  lastNight: { date: string; runs: number };
  latestTicket: string | null;
  generatedAt: string;
};

export type StatsResult = {
  status: number;
  headers: Record<string, string>;
  body: StatsBody | { error: "unavailable" };
};

const money = (value: string): number => Number(Number(value).toFixed(2));

export function shapeStats(stats: HomeStats, now: Date = new Date()): StatsBody {
  return {
    runs: stats.runs,
    prs: stats.prs,
    totalCostUsd: money(stats.totalCost),
    avgCostPerPrUsd: stats.prs > 0 ? money(stats.avgCostPerPr) : null,
    lastNight: { date: stats.lastNight.date, runs: stats.lastNight.runs },
    latestTicket: stats.latestTicket,
    generatedAt: now.toISOString(),
  };
}

export async function buildStatsResponse(load: () => Promise<HomeStats>, now: Date = new Date()): Promise<StatsResult> {
  try {
    const stats = await load();
    return {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
      body: shapeStats(stats, now),
    };
  } catch {
    return {
      status: 503,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: { error: "unavailable" },
    };
  }
}
