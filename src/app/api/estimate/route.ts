import * as z from "zod";
import { ESTIMATE_PHOTO_SIDE } from "@/lib/compress-image";
import { MAX_ESTIMATE_TEXT } from "@/lib/estimate";
import { isBot } from "@/lib/server/analytics";
import { hasDatabase } from "@/lib/server/db";
import { askForEstimate, estimateMode, sampleEstimate } from "@/lib/server/estimate";
import { clientIp, networkOf, withinRateLimit } from "@/lib/server/rate-limit";

export const maxDuration = 60;

const MAX_BODY_BYTES = 3.5 * 1024 * 1024;
const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

const request = z.object({
  text: z.string().trim().max(MAX_ESTIMATE_TEXT),
  /** base64 JPEGs, already shrunk by the browser */
  photos: z.array(z.string().max(700_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)).max(5),
  /** honeypot */
  hp: z.string().max(200),
});

const fail = (error: string, status: number) => Response.json({ error }, { status });
const invalid = () => fail("Invalid request.", 400);
const RESTING = "Instant estimates are taking a break. Send us the job and we'll price it by hand.";

/**
 * Every answer costs money, so the cheap checks come first and the shared
 * budget is touched only by requests that passed all of them.
 */
export async function POST(req: Request) {
  const mode = estimateMode();
  if (mode === "off") return fail("Not found.", 404);

  const { headers } = req;
  if (!isOwnPage(headers) || isBot(headers.get("user-agent") ?? "")) {
    return fail("Forbidden.", 403);
  }
  if (!headers.get("content-type")?.toLowerCase().startsWith("application/json")) return invalid();
  const tooLarge = () => fail("Photos are too large. Please remove one and try again.", 413);
  if (Number(headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge();

  let body: z.infer<typeof request>;
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return tooLarge();
    const parsed = request.safeParse(JSON.parse(raw));
    if (!parsed.success) return invalid();
    body = parsed.data;
  } catch {
    return invalid();
  }
  if (body.hp !== "") return invalid();
  if (body.text.length < 5 && body.photos.length === 0) {
    return fail("Tell us a little about the job, or add a photo.", 400);
  }
  if (!body.photos.every(isSmallJpeg)) {
    return fail("One of the photos couldn't be read. Try another one.", 400);
  }

  if (mode === "sample") return Response.json(sampleEstimate(body.text));

  try {
    const who = networkOf(clientIp(headers));
    if (
      !(await allowed(`estimate:${who}`, 5, 10 * MINUTE)) ||
      !(await allowed(`estimate-day:${who}`, 12, DAY))
    ) {
      return fail(
        "That's a lot of estimates in a short time. Try again later, or send us the job.",
        429,
      );
    }
    if (
      !(await allowed("estimate-all-day", budget("ESTIMATE_DAILY_LIMIT", 30), DAY)) ||
      !(await allowed("estimate-all-month", budget("ESTIMATE_MONTHLY_LIMIT", 200), 30 * DAY))
    ) {
      console.warn("[estimate] the shared limit is used up");
      return fail(RESTING, 503);
    }
    return Response.json(await askForEstimate(body.text, body.photos));
  } catch (err) {
    // A limit that can't be checked also lands here: better no answer than an
    // unlimited bill. The visitor's text is never logged.
    console.error("[estimate] failed:", err instanceof Error ? err.message : "unknown error");
    return fail(RESTING, 503);
  }
}

/** Browsers always send Origin with a POST, and pages can't forge it. */
function isOwnPage(headers: Headers): boolean {
  const origin = headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === headers.get("host");
}

function budget(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback);
  return Number.isFinite(value) ? value : fallback;
}

/* Without a database each server instance counts for itself. That is weaker, so
   the spend limit set at the AI provider remains the real ceiling. */
const localHits = new Map<string, { hits: number; resetsAt: number }>();

async function allowed(key: string, limit: number, seconds: number): Promise<boolean> {
  if (hasDatabase()) return withinRateLimit(key, limit, seconds);
  const now = Date.now();
  if (localHits.size > 5000) {
    for (const [k, v] of localHits) if (v.resetsAt <= now) localHits.delete(k);
  }
  const current = localHits.get(key);
  const entry =
    current && current.resetsAt > now ? current : { hits: 0, resetsAt: now + seconds * 1000 };
  entry.hits += 1;
  localHits.set(key, entry);
  return entry.hits <= limit;
}

/**
 * Checks the picture's real size: the price of a photo grows with its pixels,
 * and our own page never sends more than ESTIMATE_PHOTO_SIDE.
 */
function isSmallJpeg(base64: string): boolean {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return false;
  let at = 2;
  while (at + 9 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    // SOF0–SOF15 hold the size; C4, C8 and CC in that range mean other things
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const side = Math.max(bytes.readUInt16BE(at + 5), bytes.readUInt16BE(at + 7));
      return side > 0 && side <= ESTIMATE_PHOTO_SIDE;
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return false;
}
