import Link from "next/link";
import { createDb } from "@/db/client";
import { RunsTable } from "@/components/runs-table/runs-table";
import { getRunsPage, parsePage } from "@/lib/queries/runs";

export const dynamic = "force-dynamic";

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const data = await getRunsPage(db, page).finally(close);

  return (
    <main>
      <h1>Runs</h1>
      <RunsTable rows={data.rows} />
      <nav aria-label="Pagination">
        {data.hasPrevious && <Link href={`/runs?page=${page - 1}`}>Previous</Link>}
        {data.hasNext && <Link href={`/runs?page=${page + 1}`}>Next</Link>}
      </nav>
    </main>
  );
}
