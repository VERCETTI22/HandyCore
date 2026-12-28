import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { adminBaseUrl } from "./admin-mail";

/*
 * The door in front of the admin panel. Browsers that never opened the personal
 * link get the site's ordinary 404 for every /admin address (see src/proxy.ts).
 * It only hides the panel: signing in and requireAdmin() are what protect it.
 */

const isProduction = process.env.NODE_ENV === "production";
export const DOOR_COOKIE = isProduction ? "__Host-hc_door" : "hc_door";
export const ENTRY_PATH = "/admin/enter/";

/** Browsers keep cookies for 400 days at most. Every sign-in renews it. */
export const doorCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
  maxAge: 400 * 24 * 60 * 60,
} as const;

/** Null, which keeps the door shut for everyone, unless a strong key is set. */
function entryKey(): string | null {
  const key = process.env.ADMIN_ENTRY_KEY?.trim() ?? "";
  return /^[\w-]{16,200}$/.test(key) ? key : null;
}

const digest = (key: string, text: string) => createHmac("sha256", key).update(text).digest();

export function isEntryKey(candidate: string): boolean {
  const key = entryKey();
  return key !== null && timingSafeEqual(digest(key, candidate), digest(key, key));
}

/** Derived from the key, so that changing the key shuts out every browser. */
export function doorPass(): string | null {
  const key = entryKey();
  return key && digest(key, "admin-door").toString("base64url");
}

export function isDoorPass(candidate: string | undefined): boolean {
  const key = entryKey();
  const pass = doorPass();
  if (!key || !pass || !candidate) return false;
  return timingSafeEqual(digest(key, candidate), digest(key, pass));
}

/** The personal link that opens the door, for the owner to bookmark and share. */
export function entryLink(): string | null {
  const key = entryKey();
  return key && `${adminBaseUrl()}${ENTRY_PATH}${key}`;
}

/** Second check for sign-in pages and actions, in case a request gets past the proxy. */
export async function requireDoor() {
  if (!isDoorPass((await cookies()).get(DOOR_COOKIE)?.value)) notFound();
}

export async function setDoorCookie() {
  const pass = doorPass();
  if (pass) (await cookies()).set(DOOR_COOKIE, pass, doorCookieOptions);
}
