import "server-only";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "./db";
import { getSettings } from "./settings";
import { invoices, orders, settings, type InvoiceStatus } from "./schema";
import { invoiceTotals, type InvoiceItem } from "@/lib/admin/invoice-math";

export type InvoiceInput = {
  orderId: string | null;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItem[];
  chargeTax: boolean;
  note: string;
};

async function computed(input: InvoiceInput) {
  const { taxRateBp, business } = await getSettings();
  // Only a registered business may charge HST, whatever the form sent.
  const chargeTax = input.chargeTax && business.hstNumber !== "";
  return { ...input, chargeTax, taxRateBp, ...invoiceTotals(input.items, chargeTax, taxRateBp) };
}

export async function createInvoice(input: InvoiceInput): Promise<string> {
  const [row] = await getDb()
    .insert(invoices)
    .values(await computed(input))
    .returning({ id: invoices.id });
  return row.id;
}

/** Only drafts can change: an issued invoice is a tax record. */
export async function updateDraft(id: string, input: InvoiceInput): Promise<boolean> {
  const rows = await getDb()
    .update(invoices)
    .set(await computed(input))
    .where(and(eq(invoices.id, id), eq(invoices.status, "draft")))
    .returning({ id: invoices.id });
  return rows.length > 0;
}

export async function deleteDraft(id: string) {
  await getDb()
    .delete(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.status, "draft")));
}

/** Gives the draft the next number and freezes the seller details and totals. */
export async function issueInvoice(id: string): Promise<boolean> {
  const db = getDb();
  // the row that holds the number counter has to exist before it can be locked
  await db.insert(settings).values({ id: 1, ...(await getSettings()) }).onConflictDoNothing();
  return db.transaction(async (tx) => {
    const [config] = await tx.select().from(settings).for("update");
    const [draft] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.status, "draft")))
      .for("update");
    if (!draft) return false;
    const chargeTax = draft.chargeTax && config.business.hstNumber !== "";
    await tx
      .update(invoices)
      .set({
        status: "issued",
        number: `${config.invoicePrefix}${String(config.nextInvoiceNumber).padStart(4, "0")}`,
        business: config.business,
        chargeTax,
        taxRateBp: config.taxRateBp,
        ...invoiceTotals(draft.items, chargeTax, config.taxRateBp),
      })
      .where(eq(invoices.id, id));
    await tx.update(settings).set({ nextInvoiceNumber: config.nextInvoiceNumber + 1 });
    return true;
  });
}

const ALLOWED: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: [],
  issued: ["paid", "void"],
  paid: ["issued"], // undo a payment marked by mistake
  void: [],
};

export async function setInvoiceStatus(id: string, to: InvoiceStatus): Promise<boolean> {
  const from = (Object.keys(ALLOWED) as InvoiceStatus[]).filter((s) => ALLOWED[s].includes(to));
  if (from.length === 0) return false;
  const rows = await getDb()
    .update(invoices)
    .set({ status: to, paidAt: to === "paid" ? sql`now()` : null })
    .where(and(eq(invoices.id, id), inArray(invoices.status, from)))
    .returning({ id: invoices.id });
  return rows.length > 0;
}

export async function getInvoice(id: string) {
  const [row] = await getDb()
    .select({ invoice: invoices, orderNumber: orders.number })
    .from(invoices)
    .leftJoin(orders, eq(orders.id, invoices.orderId))
    .where(eq(invoices.id, id));
  return row ? { ...row.invoice, orderNumber: row.orderNumber } : null;
}

export const INVOICES_PER_PAGE = 20;

export async function listInvoices(status: InvoiceStatus | null, page: number) {
  const db = getDb();
  const where = status ? eq(invoices.status, status) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(invoices)
      .where(where)
      .orderBy(desc(invoices.createdAt))
      .limit(INVOICES_PER_PAGE)
      .offset((page - 1) * INVOICES_PER_PAGE),
    db.select({ total: count() }).from(invoices).where(where),
  ]);
  return { rows, total };
}

export async function invoicesForOrder(orderId: string) {
  return getDb()
    .select({
      id: invoices.id,
      number: invoices.number,
      status: invoices.status,
      totalCents: invoices.totalCents,
    })
    .from(invoices)
    .where(eq(invoices.orderId, orderId))
    .orderBy(desc(invoices.createdAt));
}

export async function unpaidTotal(): Promise<{ total: number; cents: number }> {
  const [row] = await getDb()
    .select({
      total: count(),
      cents: sql<number>`coalesce(sum(${invoices.totalCents}), 0)::float8`,
    })
    .from(invoices)
    .where(eq(invoices.status, "issued"));
  return row;
}
