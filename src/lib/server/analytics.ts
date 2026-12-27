import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { eq, lt, ne, sql } from "drizzle-orm";
import { getDb } from "./db";
import { pageViews, visitSalts } from "./schema";
import { TIME_ZONE, todayIso } from "@/lib/admin/format";

/**
 * First-party visit counting without cookies or stored IP addresses.
 *
 * A visitor is a hash of IP + browser + a random salt that is replaced and
 * deleted every day. Within a day the same person counts once; afterwards
 * nobody, including us, can link the hash to a person or to another day.
 */
const RETENTION_DAYS = 400;

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|monitor|facebookexternalhit|curl|wget|python|axios/i;

export function isBot(userAgent: string): boolean {
  return userAgent === "" || BOT.test(userAgent);
}

export function deviceOf(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)) return "tablet";
  if (/Mobi|iPhone|Android/i.test(userAgent)) return "mobile";
  return "desktop";
}

/**
 * Where the visit came from; a campaign tag wins over the referring site.
 * "" is a direct visit, null is a click within our own site.
 */
export function sourceOf(utmSource: string, referrer: string, ownHost: string): string | null {
  const bare = (host: string) => host.replace(/^www\./, "");
  const from = URL.canParse(referrer) ? new URL(referrer).host : "";
  if (from && bare(from) === bare(ownHost)) return null;
  const tag = utmSource.trim().toLowerCase();
  if (/^[a-z0-9._-]{1,40}$/.test(tag)) return tag;
  return bare(from).slice(0, 100);
}

async function saltForToday(): Promise<string> {
  const db = getDb();
  const day = todayIso();
  const read = async () => {
    const [row] = await db.select().from(visitSalts).where(eq(visitSalts.day, day));
    return row?.salt;
  };
  const existing = await read();
  if (existing) return existing;

  const created = await db
    .insert(visitSalts)
    .values({ day, salt: randomBytes(32).toString("hex") })
    .onConflictDoNothing()
    .returning();
  if (created.length > 0) {
    // First visit of the day: forget yesterday's salt and very old visits.
    await db.delete(visitSalts).where(ne(visitSalts.day, day));
    await db
      .delete(pageViews)
      .where(lt(pageViews.createdAt, sql`now() - make_interval(days => ${RETENTION_DAYS})`));
    return created[0].salt;
  }
  return (await read())!;
}

export async function recordVisit(visit: {
  path: string;
  source: string | null;
  userAgent: string;
  ip: string;
}) {
  const salt = await saltForToday();
  const visitor = createHash("sha256")
    .update(`${salt}|${visit.ip}|${visit.userAgent}`)
    .digest("hex")
    .slice(0, 32);
  await getDb().insert(pageViews).values({
    path: visit.path,
    source: visit.source,
    device: deviceOf(visit.userAgent),
    visitor,
  });
}

export type DayStat = { day: string; views: number; visitors: number };
export type Breakdown = { label: string; visitors: number };

/** Midnight in Ottawa, `days - 1` days ago: the start of a range that includes today. */
const startOf = (days: number) =>
  sql`((date_trunc('day', now() at time zone ${TIME_ZONE}) - make_interval(days => ${days - 1})) at time zone ${TIME_ZONE})`;

export async function getAnalytics(days: number) {
  const db = getDb();
  const from = startOf(days);
  const previousFrom = startOf(days * 2);

  // A visitor's hash changes daily, so distinct hashes add up visits per day.
  const breakdown = async (column: "path" | "source" | "device"): Promise<Breakdown[]> => {
    const { rows } = await db.execute<Breakdown>(sql`
      select ${pageViews[column]} as label,
             count(distinct ${pageViews.visitor})::int as visitors
      from ${pageViews}
      where ${pageViews.createdAt} >= ${from} and ${pageViews[column]} is not null
      group by 1 order by 2 desc, 1 limit 8`);
    return rows;
  };

  const [series, totals, orderTotals, paths, sources, devices] = await Promise.all([
    db.execute<DayStat>(sql`
      select to_char(d.day, 'YYYY-MM-DD') as day,
             count(v.id)::int as views,
             count(distinct v.visitor)::int as visitors
      from generate_series(
             date_trunc('day', now() at time zone ${TIME_ZONE}) - make_interval(days => ${days - 1}),
             date_trunc('day', now() at time zone ${TIME_ZONE}),
             interval '1 day') as d(day)
      left join ${pageViews} v
        on v.created_at >= (d.day at time zone ${TIME_ZONE})
       and v.created_at < ((d.day + interval '1 day') at time zone ${TIME_ZONE})
      group by d.day order by d.day`),
    db.execute<{ views: number; visitors: number; prev_visitors: number; prev_views: number }>(sql`
      select count(*) filter (where created_at >= ${from})::int as views,
             count(distinct visitor) filter (where created_at >= ${from})::int as visitors,
             count(*) filter (where created_at < ${from})::int as prev_views,
             count(distinct visitor) filter (where created_at < ${from})::int as prev_visitors
      from ${pageViews} where created_at >= ${previousFrom}`),
    db.execute<{ orders: number; prev_orders: number }>(sql`
      select count(*) filter (where created_at >= ${from})::int as orders,
             count(*) filter (where created_at < ${from})::int as prev_orders
      from handycore.orders where created_at >= ${previousFrom}`),
    breakdown("path"),
    breakdown("source"),
    breakdown("device"),
  ]);

  const t = totals.rows[0];
  const o = orderTotals.rows[0];
  return {
    series: series.rows,
    current: { views: t.views, visitors: t.visitors, orders: o.orders },
    previous: { views: t.prev_views, visitors: t.prev_visitors, orders: o.prev_orders },
    paths,
    sources,
    devices,
  };
}
