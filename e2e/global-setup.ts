import { createDb } from "../src/db/client";
import { generateFakeRuns } from "../src/lib/fake-runs";
import { replaceRuns } from "../src/lib/runs";

// Seed before e2e so the smoke test does not depend on what ran before it
// (`npm test` clears the runs table).
export default async function globalSetup() {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  await replaceRuns(db, generateFakeRuns(25, 1));
  await close();
}
