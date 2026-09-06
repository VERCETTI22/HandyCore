import { NextResponse } from "next/server";
import {
  getCategory,
  estimateFor,
  formatCad,
  packages,
  type PackageId,
} from "@/lib/order-catalog";

export const runtime = "nodejs";

type IncomingPhoto = { name?: string; type?: string; dataUrl?: string };
type IncomingOrder = {
  mode?: string;
  categorySlug?: string;
  taskTitle?: string;
  quantity?: number;
  package?: string;
  description?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  dates?: string[];
  timeFrom?: string;
  timeTo?: string;
  photos?: IncomingPhoto[];
  hp?: string; // honeypot
};

type Row = { label: string; value: string };

const ALLOWED_IMAGE = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTOS = 5;
const MAX_TOTAL_BASE64 = 9 * 1024 * 1024; // ~9MB of base64 across all photos

/* ------------------------------------------------------------------ */
/*  Best-effort rate limit (per serverless instance, in memory).       */
/*  Generous enough that a real customer never hits it, but a burst of  */
/*  bot submissions from one IP gets throttled. Honeypot is the main    */
/*  bot filter; this is a second, cheap layer.                          */
/* ------------------------------------------------------------------ */
const RL_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RL_MAX = 6; // requests per window per IP
const rlHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (rlHits.get(ip) ?? []).filter((t) => now - t < RL_WINDOW_MS);
  recent.push(now);
  rlHits.set(ip, recent);
  if (rlHits.size > 5000) {
    for (const [key, times] of rlHits) {
      if (times.every((t) => now - t >= RL_WINDOW_MS)) rlHits.delete(key);
    }
  }
  return recent.length > RL_MAX;
}

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  if (isRateLimited(clientIp(request))) {
    return NextResponse.json(
      { error: "Too many requests. Please try again in a few minutes." },
      { status: 429 },
    );
  }

  let body: IncomingOrder;
  try {
    body = (await request.json()) as IncomingOrder;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: a bot filled the hidden field — accept silently, send nothing.
  if (body.hp && body.hp.trim() !== "") {
    return NextResponse.json({ ok: true, delivered: false });
  }

  const isCustom = body.mode === "custom";

  // --- shared: contact ----------------------------------------------
  const contactName = (body.contactName ?? "").trim().slice(0, 120);
  const phone = (body.phone ?? "").trim().slice(0, 40);
  const email = (body.email ?? "").trim().slice(0, 160);
  if (!contactName || !isValidPhone(phone) || !isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please include your name, phone and email." },
      { status: 400 },
    );
  }
  const description = (body.description ?? "").trim().slice(0, 2000);

  // --- shared: location -----------------------------------------------
  const address = (body.address ?? "").trim().slice(0, 200);
  if (address.length < 5) {
    return NextResponse.json(
      { error: "Please include the job address." },
      { status: 400 },
    );
  }
  const lat = typeof body.lat === "number" && isFinite(body.lat) ? body.lat : null;
  const lng = typeof body.lng === "number" && isFinite(body.lng) ? body.lng : null;
  const mapLink =
    lat !== null && lng !== null
      ? `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`
      : null;

  // --- shared: preferred date/time ------------------------------------
  const dates = Array.isArray(body.dates)
    ? body.dates
        .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .slice(0, 6)
    : [];
  const timeFrom = /^\d{2}:\d{2}$/.test(body.timeFrom ?? "") ? body.timeFrom! : "";
  const timeTo = /^\d{2}:\d{2}$/.test(body.timeTo ?? "") ? body.timeTo! : "";
  const whenText = formatWhen(dates, timeFrom, timeTo);

  // --- task-specific bits -------------------------------------------
  let subject: string;
  let title: string;
  let subtitle: string;
  const rows: Row[] = [];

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
    const category = body.categorySlug ? getCategory(body.categorySlug) : undefined;
    if (!category) {
      return NextResponse.json({ error: "Unknown service category." }, { status: 400 });
    }
    const task = category.tasks.find((t) => t.title === body.taskTitle);
    if (!task) {
      return NextResponse.json({ error: "Unknown task." }, { status: 400 });
    }
    const quantity = Math.min(50, Math.max(1, Math.round(Number(body.quantity) || 1)));
    const pkg: PackageId = body.package === "express" ? "express" : "basic";
    const estimate = estimateFor(task, quantity, pkg);
    const pkgName = packages.find((p) => p.id === pkg)?.name ?? pkg;

    subject = `New service request — ${task.title}`;
    title = task.title;
    subtitle = category.title;
    rows.push(
      { label: "Includes", value: task.includes.join(" · ") },
      { label: "Quantity", value: `${quantity} ${task.unit}${quantity > 1 ? "s" : ""}` },
      { label: "Timing", value: pkgName },
      { label: "Estimate", value: `from ${formatCad(estimate)} (indicative)` },
    );
    if (description) rows.push({ label: "Notes", value: description });
  }

  // --- shared: location + timing rows -------------------------------
  rows.push({ label: "Address", value: address });
  if (mapLink) rows.push({ label: "Map", value: mapLink });
  if (whenText) rows.push({ label: "When", value: whenText });

  // --- shared: contact rows -----------------------------------------
  rows.push(
    { label: "Name", value: contactName },
    { label: "Phone", value: phone },
    { label: "Email", value: email },
  );

  // --- shared: photos -----------------------------------------------
  const photos = Array.isArray(body.photos) ? body.photos.slice(0, MAX_PHOTOS) : [];
  let totalBase64 = 0;
  const attachments: { filename: string; content: string }[] = [];
  for (const [i, photo] of photos.entries()) {
    if (!photo?.dataUrl || typeof photo.dataUrl !== "string") continue;
    const match = /^data:([^;]+);base64,(.+)$/.exec(photo.dataUrl);
    if (!match) continue;
    const mime = match[1];
    const base64 = match[2];
    if (!ALLOWED_IMAGE.includes(mime)) continue;
    totalBase64 += base64.length;
    if (totalBase64 > MAX_TOTAL_BASE64) {
      return NextResponse.json(
        { error: "Photos are too large. Please remove one and try again." },
        { status: 413 },
      );
    }
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    attachments.push({
      filename: sanitizeName(photo.name, i, ext),
      content: base64,
    });
  }
  rows.push({ label: "Photos", value: `${attachments.length} attached` });

  // --- delivery -----------------------------------------------------
  // Email and Telegram go out together and are independent: one failing must
  // never cost the other, and the order counts as delivered if either lands.
  const [emailResult, telegramResult] = await Promise.all([
    sendEmail({ subject, title, subtitle, rows, attachments, replyTo: email }),
    sendTelegram({ title, subtitle, rows, attachments }),
  ]);

  if (emailResult === "skipped" && telegramResult === "skipped") {
    // Nothing configured yet — never drop the order silently.
    console.warn(
      "[order] no delivery channel configured — order NOT sent. Summary:",
      JSON.stringify({
        mode: isCustom ? "custom" : "catalog",
        title,
        contactName,
        phone,
        email,
        description: description || "(none)",
        photoCount: attachments.length,
      }),
    );
    return NextResponse.json({ ok: true, delivered: false });
  }

  if (emailResult === "sent" || telegramResult === "sent") {
    return NextResponse.json({
      ok: true,
      delivered: true,
      channels: { email: emailResult, telegram: telegramResult },
    });
  }

  return NextResponse.json(
    { error: "We couldn't send your request. Please call us instead." },
    { status: 502 },
  );
}

/* ---- delivery channels -------------------------------------------- */
type Delivery = "sent" | "skipped" | "failed";
type Attachment = { filename: string; content: string };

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
      attachments,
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
        form.append(
          "media",
          JSON.stringify(
            attachments.map((_, i) => ({ type: "photo", media: `attach://p${i}` })),
          ),
        );
        attachments.forEach((a, i) => {
          const bytes = Buffer.from(a.content, "base64");
          form.append(`p${i}`, new Blob([new Uint8Array(bytes)]), a.filename);
        });
        const photoRes = await fetch(`${api}/sendMediaGroup`, {
          method: "POST",
          body: form,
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
function sanitizeName(name: string | undefined, i: number, ext: string): string {
  const base = (name || `photo-${i + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  return /\.(jpe?g|png|webp)$/i.test(base) ? base : `${base}.${ext}`;
}

function buildHtml(title: string, subtitle: string, rows: Row[]): string {
  const rowHtml = (label: string, value: string) => {
    const cell = /^https?:\/\//.test(value)
      ? `<a href="${escapeHtml(value)}" style="color:#c88f00;font-weight:600">Open in Maps</a>`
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
      ${rows.map((r) => rowHtml(r.label, r.value)).join("")}
    </table>
  </div>`;
}

/**
 * Telegram's HTML mode understands only a handful of tags, so everything the
 * customer typed is escaped and the message is capped below Telegram's 4096
 * character limit.
 */
function buildTelegramText(title: string, subtitle: string, rows: Row[]): string {
  const lines = [
    `🔔 <b>${escapeTg(title)}</b>`,
    `<i>${escapeTg(subtitle)}</i>`,
    "",
    ...rows.map((r) =>
      /^https?:\/\//.test(r.value)
        ? `<b>${escapeTg(r.label)}:</b> <a href="${escapeTg(r.value)}">Open in Maps</a>`
        : `<b>${escapeTg(r.label)}:</b> ${escapeTg(r.value)}`,
    ),
  ];
  const text = lines.join("\n");
  return text.length > 4000 ? `${text.slice(0, 3990)}…` : text;
}

function escapeTg(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");
}
