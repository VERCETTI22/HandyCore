import type { InvoiceStatus, OrderStatus } from "@/lib/server/schema";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Новый",
  in_progress: "В работе",
  completed: "Закрыт",
  cancelled: "Отменён",
};

export const ORDER_GROUPS = {
  active: { label: "Активные", statuses: ["new", "in_progress"] },
  completed: { label: "Закрытые", statuses: ["completed"] },
  cancelled: { label: "Отменённые", statuses: ["cancelled"] },
} as const satisfies Record<string, { label: string; statuses: readonly OrderStatus[] }>;

export type OrderGroup = keyof typeof ORDER_GROUPS;

export const groupOf = (status: OrderStatus): OrderGroup =>
  status === "completed" || status === "cancelled" ? status : "active";

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  draft: "Черновик",
  issued: "Выставлен",
  paid: "Оплачен",
  void: "Аннулирован",
};
