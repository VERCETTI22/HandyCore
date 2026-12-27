"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import type { FormState } from "@/lib/admin/form-state";
import { parseHundredths } from "@/lib/admin/invoice-math";
import { requireAdmin } from "@/lib/server/auth";
import {
  createInvoice,
  deleteDraft,
  issueInvoice,
  setInvoiceStatus,
  updateDraft,
  type InvoiceInput,
} from "@/lib/server/invoices";

const text = (max: number) => z.string().trim().max(max);

const header = z
  .object({
    orderId: z.union([z.literal("").transform(() => null), z.uuid()]),
    clientName: text(160).min(1),
    clientEmail: z.union([z.literal(""), z.email().max(160)]),
    clientPhone: text(40),
    clientAddress: text(400),
    issueDate: z.iso.date(),
    dueDate: z.iso.date(),
    note: text(1000),
  })
  .refine((v) => v.dueDate >= v.issueDate);

const MAX_LINES = 50;
/** $1,000,000 keeps every total far inside the integer column. */
const MAX_LINE_CENTS = 100_000_000;

function readInvoice(data: FormData): InvoiceInput | string {
  const parsed = header.safeParse(Object.fromEntries(data));
  if (!parsed.success) return "Проверьте ФИО, email и даты: срок оплаты не раньше даты инвойса.";

  const descriptions = data.getAll("description").map((d) => String(d).trim().slice(0, 500));
  const quantities = data.getAll("quantity").map((q) => parseHundredths(String(q)));
  const prices = data.getAll("price").map((p) => parseHundredths(String(p)));
  if (descriptions.length === 0 || descriptions.length > MAX_LINES) return "Добавьте хотя бы одну работу.";

  const items: InvoiceInput["items"] = [];
  for (const [i, description] of descriptions.entries()) {
    const quantity = quantities[i];
    const price = prices[i];
    if (!description || !quantity || price == null || (quantity * price) / 100 > MAX_LINE_CENTS) {
      return `Проверьте описание, количество и цену в строке ${i + 1}.`;
    }
    items.push({ description, quantityHundredths: quantity, unitPriceCents: price });
  }
  if (items.reduce((sum, x) => sum + x.quantityHundredths * x.unitPriceCents, 0) / 100 > MAX_LINE_CENTS) {
    return "Сумма инвойса слишком большая.";
  }
  return { ...parsed.data, items, chargeTax: data.get("chargeTax") === "on" };
}

export async function createInvoiceAction(_: FormState, data: FormData): Promise<FormState> {
  await requireAdmin();
  const input = readInvoice(data);
  if (typeof input === "string") return { ok: false, message: input };
  const id = await createInvoice(input);
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${id}`);
}

export async function updateInvoiceAction(
  id: string,
  _: FormState,
  data: FormData,
): Promise<FormState> {
  await requireAdmin();
  const input = readInvoice(data);
  if (typeof input === "string") return { ok: false, message: input };
  if (!(await updateDraft(z.uuid().parse(id), input))) {
    return { ok: false, message: "Инвойс уже выставлен, изменить его нельзя." };
  }
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${id}`);
}

export async function issueInvoiceAction(data: FormData) {
  await requireAdmin();
  await issueInvoice(z.uuid().parse(data.get("id")));
  revalidatePath("/admin", "layout");
}

export async function setInvoiceStatusAction(data: FormData) {
  await requireAdmin();
  const { id, status } = z
    .object({ id: z.uuid(), status: z.enum(["issued", "paid", "void"]) })
    .parse(Object.fromEntries(data));
  await setInvoiceStatus(id, status);
  revalidatePath("/admin", "layout");
}

export async function deleteDraftAction(data: FormData) {
  await requireAdmin();
  await deleteDraft(z.uuid().parse(data.get("id")));
  revalidatePath("/admin/invoices");
  redirect("/admin/invoices");
}
