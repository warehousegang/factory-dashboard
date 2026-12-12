import { createDb } from "../src/db/client";
import { generateFakeRuns } from "../src/lib/fake-runs";
import { replaceRuns } from "../src/lib/runs";

const COUNT = 25;
const { db, close } = createDb(process.env.DATABASE_URL ?? "");
await replaceRuns(db, generateFakeRuns(COUNT, 1));
await close();
console.log(`seeded ${COUNT} fake runs`);
