import { cookies } from "next/headers";
import * as z from "zod";
import { DOOR_COOKIE } from "@/lib/server/admin-door";
import { isBot, recordAction, recordVisit, sourceOf } from "@/lib/server/analytics";
import { SESSION_COOKIE } from "@/lib/server/auth";
import { hasDatabase } from "@/lib/server/db";
import { clientIp, withinRateLimit } from "@/lib/server/rate-limit";

const visit = z.object({
  path: z.string().regex(/^\/[\w\-/]{0,100}$/),
  referrer: z.string().max(2000),
  utm: z.string().max(100),
  // pages opened before this field existed don't send it
  campaign: z.string().max(100).default(""),
  /** absent for a plain page view */
  action: z.enum(["call", "form"]).optional(),
});

const done = () => new Response(null, { status: 204 });

/** Counts one page view or action. Always answers 204: visitors never see analytics fail. */
export async function POST(request: Request) {
  const { headers } = request;
  const host = headers.get("host") ?? "";
  const userAgent = headers.get("user-agent") ?? "";
  if (!hasDatabase() || isBot(userAgent)) return done();
  if (headers.get("sec-fetch-site") !== "same-origin") return done();
  const jar = await cookies();
  if (jar.has(SESSION_COOKIE) || jar.has(DOOR_COOKIE)) return done(); // don't count ourselves

  try {
    const raw = await request.text();
    if (raw.length > 3000) return done();
    const body = visit.safeParse(JSON.parse(raw));
    if (!body.success) return done();
    if (/^\/admin(\/|$)/.test(body.data.path)) return done(); // someone guessing addresses
    const ip = clientIp(headers);
    if (!(await withinRateLimit(`visit:${ip}`, 120, 600))) return done();
    const { path, action, utm, referrer, campaign } = body.data;
    const source = sourceOf(utm, referrer, host, campaign);
    if (action) await recordAction({ action, source, userAgent, ip });
    else await recordVisit({ path, source, userAgent, ip });
  } catch (err) {
    console.error("[visit] not recorded:", (err as { code?: string }).code ?? "invalid request");
  }
  return done();
}
