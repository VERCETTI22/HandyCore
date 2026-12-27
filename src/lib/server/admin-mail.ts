import "server-only";

const PRODUCTION_URL = "https://www.handycore.co";

/** Never derived from request headers: a forged Host would redirect secret links. */
export function adminBaseUrl(): string {
  if (process.env.ADMIN_BASE_URL) return process.env.ADMIN_BASE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL) {
    return `https://${process.env.VERCEL_BRANCH_URL}`;
  }
  if (process.env.NODE_ENV !== "production") {
    return `http://localhost:${process.env.PORT ?? 3000}`;
  }
  return PRODUCTION_URL;
}

export const accessLink = (token: string) => `${adminBaseUrl()}/admin/set-password?token=${token}`;

/** Emails a one-time link. Returns false when it could not be sent. */
export async function sendAccessLink(to: string, token: string): Promise<boolean> {
  const link = accessLink(token);
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") console.info(`[admin] link for ${to}: ${link}`);
    else console.error("[admin] RESEND_API_KEY is not set, link not sent");
    return false;
  }
  try {
    const { Resend } = await import("resend");
    const { error } = await new Resend(apiKey).emails.send({
      from: process.env.ORDER_FROM_EMAIL || "HandyCore Orders <orders@handycore.co>",
      to,
      subject: "Вход в админку HandyCore",
      text: [
        "Откройте ссылку, чтобы задать пароль и войти в админку HandyCore:",
        "",
        link,
        "",
        "Ссылка работает один раз в течение 24 часов.",
        "Если вы не запрашивали вход, просто удалите это письмо.",
      ].join("\n"),
    });
    if (error) console.error("[admin] Resend error:", error);
    return !error;
  } catch (err) {
    console.error("[admin] link email failed:", err);
    return false;
  }
}
