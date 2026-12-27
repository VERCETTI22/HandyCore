import type { PoolConfig } from "pg";

/**
 * Connection settings from the environment, or null when no database is set up.
 *
 * DATABASE_CA_CERT holds the provider's CA certificate (Supabase signs with its
 * own). It is passed explicitly so the server's identity is still verified;
 * `sslmode` is dropped from the URL because pg would let it override `ssl`.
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
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  if (!ca) return { ...base, connectionString: raw };

  const url = new URL(raw);
  url.searchParams.delete("sslmode");
  return { ...base, connectionString: url.toString(), ssl: { ca } };
}
