"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import type { FormState } from "@/lib/admin/form-state";
import { parseHundredths } from "@/lib/admin/invoice-math";
import { sendAccessLink } from "@/lib/server/admin-mail";
import { createAccessToken, normalizeEmail, requireOwner } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { admins, adminTokens, sessions } from "@/lib/server/schema";
import { getSettings, saveSettings } from "@/lib/server/settings";

const text = (max: number) => z.string().trim().max(max);

const settingsForm = z.object({
  name: text(160).min(1),
  address: text(400),
  phone: text(40),
  email: z.email().max(160),
  hstNumber: text(20)
    .transform((v) => v.toUpperCase().replace(/[\s-]/g, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^\d{9}RT\d{4}$/)])),
  paymentInstructions: text(1000),
  taxRate: z.string(),
  dueDays: z.coerce.number().int().min(0).max(180),
  defaultNote: text(1000),
  invoicePrefix: text(12),
  nextInvoiceNumber: z.coerce.number().int().min(1).max(9_999_999),
});

export async function updateSettings(_: FormState, data: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = settingsForm.safeParse(Object.fromEntries(data));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      ok: false,
      message:
        field === "hstNumber"
          ? "Номер GST/HST выглядит так: 9 цифр, RT и 4 цифры."
          : "Проверьте заполненные поля.",
    };
  }
  const { taxRate, dueDays, defaultNote, invoicePrefix, nextInvoiceNumber, ...details } =
    parsed.data;
  const taxRateBp = parseHundredths(taxRate);
  if (taxRateBp === null || taxRateBp > 3000) {
    return { ok: false, message: "Проверьте ставку налога." };
  }
  const current = await getSettings();
  if (
    invoicePrefix === current.invoicePrefix &&
    nextInvoiceNumber < current.nextInvoiceNumber
  ) {
    return { ok: false, message: "Следующий номер нельзя уменьшить: такие инвойсы уже есть." };
  }
  await saveSettings({
    business: details,
    taxRateBp,
    dueDays,
    defaultNote,
    invoicePrefix,
    nextInvoiceNumber,
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Реквизиты сохранены." };
}

export async function inviteAdmin(_: FormState, data: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = z
    .object({ name: text(80).min(1), email: z.email().max(160) })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return { ok: false, message: "Проверьте имя и email." };

  const email = normalizeEmail(parsed.data.email);
  const [admin] = await getDb()
    .insert(admins)
    .values({ email, name: parsed.data.name })
    .onConflictDoNothing()
    .returning({ id: admins.id });
  if (!admin) return { ok: false, message: "Этот человек уже есть в списке." };

  const sent = await sendAccessLink(email, await createAccessToken(admin.id));
  revalidatePath("/admin/team");
  return sent
    ? { ok: true, message: `Приглашение отправлено на ${email}.` }
    : { ok: false, message: "Админ добавлен, но письмо не ушло. Нажмите «Отправить ссылку»." };
}

export async function resendLink(data: FormData) {
  await requireOwner();
  const id = z.uuid().parse(data.get("id"));
  const [admin] = await getDb().select().from(admins).where(eq(admins.id, id));
  if (admin && !admin.disabledAt) {
    await sendAccessLink(admin.email, await createAccessToken(admin.id));
  }
}

/** Takes effect at once: open sessions and unused links stop working. */
export async function setAdminDisabled(data: FormData) {
  await requireOwner();
  const id = z.uuid().parse(data.get("id"));
  const disabled = data.get("disabled") === "true";
  await getDb().transaction(async (tx) => {
    await tx
      .update(admins)
      .set({ disabledAt: disabled ? new Date() : null })
      .where(and(eq(admins.id, id), ne(admins.role, "owner")));
    if (disabled) {
      const others = tx.select({ id: admins.id }).from(admins).where(and(eq(admins.id, id), ne(admins.role, "owner")));
      await tx.delete(sessions).where(eq(sessions.adminId, others));
      await tx.delete(adminTokens).where(eq(adminTokens.adminId, others));
    }
  });
  revalidatePath("/admin/team");
}
