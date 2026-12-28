import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { getDb } from "./db";
import { rateLimits } from "./schema";

/**
 * Counts a hit against `key` and reports whether it is still within the limit.
 * The counter is shared by every server instance. Keys are hashed because they
 * contain IP and email addresses.
 */
export async function withinRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const db = getDb();
  const hashed = createHash("sha256").update(key).digest("hex");
  const resetsAt = sql`now() + make_interval(secs => ${windowSeconds})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: hashed, hits: 1, resetsAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        hits: sql`case when ${rateLimits.resetsAt} < now() then 1 else ${rateLimits.hits} + 1 end`,
        resetsAt: sql`case when ${rateLimits.resetsAt} < now() then ${resetsAt} else ${rateLimits.resetsAt} end`,
      },
    })
    .returning({ hits: rateLimits.hits });

  if (Math.random() < 0.01) {
    await db.delete(rateLimits).where(lt(rateLimits.resetsAt, sql`now()`));
  }
  return row.hits <= limit;
}

/** On Vercel these headers are set by the platform and cannot be spoofed. */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

/**
 * The key to limit an address by. One IPv6 customer owns a whole /64 network,
 * so counting single addresses would let them start over at will.
 */
export function networkOf(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill("0"), ...right].slice(0, 4).join(":");
}
