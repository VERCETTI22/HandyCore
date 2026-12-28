import { NextResponse } from "next/server";
import {
  clampQuantity,
  estimateFor,
  estimateForLines,
  findTask,
  formatCad,
  packages,
  quantityLabel,
  type OrderLine,
  type PackageId,
} from "@/lib/order-catalog";
import { MAX_LINES } from "@/lib/estimate";
import { business } from "@/lib/content";
import { hasDatabase } from "@/lib/server/db";
import { sourceOf } from "@/lib/server/analytics";
import { saveOrder, type NewOrder } from "@/lib/server/orders";
import { withinRateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/** Untrusted JSON: every field is checked before use, whatever its type. */
type IncomingOrder = Record<string, unknown>;

/** `href` is only ever set by our own code, never from customer input. */
type Row = { label: string; value: string; href?: string };

const ALLOWED_IMAGE = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTOS = 5;
// Vercel rejects request bodies over 4.5MB before this code runs, so stay under
// it: past this size the customer gets our explanation, not a platform error.
const MAX_BODY_BYTES = 4.4 * 1024 * 1024;
const DELIVERY_TIMEOUT_MS = 15_000;
const CALL_US = `Please call or text us at ${business.phoneDisplay}.`;

/* ------------------------------------------------------------------ */
/*  Best-effort rate limit (per serverless instance, in memory).       */
/*  Generous enough that a real customer never hits it, but a burst of  */
/*  bot submissions from one IP gets throttled. Honeypot is the main    */
/*  bot filter; this is a second, cheap layer. With a database, the     */
/*  same limit is also shared across instances (see POST).              */
/* ------------------------------------------------------------------ */
const RL_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RL_MAX = 6; // requests per window per IP
const rlHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (rlHits.get(ip) ?? []).filter((t) => now - t < RL_WINDOW_MS);
  const limited = recent.length >= RL_MAX;
  // blocked hits aren't stored, so a flood can't grow the list without bound
  if (!limited) recent.push(now);
  rlHits.set(ip, recent);
  if (rlHits.size > 5000) {
    for (const [key, times] of rlHits) {
      if (times.every((t) => now - t >= RL_WINDOW_MS)) rlHits.delete(key);
    }
  }
  return limited;
}

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/** What brought the customer to the site; null when the form didn't say. */
function arrivalSource(arrival: unknown, host: string): string | null {
  if (typeof arrival !== "object" || arrival === null) return null;
  const { utm, referrer, campaign } = arrival as Record<string, unknown>;
  return sourceOf(text(utm, 100), text(referrer, 2000), host, text(campaign, 100));
}

/** The shared limit. A database outage must not stop customers from ordering. */
async function isRateLimitedEverywhere(ip: string): Promise<boolean> {
  if (!hasDatabase()) return false;
  try {
    return !(await withinRateLimit(`order:${ip}`, RL_MAX, RL_WINDOW_MS / 1000));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (isRateLimited(ip) || (await isRateLimitedEverywhere(ip))) {
    return NextResponse.json(
      { error: "Too many requests. Please try again in a few minutes." },
      { status: 429 },
    );
  }

  // Requiring JSON also stops other sites from posting here with a plain form.
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Invalid request." }, { status: 415 });
  }

  const tooLarge = () =>
    NextResponse.json(
      { error: "Photos are too large. Please remove one and try again." },
      { status: 413 },
    );
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge();

  let body: IncomingOrder;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return tooLarge();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed as IncomingOrder;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: something filled the field people can't see. Answer with an error
  // rather than a fake success, so a customer whose browser autofilled it still
  // learns the request didn't go through.
  if (text(body.hp, 200) !== "") {
    return NextResponse.json(
      { error: `We couldn't send your request. ${CALL_US}` },
      { status: 400 },
    );
  }

  const isCustom = body.mode === "custom";

  // --- shared: contact ----------------------------------------------
  const contactName = text(body.contactName, 120);
  const phone = text(body.phone, 40);
  const email = text(body.email, 160);
  if (!contactName || !isValidPhone(phone) || !isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please include your name, phone and email." },
      { status: 400 },
    );
  }
  const description = text(body.description, 2000);

  // --- shared: location -----------------------------------------------
  const address = text(body.address, 200);
  if (address.length < 5) {
    return NextResponse.json(
      { error: "Please include the job address." },
      { status: 400 },
    );
  }
  const lat = coordinate(body.lat, 90);
  const lng = coordinate(body.lng, 180);
  const mapLink =
    lat !== null && lng !== null
      ? `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`
      : null;

  // --- shared: preferred date/time ------------------------------------
  const dates = Array.isArray(body.dates)
    ? body.dates
        .filter(isIsoDate)
        .slice(0, 6)
    : [];
  const timeFrom = clockTime(body.timeFrom);
  const timeTo = clockTime(body.timeTo);
  const whenText = formatWhen(dates, timeFrom, timeTo);

  // --- task-specific bits -------------------------------------------
  let subject: string;
  let title: string;
  let subtitle: string;
  const rows: Row[] = [];
  let job: Pick<NewOrder, "quantity" | "timing" | "estimateCents"> = {};

  if (isCustom) {
    if (description.length < 5) {
      return NextResponse.json(
        { error: "Please describe what you need done." },
        { status: 400 },
      );
    }
    subject = "New custom request — HandyCore";
    title = "Custom request";
    subtitle = "Something else on the list";
    rows.push({ label: "Details", value: description });
  } else {
    const lines = orderLines(body);
    if (!lines) {
      return NextResponse.json({ error: "Unknown service." }, { status: 400 });
    }
    const pkg: PackageId = body.package === "express" ? "express" : "basic";
    const estimate = estimateForLines(lines, pkg);
    const pkgName = packages.find((p) => p.id === pkg)?.name ?? pkg;
    const quantityText = lines.map((l) => quantityLabel(l.task, l.quantity)).join(", ");
    job = { quantity: quantityText, timing: pkgName, estimateCents: estimate * 100 };

    const [first] = lines;
    if (lines.length === 1) {
      title = first.task.title;
      rows.push(
        { label: "Includes", value: first.task.includes.join(" · ") },
        { label: "Quantity", value: quantityText },
      );
    } else {
      title = lines.map((l) => l.task.title).join(" + ");
      for (const l of lines) {
        const price = formatCad(estimateFor(l.task, l.quantity, pkg));
        rows.push({
          label: quantityLabel(l.task, l.quantity),
          value: `${l.task.title}, from ${price}`,
        });
      }
    }
    subject = `New service request — ${first.task.title}${lines.length > 1 ? ` + ${lines.length - 1} more` : ""}`;
    subtitle = body.mode === "estimate" ? "Instant estimate" : first.category.title;
    rows.push(
      { label: "Timing", value: pkgName },
      { label: "Estimate", value: `from ${formatCad(estimate)} (indicative)` },
    );
    if (description) rows.push({ label: "Notes", value: description });
  }

  // --- shared: location + timing rows -------------------------------
  rows.push({ label: "Address", value: address });
  if (mapLink) rows.push({ label: "Map", value: "Open in Maps", href: mapLink });
  if (whenText) rows.push({ label: "When", value: whenText });

  // --- shared: contact rows -----------------------------------------
  rows.push(
    { label: "Name", value: contactName },
    { label: "Phone", value: phone },
    { label: "Email", value: email },
  );

  // --- shared: photos -----------------------------------------------
  const photos: unknown[] = Array.isArray(body.photos)
    ? body.photos.slice(0, MAX_PHOTOS)
    : [];
  const attachments: Attachment[] = [];
  for (const [i, photo] of photos.entries()) {
    const { name, dataUrl } = (photo ?? {}) as { name?: unknown; dataUrl?: unknown };
    if (typeof dataUrl !== "string") continue;
    const match = /^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
    if (!match) continue;
    const [, mime, base64] = match;
    // trust the file's own signature, not the type the sender claims
    if (!ALLOWED_IMAGE.includes(mime) || sniffImage(base64) !== mime) continue;
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    attachments.push({
      filename: sanitizeName(text(name, 200), i, ext),
      content: base64,
      mime,
    });
  }
  rows.push({ label: "Photos", value: `${attachments.length} attached` });

  // --- delivery -----------------------------------------------------
  // The admin panel, email and Telegram are independent: one failing must never
  // cost the others, and the order counts as delivered if any of them lands.
  const [savedResult, emailResult, telegramResult] = await Promise.all([
    saveOrder(
      {
        ...job,
        title,
        category: subtitle,
        description,
        contactName,
        phone,
        email,
        address,
        lat,
        lng,
        preferredTime: whenText,
        source: arrivalSource(body.arrival, request.headers.get("host") ?? ""),
      },
      attachments,
    ),
    withTimeout(
      sendEmail({ subject, title, subtitle, rows, attachments, replyTo: email }),
    ),
    sendTelegram({ title, subtitle, rows, attachments }),
  ]);

  if ([savedResult, emailResult, telegramResult].includes("sent")) {
    return NextResponse.json({ ok: true, delivered: true });
  }

  if ([savedResult, emailResult, telegramResult].every((r) => r === "skipped")) {
    console.error(
      "[order] NOT delivered: set DATABASE_URL, RESEND_API_KEY, or TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.",
    );
    // `next dev` has no channels set up, so let the whole flow be tried there.
    // Anywhere else the customer must never see success for a lost order.
    if (process.env.NODE_ENV === "development") {
      return NextResponse.json({ ok: true, delivered: false });
    }
  }

  return NextResponse.json(
    { error: `We couldn't send your request. ${CALL_US}` },
    { status: 502 },
  );
}

/* ---- delivery channels -------------------------------------------- */
type Delivery = "sent" | "skipped" | "failed";
type Attachment = { filename: string; content: string; mime: string };

/** A channel that hangs must not leave the customer on "Sending…" forever. */
async function withTimeout(delivery: Promise<Delivery>): Promise<Delivery> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<Delivery>((resolve) => {
    timer = setTimeout(() => {
      console.error("[order] email timed out");
      resolve("failed");
    }, DELIVERY_TIMEOUT_MS);
  });
  try {
    return await Promise.race([delivery, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function sendEmail({
  subject,
  title,
  subtitle,
  rows,
  attachments,
  replyTo,
}: {
  subject: string;
  title: string;
  subtitle: string;
  rows: Row[];
  attachments: Attachment[];
  replyTo: string;
}): Promise<Delivery> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "skipped";

  const to = process.env.ORDER_TO_EMAIL || "info@handycore.co";
  const from = process.env.ORDER_FROM_EMAIL || "HandyCore Orders <orders@handycore.co>";

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo,
      subject,
      html: buildHtml(title, subtitle, rows),
      attachments: attachments.map(({ filename, content }) => ({ filename, content })),
    });
    if (error) {
      console.error("[order] Resend error:", error);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error("[order] email failed:", err);
    return "failed";
  }
}

/**
 * Pushes the same order into a Telegram chat or channel. Both env vars must be
 * present or the channel is simply skipped, so the site keeps working before
 * the bot is set up. Photos follow the text as an album and are best-effort:
 * the details are what matter, and they are already in the email too.
 */
async function sendTelegram({
  title,
  subtitle,
  rows,
  attachments,
}: {
  title: string;
  subtitle: string;
  rows: Row[];
  attachments: Attachment[];
}): Promise<Delivery> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return "skipped";

  const api = `https://api.telegram.org/bot${token}`;
  try {
    const res = await fetch(`${api}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: buildTelegramText(title, subtitle, rows),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(
        "[order] Telegram error:",
        res.status,
        await res.text().catch(() => ""),
      );
      return "failed";
    }

    if (attachments.length > 0) {
      try {
        const form = new FormData();
        form.append("chat_id", chatId);
        const files = attachments.map(
          (a) => new Blob([Buffer.from(a.content, "base64")], { type: a.mime }),
        );
        // an album needs at least two items, so a lone photo has its own method
        const single = files.length === 1;
        if (single) {
          form.append("photo", files[0], attachments[0].filename);
        } else {
          form.append(
            "media",
            JSON.stringify(
              files.map((_, i) => ({ type: "photo", media: `attach://p${i}` })),
            ),
          );
          files.forEach((f, i) => form.append(`p${i}`, f, attachments[i].filename));
        }
        const photoRes = await fetch(`${api}/${single ? "sendPhoto" : "sendMediaGroup"}`, {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
        });
        if (!photoRes.ok) {
          console.error("[order] Telegram photos failed:", photoRes.status);
        }
      } catch (err) {
        console.error("[order] Telegram photos failed:", err);
      }
    }

    return "sent";
  } catch (err) {
    console.error("[order] Telegram failed:", err);
    return "failed";
  }
}

/* ---- helpers ------------------------------------------------------ */
/** The jobs ordered, priced from our own catalogue; null if any is unknown. */
function orderLines(body: IncomingOrder): OrderLine[] | null {
  const raw: unknown[] =
    body.mode === "estimate" ? (Array.isArray(body.items) ? body.items : []) : [body];
  if (raw.length === 0 || raw.length > MAX_LINES) return null;
  const lines: OrderLine[] = [];
  for (const item of raw) {
    const { categorySlug, taskTitle, quantity } = (item ?? {}) as Record<string, unknown>;
    const found = findTask(categorySlug, taskTitle);
    if (!found) return null;
    lines.push({ ...found, quantity: clampQuantity(quantity) });
  }
  return lines;
}
function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function coordinate(v: unknown, limit: number): number | null {
  return typeof v === "number" && Math.abs(v) <= limit ? v : null;
}
function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  // rejects days that don't exist, such as 2026-02-31
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}
function clockTime(v: unknown): string {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : "";
}
function sniffImage(base64: string): string | null {
  const head = Buffer.from(base64.slice(0, 16), "base64");
  if (head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}
function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}
function isValidPhone(v: string): boolean {
  return v.replace(/[^0-9]/g, "").length >= 7;
}
function fmtTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
function formatWhen(dates: string[], from: string, to: string): string {
  if (dates.length === 0) return "";
  const days = dates
    .map((iso) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    })
    .join(" · ");
  const window = from && to ? ` · ${fmtTime(from)}–${fmtTime(to)}` : "";
  return days + window;
}
function sanitizeName(name: string, i: number, ext: string): string {
  const base = (name || `photo-${i + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  return /\.(jpe?g|png|webp)$/i.test(base) ? base : `${base}.${ext}`;
}

function buildHtml(title: string, subtitle: string, rows: Row[]): string {
  const rowHtml = ({ label, value, href }: Row) => {
    const cell = href
      ? `<a href="${escapeHtml(href)}" style="color:#c88f00;font-weight:600">${escapeHtml(value)}</a>`
      : escapeHtml(value);
    return `<tr><td style="padding:6px 14px 6px 0;color:#6b6b6b;font-size:13px;white-space:nowrap;vertical-align:top">${escapeHtml(
      label,
    )}</td><td style="padding:6px 0;color:#121212;font-size:14px;font-weight:600">${cell}</td></tr>`;
  };
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto">
    <div style="background:#121212;color:#fff;border-radius:16px;padding:20px 24px">
      <div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#f4b400">${escapeHtml(
        subtitle,
      )}</div>
      <div style="font-size:20px;font-weight:800;margin-top:4px">${escapeHtml(title)}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-top:16px">
      ${rows.map(rowHtml).join("")}
    </table>
  </div>`;
}

/**
 * Telegram's HTML mode understands only a handful of tags, so everything the
 * customer typed is escaped. The 4096 character limit counts the text after
 * parsing, and the field caps above keep it well below that. Never cut the
 * escaped string: a split tag or entity makes Telegram reject the message.
 */
function buildTelegramText(title: string, subtitle: string, rows: Row[]): string {
  return [
    `🔔 <b>${escapeTg(title)}</b>`,
    `<i>${escapeTg(subtitle)}</i>`,
    "",
    ...rows.map(({ label, value, href }) =>
      href
        ? `<b>${escapeTg(label)}:</b> <a href="${escapeTg(href)}">${escapeTg(value)}</a>`
        : `<b>${escapeTg(label)}:</b> ${escapeTg(value)}`,
    ),
  ].join("\n");
}

function escapeTg(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");
}
