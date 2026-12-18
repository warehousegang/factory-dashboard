import { ImageResponse } from "next/og";
import { createDb } from "@/db/client";
import { getNight, nightHeadline, parseNightDate } from "@/lib/queries/night";
import { OG_ALT, OG_LABEL, OG_SIZE, buildNumbersLine } from "@/lib/og-card";

export const dynamic = "force-dynamic";
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ date: string }> }) {
  const date = parseNightDate((await params).date);
  if (!date) return new Response("Not found", { status: 404 });
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const night = await getNight(db, date).finally(close);
  if (!night) return new Response("Not found", { status: 404 });

  const line = buildNumbersLine({
    runs: night.runs.length,
    prs: night.prsMerged ?? 0,
    totalCost: night.costUsd.toFixed(2),
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 80px",
          backgroundImage: "linear-gradient(135deg, #070b16, #132a55)",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, color: "#4f86f7" }}>{OG_LABEL}</div>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 700, marginTop: 24 }}>{nightHeadline(night)}</div>
        {night.prsMerged === null ? null : (
          <div style={{ display: "flex", fontSize: 40, color: "#cfe0ff", marginTop: 24 }}>{line}</div>
        )}
      </div>
    ),
    { ...OG_SIZE },
  );
}
