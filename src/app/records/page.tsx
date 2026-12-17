import { createDb } from "@/db/client";
import { RecordsView } from "@/components/records";
import { getRecords } from "@/lib/queries/records";

export const dynamic = "force-dynamic";

export default async function RecordsPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const records = await getRecords(db).finally(close);

  return (
    <main>
      <h1>Records</h1>
      <RecordsView records={records} />
    </main>
  );
}
