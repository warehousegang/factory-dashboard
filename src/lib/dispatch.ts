// FAC-79: GitHub never fires this repo's schedules, so Vercel Cron starts Nightly and Ingest through
// GitHub's "run workflow" API. Only these two workflows can be started, and the name never comes from
// the request. Never log or return GH_DISPATCH_TOKEN or CRON_SECRET.
import { timingSafeEqual } from "node:crypto";

const ALLOWED = ["nightly.yml", "ingest.yml"] as const;
export type CronWorkflow = (typeof ALLOWED)[number];

const REPO = "warehousegang/factory-dashboard";

/** Returns GitHub's HTTP status, or null when no request was sent (no token, or the network failed). */
export async function dispatchWorkflow(file: string): Promise<number | null> {
  if (!(ALLOWED as readonly string[]).includes(file)) throw new Error("workflow not allowed");
  const token = process.env.GH_DISPATCH_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${file}/dispatches`, {
      method: "POST",
      body: JSON.stringify({ ref: "main" }),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    return res.status;
  } catch {
    return null;
  }
}

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || header === null) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === want.length && timingSafeEqual(got, want);
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** GET handler for a cron route. Reads only the Authorization header. */
export function cronHandler(file: CronWorkflow): (request: Request) => Promise<Response> {
  return async (request) => {
    if (!authorized(request.headers.get("authorization"))) return json({ error: "unauthorized" }, 401);
    const status = await dispatchWorkflow(file);
    if (status === 204) return json({ dispatched: file }, 200);
    return json({ error: "dispatch failed", status }, 502);
  };
}
