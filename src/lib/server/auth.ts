import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, hasDatabase } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { adminTokens, admins, sessions, type AdminRole } from "./schema";

const isProduction = process.env.NODE_ENV === "production";
/** `__Host-` makes the browser refuse the cookie unless it is Secure and host-only. */
export const SESSION_COOKIE = isProduction ? "__Host-hc_admin" : "hc_admin";
const SESSION_DAYS = 14;
const LINK_HOURS = 24;

export const MIN_PASSWORD_LENGTH = 10;

export type CurrentAdmin = { id: string; name: string; email: string; role: AdminRole };

const newToken = () => randomBytes(32).toString("base64url");
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/* ---- Sessions ------------------------------------------------------ */
export async function createSession(adminId: string): Promise<string> {
  const db = getDb();
  const token = newToken();
  await db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    adminId,
    expiresAt: sql`now() + make_interval(days => ${SESSION_DAYS})`,
  });
  await db.update(admins).set({ lastLoginAt: sql`now()` }).where(eq(admins.id, adminId));
  return token;
}

export async function findSession(token: string): Promise<CurrentAdmin | null> {
  const [row] = await getDb()
    .select({ id: admins.id, name: admins.name, email: admins.email, role: admins.role })
    .from(sessions)
    .innerJoin(admins, eq(admins.id, sessions.adminId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, sql`now()`),
        isNull(admins.disabledAt),
      ),
    );
  return row ?? null;
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !hasDatabase()) return null;
  return findSession(token);
});

/** Call first in every admin page, action and route: layouts do not protect them. */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function requireOwner(): Promise<CurrentAdmin> {
  const admin = await requireAdmin();
  if (admin.role !== "owner") redirect("/admin");
  return admin;
}

/* ---- Password sign-in ---------------------------------------------- */
let decoyHash: Promise<string> | undefined;

export async function checkCredentials(email: string, password: string): Promise<string | null> {
  const [admin] = await getDb()
    .select({ id: admins.id, passwordHash: admins.passwordHash })
    .from(admins)
    .where(
      and(
        eq(admins.email, normalizeEmail(email)),
        isNull(admins.disabledAt),
        isNotNull(admins.passwordHash),
      ),
    );
  // Unknown emails cost the same time as known ones, so timing reveals nothing.
  const hash = admin?.passwordHash ?? (await (decoyHash ??= hashPassword(newToken())));
  const ok = await verifyPassword(password, hash);
  return ok && admin ? admin.id : null;
}

/* ---- One-time links ------------------------------------------------ */
/** Issues a fresh link and cancels earlier ones. */
export async function createAccessToken(adminId: string): Promise<string> {
  const token = newToken();
  await getDb().transaction(async (tx) => {
    await tx.delete(adminTokens).where(eq(adminTokens.adminId, adminId));
    await tx.insert(adminTokens).values({
      tokenHash: hashToken(token),
      adminId,
      expiresAt: sql`now() + make_interval(hours => ${LINK_HOURS})`,
    });
  });
  return token;
}

export async function findAccessToken(token: string) {
  const [row] = await getDb()
    .select({ adminId: admins.id, name: admins.name, email: admins.email })
    .from(adminTokens)
    .innerJoin(admins, eq(admins.id, adminTokens.adminId))
    .where(
      and(
        eq(adminTokens.tokenHash, hashToken(token)),
        gt(adminTokens.expiresAt, sql`now()`),
        isNull(admins.disabledAt),
      ),
    );
  return row ?? null;
}

/** Uses up the link, sets the password and signs every other device out. */
export async function redeemAccessToken(
  token: string,
  password: string,
): Promise<string | null> {
  const found = await findAccessToken(token);
  if (!found) return null;
  const passwordHash = await hashPassword(password);
  return getDb().transaction(async (tx) => {
    const used = await tx
      .delete(adminTokens)
      .where(eq(adminTokens.tokenHash, hashToken(token)))
      .returning({ adminId: adminTokens.adminId });
    if (used.length === 0) return null; // someone else redeemed it first
    await tx.delete(sessions).where(eq(sessions.adminId, found.adminId));
    await tx.update(admins).set({ passwordHash }).where(eq(admins.id, found.adminId));
    return found.adminId;
  });
}

/**
 * Finds who may receive a sign-in link. The very first owner is created here,
 * and only for the address configured in ADMIN_OWNER_EMAIL.
 */
export async function adminForLink(rawEmail: string) {
  const db = getDb();
  const email = normalizeEmail(rawEmail);
  const ownerEmail = normalizeEmail(process.env.ADMIN_OWNER_EMAIL ?? "");
  if (ownerEmail && email === ownerEmail) {
    await db
      .insert(admins)
      .values({ email, name: "Владелец", role: "owner" })
      .onConflictDoNothing();
  }
  const [admin] = await db
    .select({ id: admins.id, email: admins.email, name: admins.name })
    .from(admins)
    .where(and(eq(admins.email, email), isNull(admins.disabledAt)));
  return admin ?? null;
}

/* ---- First sign-in without email ------------------------------------ */
const MIN_SETUP_CODE_LENGTH = 16;

/** Offered only when a long enough code is set on the host. */
export const setupCodeEnabled = () =>
  (process.env.ADMIN_SETUP_CODE ?? "").trim().length >= MIN_SETUP_CODE_LENGTH;

/**
 * Lets the owner choose their first password when email does not work. Knowing
 * ADMIN_SETUP_CODE proves access to the hosting account. Once the owner has a
 * password the code does nothing, so it cannot be used to take the account over.
 */
export async function redeemSetupCode(rawEmail: string, code: string): Promise<string | null> {
  if (!setupCodeEnabled()) return null;
  const sha = (value: string) => createHash("sha256").update(value.trim()).digest();
  const codeMatches = timingSafeEqual(sha(code), sha(process.env.ADMIN_SETUP_CODE!));
  const ownerEmail = normalizeEmail(process.env.ADMIN_OWNER_EMAIL ?? "");
  if (!codeMatches || !ownerEmail || normalizeEmail(rawEmail) !== ownerEmail) return null;

  const found = await adminForLink(ownerEmail);
  if (!found) return null;
  const [owner] = await getDb()
    .select({ id: admins.id })
    .from(admins)
    .where(and(eq(admins.id, found.id), eq(admins.role, "owner"), isNull(admins.passwordHash)));
  return owner ? createAccessToken(owner.id) : null;
}
