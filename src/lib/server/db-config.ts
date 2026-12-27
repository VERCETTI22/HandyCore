import type { PoolConfig } from "pg";
import { SUPABASE_CA } from "./supabase-ca";

/**
 * Connection settings from the environment, or null when no database is set up.
 *
 * Supabase works out of the box; DATABASE_CA_CERT is for any other provider that
 * signs with its own certificate. The certificate is passed explicitly so the
 * server's identity is still verified; `sslmode` is dropped from the URL because
 * pg would let it override `ssl`.
 */
export function poolConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig | null {
  const raw = env.DATABASE_URL || env.POSTGRES_URL;
  if (!raw) return null;

  const base = {
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    query_timeout: 10_000,
  };
  const url = new URL(raw);
  const ca =
    env.DATABASE_CA_CERT?.replace(/\\n/g, "\n") ||
    (/\.supabase\.(co|com)$/.test(url.hostname) ? SUPABASE_CA : null);
  if (!ca) return { ...base, connectionString: raw };

  url.searchParams.delete("sslmode");
  return { ...base, connectionString: url.toString(), ssl: { ca } };
}
