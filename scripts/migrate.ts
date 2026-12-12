import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db/client";

const { db, close } = createDb(process.env.DATABASE_URL ?? "");
await migrate(db, { migrationsFolder: "./drizzle" });
await close();
console.log("migrations applied");
