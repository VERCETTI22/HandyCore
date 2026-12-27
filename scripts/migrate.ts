import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { poolConfig } from "../src/lib/server/db-config";

async function main() {
  const config = poolConfig();
  // `npm run build` passes --build. Only a production build on Vercel may change
  // the tables: a preview can share its database and would apply changes nobody
  // has approved yet.
  const mayChange = Boolean(config) && process.env.VERCEL_ENV === "production";
  if (process.argv.includes("--build") && !mayChange) {
    console.log("Migrations skipped: not a production deployment, or no database connected yet.");
    return;
  }
  if (!config) throw new Error("Set DATABASE_URL before running migrations.");
  const pool = new Pool({ ...config, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
    console.log("Database is up to date.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
