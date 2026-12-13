import { createDb } from "@/db/client";
import { FailuresView } from "@/components/failures";
import { getFailures } from "@/lib/queries/failures";

export const dynamic = "force-dynamic";

export default async function FailuresPage() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const data = await getFailures(db).finally(close);

  return (
    <main>
      <h1>Failures</h1>
      <FailuresView data={data} />
    </main>
  );
}
