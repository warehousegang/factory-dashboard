import { createDb } from "@/db/client";
import { getHomeStats } from "@/lib/queries/home";
import { CORS_HEADERS, buildStatsResponse } from "@/lib/stats-api";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const result = await buildStatsResponse(async () => {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    return getHomeStats(db).finally(close);
  });
  return new Response(JSON.stringify(result.body), { status: result.status, headers: result.headers });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: { ...CORS_HEADERS, "Access-Control-Allow-Methods": "GET" } });
}

function methodNotAllowed(): Response {
  return new Response(JSON.stringify({ error: "method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json", Allow: "GET, OPTIONS" },
  });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
