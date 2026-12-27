import "server-only";
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb, hasDatabase } from "./db";
import { admins, orderEvents, orderPhotos, orders, type OrderStatus } from "./schema";
import { ORDER_GROUPS, type OrderGroup } from "@/lib/admin/order-status";

export type NewOrder = Omit<
  typeof orders.$inferInsert,
  "id" | "number" | "status" | "adminNotes" | "cancelReason" | "closedAt" | "createdAt"
>;

/** Same vocabulary as the other delivery channels in /api/order. */
export type SaveResult = "sent" | "skipped" | "failed";

/** Never throws: a database outage must not cost the email or Telegram copy. */
export async function saveOrder(
  order: NewOrder,
  photos: { mime: string; content: string }[],
): Promise<SaveResult> {
  if (!hasDatabase()) return "skipped";
  try {
    await getDb().transaction(async (tx) => {
      const [{ id }] = await tx.insert(orders).values(order).returning({ id: orders.id });
      await tx.insert(orderEvents).values({ orderId: id, toStatus: "new" });
      if (photos.length > 0) {
        await tx.insert(orderPhotos).values(
          photos.map((p) => ({
            orderId: id,
            mime: p.mime,
            bytes: Buffer.from(p.content, "base64"),
          })),
        );
      }
    });
    return "sent";
  } catch (err) {
    // the driver's message can quote customer data, so log only the code
    console.error("[order] saving failed:", (err as { code?: string }).code ?? "unknown");
    return "failed";
  }
}

export const ORDERS_PER_PAGE = 20;

export async function listOrders(group: OrderGroup, search: string, page: number) {
  const filters: (SQL | undefined)[] = [inArray(orders.status, [...ORDER_GROUPS[group].statuses])];
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    const digits = search.replace(/\D/g, "");
    filters.push(
      or(
        ilike(orders.contactName, like),
        ilike(orders.email, like),
        ilike(orders.address, like),
        ilike(orders.title, like),
        digits
          ? sql`regexp_replace(${orders.phone}, '\\D', '', 'g') like ${`%${digits}%`}`
          : undefined,
        digits ? sql`${orders.number}::text = ${digits}` : undefined,
      ),
    );
  }
  const where = and(...filters);
  const db = getDb();
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(ORDERS_PER_PAGE)
      .offset((page - 1) * ORDERS_PER_PAGE),
    db.select({ total: count() }).from(orders).where(where),
  ]);
  return { rows, total };
}

export async function countOrders(): Promise<Record<OrderGroup, number> & { new: number }> {
  const rows = await getDb()
    .select({ status: orders.status, total: count() })
    .from(orders)
    .groupBy(orders.status);
  const by = (s: OrderStatus) => rows.find((r) => r.status === s)?.total ?? 0;
  return {
    new: by("new"),
    active: by("new") + by("in_progress"),
    completed: by("completed"),
    cancelled: by("cancelled"),
  };
}

export async function getOrder(id: string) {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return null;
  const [photos, events] = await Promise.all([
    db.select({ id: orderPhotos.id }).from(orderPhotos).where(eq(orderPhotos.orderId, id)),
    db
      .select({
        id: orderEvents.id,
        from: orderEvents.fromStatus,
        to: orderEvents.toStatus,
        at: orderEvents.createdAt,
        admin: admins.name,
      })
      .from(orderEvents)
      .leftJoin(admins, eq(admins.id, orderEvents.adminId))
      .where(eq(orderEvents.orderId, id))
      .orderBy(desc(orderEvents.createdAt)),
  ]);
  return { ...order, photos, events };
}

export async function getOrderPhoto(id: string) {
  const [photo] = await getDb()
    .select({ mime: orderPhotos.mime, bytes: orderPhotos.bytes })
    .from(orderPhotos)
    .where(eq(orderPhotos.id, id));
  return photo ?? null;
}

export async function changeOrderStatus(
  id: string,
  to: OrderStatus,
  adminId: string,
  cancelReason = "",
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [current] = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, id))
      .for("update");
    if (!current) return false;
    if (current.status === to) return true;
    const closed = to === "completed" || to === "cancelled";
    await tx
      .update(orders)
      .set({
        status: to,
        closedAt: closed ? sql`now()` : null,
        cancelReason: to === "cancelled" ? cancelReason : "",
      })
      .where(eq(orders.id, id));
    await tx
      .insert(orderEvents)
      .values({ orderId: id, adminId, fromStatus: current.status, toStatus: to });
    return true;
  });
}

export async function saveOrderNotes(id: string, adminNotes: string) {
  await getDb().update(orders).set({ adminNotes }).where(eq(orders.id, id));
}

/** For privacy requests: removes the order with its photos and history. */
export async function deleteOrder(id: string) {
  await getDb().delete(orders).where(eq(orders.id, id));
}
