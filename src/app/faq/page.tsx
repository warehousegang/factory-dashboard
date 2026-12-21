import type { Metadata } from "next";
import { createDb } from "@/db/client";
import { PageReceipt } from "@/components/page-receipt";
import type { PageReceipt as PageReceiptData } from "@/lib/page-receipts";
import { getPageReceiptForRoute } from "@/lib/queries/page-receipt";

export const metadata: Metadata = { title: "FAQ · Factory Dashboard" };

const section = { marginBottom: "var(--space-5, 2.5rem)" } as const;
const text = { color: "var(--muted, #a9b4c8)" } as const;
const link = { color: "var(--accent, #4f86f7)" } as const;

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  let receipt: PageReceiptData | null = null;
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    try {
      receipt = await getPageReceiptForRoute(db, "/faq");
    } finally {
      await close();
    }
  } catch {
    receipt = null; // a missing receipt must never break the page
  }

  return (
    <main>
      <h1>FAQ</h1>

      <section style={section}>
        <h2>What is an agent here?</h2>
        <p style={text}>
          An agent is a headless Claude Code run. The nightly workflow starts one per ticket, in parallel. Each ticket
          is a task contract: what to change, the allowed paths and the acceptance items. The agent runs with an
          allowlisted environment, the Anthropic key and the database URL, and leaves its changes in the working tree.
          It writes the failing test first, then the code. See <a style={link} href="/how-it-works">how it works</a>.
        </p>
      </section>

      <section style={section}>
        <h2>What can an agent touch?</h2>
        <p style={text}>
          Only the files inside the ticket&apos;s allowed paths. Protected paths are always off limits: CLAUDE.md and
          AGENTS.md, everything under <code>.github/</code>, <code>scripts/</code>, <code>drizzle/</code> and{" "}
          <code>src/db/</code>, plus a short list of config files such as <code>package.json</code> and{" "}
          <code>vercel.json</code>. Agents never see GitHub or Linear tokens: pushing, opening the PR and commenting
          happen in a separate publish job on a fresh runner. An agent may not change a test&apos;s expected value to
          make it pass.
        </p>
      </section>

      <section style={section}>
        <h2>How does a PR get merged?</h2>
        <p style={text}>
          Two checks run on every PR: CI and the AI review, a read-only reviewer that blocks the PR when it posts a
          must-fix comment. If the review blocks an agent PR, an autofix workflow sends the findings back to an agent
          for up to 2 rounds, then labels the PR needs-human. A PR that touches no protected path and stays within the
          size limit of 400 code lines gets squash auto-merge, and GitHub merges it once every required check is
          green. A PR that touches a protected path, or is over 400 lines, waits for a human merge. Machinery
          always needs a human merge.
        </p>
      </section>

      <section style={section}>
        <h2>What does a night cost?</h2>
        <p style={text}>
          Before it starts anything, the nightly workflow checks tonight&apos;s spend against the night&apos;s cap,
          which defaults to $10, and starts nothing once the cap is reached. Each run picks up to 6 tickets at a time.
          For the real numbers, see the cost <a style={link} href="/trends">trends</a> and the{" "}
          <a style={link} href="/live">live pipeline</a>.
        </p>
      </section>
      <PageReceipt receipt={receipt} />
    </main>
  );
}
