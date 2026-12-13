import { createDb } from "@/db/client";
import { Countdown } from "@/components/live/countdown";
import { LastNight } from "@/components/live/last-night";
import { getLastNight } from "@/lib/queries/live";
import { nextRunAt } from "@/lib/schedule";

export const dynamic = "force-dynamic";

export default async function Live() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const { runs, totals } = await getLastNight(db).finally(close);

  return (
    <main>
      <h1>Live</h1>
      <Countdown nextRunIso={nextRunAt(new Date()).toISOString()} />
      <p>
        At about 1 a.m. Eastern, up to 6 Claude agents each take a ticket, write the code and open a pull request. CI and an AI reviewer
        check every PR.
      </p>
      <LastNight runs={runs} totals={totals} />
    </main>
  );
}
