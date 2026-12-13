import { createDb } from "@/db/client";
import { RunsTable } from "@/components/runs-table";
import { getRunsPage, parsePage } from "@/lib/queries/runs";

export const dynamic = "force-dynamic";

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { page } = await searchParams;
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const data = await getRunsPage(db, parsePage(page)).finally(close);

  return (
    <main>
      <h1>Runs</h1>
      {data.total === 0 ? <p>No runs yet.</p> : <RunsTable data={data} />}
    </main>
  );
}
