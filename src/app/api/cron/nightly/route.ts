import { cronHandler } from "@/lib/dispatch";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Vercel Cron (vercel.json) calls this with Authorization: Bearer $CRON_SECRET (FAC-79).
export const GET = cronHandler("nightly.yml");
