"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import type { FormState } from "@/lib/admin/form-state";
import { requireAdmin, requireOwner } from "@/lib/server/auth";
import { changeOrderStatus, deleteOrder, saveOrderNotes } from "@/lib/server/orders";

export async function setOrderStatus(data: FormData) {
  const admin = await requireAdmin();
  const { id, status, reason } = z
    .object({
      id: z.uuid(),
      status: z.enum(["new", "in_progress", "completed", "cancelled"]),
      reason: z.string().trim().max(500).default(""),
    })
    .parse(Object.fromEntries(data));
  await changeOrderStatus(id, status, admin.id, reason);
  // the shell shows the number of new orders on every page
  revalidatePath("/admin", "layout");
}

export async function updateOrderNotes(_: FormState, data: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({ id: z.uuid(), notes: z.string().trim().max(4000) })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return { ok: false, message: "Заметка слишком длинная." };
  await saveOrderNotes(parsed.data.id, parsed.data.notes);
  revalidatePath(`/admin/orders/${parsed.data.id}`);
  return { ok: true, message: "Заметка сохранена." };
}

export async function removeOrder(data: FormData) {
  await requireOwner();
  await deleteOrder(z.uuid().parse(data.get("id")));
  revalidatePath("/admin", "layout");
  redirect("/admin/orders");
}
