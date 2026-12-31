import type { Metadata } from "next";
import { createDb } from "@/db/client";
import { PageReceipt } from "@/components/page-receipt";
import type { PageReceipt as PageReceiptData } from "@/lib/page-receipts";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";

export const metadata: Metadata = { title: "How it works · Factory Dashboard" };

const REPO = "https://github.com/warehousegang/factory-dashboard";

const ALT =
  "Pipeline diagram: Linear tickets go to a pick script, then parallel agents, then a pull request. " +
  "If checks are green the pull request is merged (protected paths always by a human) and shows on the dashboard. " +
  "If checks are red it needs a human, then morning QA, then new tickets.";

export const dynamic = "force-dynamic";

export default async function HowItWorksPage() {
  let receipt: PageReceiptData | null = null;
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    try {
      receipt = await getPageReceiptForRoute(db, "/how-it-works");
    } finally {
      await close();
    }
  } catch {
    receipt = null; // a missing receipt must never break the page
  }

  return (
    <main>
      <h1>How it works</h1>
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed */}
      <img
        data-testid="pipeline-diagram"
        src="/diagrams/pipeline.svg"
        alt={ALT}
        style={{ maxWidth: "100%", height: "auto" }}
      />
      <div data-testid="how-it-works-text">
        <p>
          At night a script picks tickets from Linear and hands them to agents that work in parallel. Each agent
          writes a failing test first, then the code, and opens a pull request.
        </p>
        <p>
          A pull request merges only when its checks are green. Changes to protected paths, such as the workflow
          files and agent rules, are always merged by a human.
        </p>
        <p>
          In the morning the human does QA, handles anything that went red and needs a person, and writes the next
          tickets.
        </p>
      </div>
      <p style={{ margin: 0 }}>
        Source: <a href={REPO}>warehousegang/factory-dashboard</a>
      </p>
      <PageReceipt receipt={receipt} />
    </main>
  );
}
