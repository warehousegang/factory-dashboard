import { createDb } from "@/db/client";
import { renderBadge } from "@/lib/badge";
import { getHomeStats } from "@/lib/queries/home";

export const dynamic = "force-dynamic";

const OK_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";
const OFFLINE_CACHE = "public, s-maxage=300";

function svg(body: string, cache: string): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": "image/svg+xml", "Cache-Control": cache } });
}

export async function GET(): Promise<Response> {
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    const stats = await getHomeStats(db).finally(close);
    return svg(renderBadge("agent swarm", `${stats.runs} runs · $${stats.totalCost}`, "#4f86f7"), OK_CACHE);
  } catch {
    return svg(renderBadge("agent swarm", "offline", "#6b7280"), OFFLINE_CACHE);
  }
}
