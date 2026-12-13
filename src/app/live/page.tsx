import { createDb } from "@/db/client";
import { Countdown } from "@/components/live/countdown";
import { LastNightPanel } from "@/components/live/last-night";
import { type LastNight, getLastNight } from "@/lib/queries/live";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  let data: LastNight;
  try {
    const { db, close } = createDb(process.env.DATABASE_URL ?? "");
    data = await getLastNight(db, new Date()).finally(close);
  } catch {
    data = { rows: [], totalMinutes: 0, totalCostUsd: "0.00" };
  }
  return (
    <main>
      <h1>Live</h1>
      <Countdown />
      <LastNightPanel data={data} />
      <section aria-labelledby="how-heading">
        <h2 id="how-heading">What happens at night</h2>
        <p>
          At about 1 a.m. Eastern, up to 6 Claude agents each take a ticket, write the code and open a pull
          request. CI and an AI reviewer check every PR.
        </p>
      </section>
    </main>
  );
}
