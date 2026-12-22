import type { Metadata } from "next";
import { createDb } from "@/db/client";
import { GolfGame } from "@/components/golf";
import { PageReceipt } from "@/components/page-receipt";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";
import { COURSE } from "@/lib/golf/course";
import { getHoleReceipts, signText } from "@/lib/queries/golf";
import { REPO_URL } from "@/lib/queries/latest-run";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "The Agent Golf Course" };

const link = { color: "var(--accent, #4f86f7)" } as const;
const card = {
  border: "1px solid var(--border, #1e3360)",
  borderRadius: "var(--radius-panel, 24px)",
  background: "var(--surface, #0d1a3a)",
  padding: "var(--space-3, 0.75rem) var(--space-4, 1.5rem)",
  overflowWrap: "anywhere",
} as const;
const list = {
  listStyle: "none",
  padding: 0,
  margin: "var(--space-5, 2.5rem) 0 0",
  display: "grid",
  gap: "var(--space-3, 0.75rem)",
} as const;

export default async function GolfPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  let receipts;
  let pageReceipt = null;
  try {
    receipts = await getHoleReceipts(db, [...new Set(COURSE.map((h) => h.builtBy))]);
    try {
      pageReceipt = await getPageReceiptForRoute(db, "/golf");
    } catch {
      pageReceipt = null; // a missing receipt must never break the page
    }
  } finally {
    await close();
  }

  return (
    <main style={{ maxWidth: "100%", overflowX: "hidden" }}>
      <h1>The Agent Golf Course</h1>
      <p style={{ color: "var(--muted, #a9b4c8)" }}>
        Every night my agent swarm adds a hole. Each sign shows the run that built it.
      </p>
      <GolfGame course={COURSE} />
      <ol style={list}>
        {COURSE.map((hole) => {
          const receipt = receipts.get(hole.builtBy);
          // The sign text comes from signText; only the ticket and PR are pulled out to become links.
          const rest = signText(hole, receipt).slice(`Built by ${hole.builtBy}`.length);
          const [beforePr, pr] = rest.split(" · PR #");
          return (
            <li key={hole.number} style={card}>
              <h2 style={{ fontSize: "var(--text-lg, 1.25rem)", margin: 0 }}>
                Hole {hole.number} · {hole.name} · Par {hole.par}
              </h2>
              <p style={{ margin: "var(--space-2, 0.5rem) 0 0", color: "var(--muted, #a9b4c8)" }}>
                Built by{" "}
                <a style={link} href={receipt ? `/runs/${receipt.runId}` : `https://linear.app/busynow/issue/${hole.builtBy}`}>
                  {hole.builtBy}
                </a>
                {beforePr}
                {pr !== undefined && (
                  <>
                    {" · "}
                    <a style={link} href={`${REPO_URL}/pull/${pr}`}>PR #{pr}</a>
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ol>
      <PageReceipt receipt={pageReceipt} />
    </main>
  );
}
