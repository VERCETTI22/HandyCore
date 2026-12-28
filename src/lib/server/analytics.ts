import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { eq, lt, ne, sql } from "drizzle-orm";
import { getDb } from "./db";
import { pageViews, siteActions, visitSalts } from "./schema";
import { TIME_ZONE, todayIso } from "@/lib/admin/format";
import type { SiteAction } from "@/lib/track";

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

/** Tags come from the address bar, so anything unusual is dropped. */
function cleanTag(value: string): string {
  const tag = value.trim().toLowerCase();
  return /^[a-z0-9._-]{1,40}$/.test(tag) ? tag : "";
}

/**
 * Where the visit came from; a campaign tag wins over the referring site.
 * "" is a direct visit, null is a click within our own site. A tagged campaign
 * is kept next to its source: "google-ads / tv".
 */
export function sourceOf(
  utmSource: string,
  referrer: string,
  ownHost: string,
  utmCampaign = "",
): string | null {
  const bare = (host: string) => host.replace(/^www\./, "");
  const from = URL.canParse(referrer) ? new URL(referrer).host : "";
  if (from && bare(from) === bare(ownHost)) return null;
  const tag = cleanTag(utmSource);
  const campaign = cleanTag(utmCampaign);
  if (tag) return campaign ? `${tag} / ${campaign}` : tag;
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
    const oldest = sql`now() - make_interval(days => ${RETENTION_DAYS})`;
    await db.delete(pageViews).where(lt(pageViews.createdAt, oldest));
    await db.delete(siteActions).where(lt(siteActions.createdAt, oldest));
    return created[0].salt;
  }
  return (await read())!;
}

async function visitorHash(ip: string, userAgent: string): Promise<string> {
  const salt = await saltForToday();
  return createHash("sha256").update(`${salt}|${ip}|${userAgent}`).digest("hex").slice(0, 32);
}

export async function recordVisit(visit: {
  path: string;
  source: string | null;
  userAgent: string;
  ip: string;
}) {
  const visitor = await visitorHash(visit.ip, visit.userAgent);
  await getDb().insert(pageViews).values({
    path: visit.path,
    source: visit.source,
    device: deviceOf(visit.userAgent),
    visitor,
  });
}

export async function recordAction(done: {
  action: SiteAction;
  source: string | null;
  userAgent: string;
  ip: string;
}) {
  const visitor = await visitorHash(done.ip, done.userAgent);
  await getDb().insert(siteActions).values({ action: done.action, source: done.source, visitor });
}

export type DayStat = { day: string; views: number; visitors: number };
export type Breakdown = { label: string; visitors: number };
/** `source` is "" for direct visits and null where it is not known. */
export type Channel = {
  source: string | null;
  visitors: number;
  calls: number;
  forms: number;
  orders: number;
};

/** Midnight in Ottawa, `days - 1` days ago: the start of a range that includes today. */
const startOf = (days: number) =>
  sql`((date_trunc('day', now() at time zone ${TIME_ZONE}) - make_interval(days => ${days - 1})) at time zone ${TIME_ZONE})`;

export async function getAnalytics(days: number) {
  const db = getDb();
  const from = startOf(days);
  const previousFrom = startOf(days * 2);

  // A visitor's hash changes daily, so distinct hashes add up visits per day.
  const breakdown = async (column: "path" | "device"): Promise<Breakdown[]> => {
    const { rows } = await db.execute<Breakdown>(sql`
      select ${pageViews[column]} as label,
             count(distinct ${pageViews.visitor})::int as visitors
      from ${pageViews}
      where ${pageViews.createdAt} >= ${from} and ${pageViews[column]} is not null
      group by 1 order by 2 desc, 1 limit 8`);
    return rows;
  };

  const [series, totals, orderTotals, actionTotals, paths, devices, channels] = await Promise.all([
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
    db.execute<{ calls: number; prev_calls: number }>(sql`
      select count(distinct visitor) filter (where created_at >= ${from})::int as calls,
             count(distinct visitor) filter (where created_at < ${from})::int as prev_calls
      from ${siteActions} where action = 'call' and created_at >= ${previousFrom}`),
    breakdown("path"),
    breakdown("device"),
    // page views without a source are clicks inside the site, so they are left out
    db.execute<Channel>(sql`
      select source, sum(visitors)::int as visitors, sum(calls)::int as calls,
             sum(forms)::int as forms, sum(orders)::int as orders
      from (
        select source, count(distinct visitor) as visitors, 0 as calls, 0 as forms, 0 as orders
        from ${pageViews} where created_at >= ${from} and source is not null group by source
        union all
        select source, 0, count(distinct visitor) filter (where action = 'call'),
               count(distinct visitor) filter (where action = 'form'), 0
        from ${siteActions} where created_at >= ${from} group by source
        union all
        select source, 0, 0, 0, count(*)
        from handycore.orders where created_at >= ${from} group by source
      ) as parts
      group by source
      order by orders desc, calls desc, visitors desc, source
      limit 20`),
  ]);

  const t = totals.rows[0];
  const o = orderTotals.rows[0];
  const c = actionTotals.rows[0];
  return {
    series: series.rows,
    current: { views: t.views, visitors: t.visitors, calls: c.calls, orders: o.orders },
    previous: { views: t.prev_views, visitors: t.prev_visitors, calls: c.prev_calls, orders: o.prev_orders },
    paths,
    devices,
    channels: channels.rows,
  };
}
