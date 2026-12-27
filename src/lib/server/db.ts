import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { poolConfig } from "./db-config";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

const store = globalThis as unknown as { __hcDb?: Db };

/** False until a database is connected: the public site keeps working without one. */
export function hasDatabase(): boolean {
  return Boolean(store.__hcDb || poolConfig());
}

export function getDb(): Db {
  if (store.__hcDb) return store.__hcDb;
  const config = poolConfig();
  if (!config) throw new Error("DATABASE_URL is not set");
  const pool = new Pool(config);
  // An idle connection dropped by the server must not crash the process.
  pool.on("error", (err) => console.error("[db] idle client error:", err.message));
  store.__hcDb = drizzle(pool, { schema });
  return store.__hcDb;
}

/** Lets the tests run against an in-process Postgres. */
export function overrideDatabase(db: Db | undefined) {
  store.__hcDb = db;
}
