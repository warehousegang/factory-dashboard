import type { Metadata } from "next";

export const metadata: Metadata = { title: "How it works" };

const REPO_URL = "https://github.com/warehousegang/factory-dashboard";

export default function HowItWorksPage() {
  return (
    <main>
      <h1>How it works</h1>
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed */}
      <img
        data-testid="pipeline-diagram"
        src="/diagrams/pipeline.svg"
        alt="Pipeline diagram: Linear tickets go to a pick script, then parallel agents, then a pull request. If checks are green the pull request is merged, with protected paths always merged by a human, and appears on the dashboard. If checks are red it needs a human, then morning QA, which produces new tickets."
        width={960}
        height={360}
        style={{ maxWidth: "100%", height: "auto" }}
      />
      <p>
        At night, a script picks tickets from Linear and hands them to agents that work in
        parallel. Each agent opens a pull request for its ticket.
      </p>
      <p>
        A pull request merges only when its checks are green. Changes to protected paths are
        always merged by a human, even when checks pass.
      </p>
      <p>
        In the morning a human does QA. Red pull requests that need a person are looked at, and
        the findings become new tickets for the next night.
      </p>
      <p>
        Source: <a href={REPO_URL}>warehousegang/factory-dashboard</a>
      </p>
    </main>
  );
}
