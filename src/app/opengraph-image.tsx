import { ImageResponse } from "next/og";
import { createDb } from "@/db/client";
import { getHomeStats } from "@/lib/queries/home";
import { OG_ALT, OG_LABEL, OG_SIZE, buildNumbersLine, loadOgStats } from "@/lib/og-card";

export const dynamic = "force-dynamic";
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const stats = await loadOgStats(async () => {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    return getHomeStats(db).finally(close);
  });
  const line = buildNumbersLine(stats);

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
          backgroundImage:
            "linear-gradient(rgba(79,134,247,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(79,134,247,0.08) 1px, transparent 1px), linear-gradient(135deg, #070b16, #132a55)",
          backgroundSize: "60px 60px, 60px 60px, 100% 100%",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, color: "#4f86f7" }}>{OG_LABEL}</div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 700, marginTop: 24 }}>
          <span>agent&nbsp;</span>
          <span
            style={{
              backgroundImage: "linear-gradient(90deg, #cfe0ff, #4f86f7, #7ef0c8)",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            swarm.
          </span>
        </div>
        {line ? <div style={{ display: "flex", fontSize: 40, color: "#cfe0ff", marginTop: 24 }}>{line}</div> : null}
      </div>
    ),
    { ...OG_SIZE },
  );
}
