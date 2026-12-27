"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import * as z from "zod";
import type { FormState } from "@/lib/admin/form-state";
import { sendAccessLink } from "@/lib/server/admin-mail";
import {
  adminForLink,
  checkCredentials,
  createAccessToken,
  createSession,
  endSession,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  redeemAccessToken,
  redeemSetupCode,
  setSessionCookie,
} from "@/lib/server/auth";
import { clientIp, withinRateLimit } from "@/lib/server/rate-limit";

const TOO_MANY = { ok: false, message: "Слишком много попыток. Подождите 15 минут." };
const WINDOW = 15 * 60;

const credentials = z.object({
  email: z.email().max(160),
  password: z.string().min(1).max(200),
});

export async function login(_: FormState, data: FormData): Promise<FormState> {
  const wrong = { ok: false, message: "Неверный email или пароль." };
  const parsed = credentials.safeParse(Object.fromEntries(data));
  if (!parsed.success) return wrong;

  const email = normalizeEmail(parsed.data.email);
  const ip = clientIp(await headers());
  // Per address, and per account from any address with a looser limit, so that
  // guessing is slow without letting a stranger lock the owner out cheaply.
  const allowed =
    (await withinRateLimit(`login:ip:${ip}`, 20, WINDOW)) &&
    (await withinRateLimit(`login:pair:${ip}:${email}`, 8, WINDOW)) &&
    (await withinRateLimit(`login:email:${email}`, 60, WINDOW));
  if (!allowed) return TOO_MANY;

  const adminId = await checkCredentials(email, parsed.data.password);
  if (!adminId) return wrong;
  await setSessionCookie(await createSession(adminId));
  redirect("/admin");
}

export async function requestAccessLink(_: FormState, data: FormData): Promise<FormState> {
  const parsed = z.email().max(160).safeParse(data.get("email"));
  if (!parsed.success) return { ok: false, message: "Проверьте email." };

  const email = normalizeEmail(parsed.data);
  const ip = clientIp(await headers());
  if (
    !(await withinRateLimit(`link:ip:${ip}`, 10, WINDOW)) ||
    !(await withinRateLimit(`link:email:${email}`, 3, WINDOW))
  ) {
    return TOO_MANY;
  }
  // Runs after the reply, so neither its text nor its timing tells whether
  // this address belongs to an admin.
  after(async () => {
    const admin = await adminForLink(email);
    if (admin) await sendAccessLink(admin.email, await createAccessToken(admin.id));
  });
  return {
    ok: true,
    message: "Если этот адрес есть в списке админов, письмо со ссылкой придёт через минуту.",
  };
}

export async function enterSetupCode(_: FormState, data: FormData): Promise<FormState> {
  const parsed = z
    .object({ email: z.email().max(160), code: z.string().min(1).max(200) })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return { ok: false, message: "Проверьте email и код." };
  const ip = clientIp(await headers());
  if (!(await withinRateLimit(`setup:ip:${ip}`, 10, WINDOW))) return TOO_MANY;

  const token = await redeemSetupCode(parsed.data.email, parsed.data.code);
  if (!token) {
    return {
      ok: false,
      message: "Не подошло. Проверьте email и код. Если пароль уже задан, код больше не действует.",
    };
  }
  redirect(`/admin/set-password?token=${token}`);
}

export async function setPassword(_: FormState, data: FormData): Promise<FormState> {
  const parsed = z
    .object({ token: z.string().max(100), password: z.string().max(200), repeat: z.string() })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return { ok: false, message: "Проверьте пароль." };
  const { token, password, repeat } = parsed.data;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: `Пароль должен быть не короче ${MIN_PASSWORD_LENGTH} символов.` };
  }
  if (password !== repeat) return { ok: false, message: "Пароли не совпадают." };

  const ip = clientIp(await headers());
  if (!(await withinRateLimit(`redeem:ip:${ip}`, 20, WINDOW))) return TOO_MANY;

  const adminId = await redeemAccessToken(token, password);
  if (!adminId) return { ok: false, message: "Ссылка больше не работает. Запросите новую." };
  await setSessionCookie(await createSession(adminId));
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}
