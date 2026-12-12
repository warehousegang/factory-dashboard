import { createDb } from "@/db/client";
import { getLatestRun } from "@/lib/runs";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const run = await getLatestRun(db).finally(close);

  return (
    <main>
      <h1>Factory Dashboard</h1>
      {run ? (
        <dl>
          <dt>Latest run</dt>
          <dd data-testid="latest-run-ticket">{run.ticket}</dd>
          <dt>Status</dt>
          <dd>{run.status}</dd>
          <dt>Model</dt>
          <dd>{run.model}</dd>
          <dt>Cost (USD)</dt>
          <dd>{run.costUsd}</dd>
          <dt>Started</dt>
          <dd>{run.startedAt.toISOString()}</dd>
        </dl>
      ) : (
        <p>No runs yet. Run <code>npm run seed</code>.</p>
      )}
    </main>
  );
}
