import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { overrideDatabase, type Db } from "@/lib/server/db";
import * as schema from "@/lib/server/schema";

/** A fresh in-process Postgres with the real migrations applied. */
export async function startDatabase(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  overrideDatabase(db as unknown as Db);
  return db as unknown as Db;
}
