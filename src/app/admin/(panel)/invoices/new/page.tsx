import type { Metadata } from "next";
import { InvoiceEditor, type InvoiceDraft } from "@/components/admin/invoice-editor";
import { MissingDetails } from "@/components/admin/missing-details";
import { OrderSelect } from "@/components/admin/order-select";
import { PageHeader } from "@/components/admin/ui";
import { addDays, todayIso } from "@/lib/admin/format";
import { firstParam, isUuid, type SearchParams } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { getOrder, listOrders } from "@/lib/server/orders";
import { getSettings } from "@/lib/server/settings";
import { createInvoiceAction } from "../../../actions/invoices";

export const metadata: Metadata = { title: "Новый инвойс" };

export default async function NewInvoicePage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const orderId = firstParam((await searchParams).order);
  const [settings, order, active, completed] = await Promise.all([
    getSettings(),
    isUuid(orderId) ? getOrder(orderId) : null,
    listOrders("active", "", 1),
    listOrders("completed", "", 1),
  ]);

  const options = [...active.rows, ...completed.rows];
  if (order && !options.some((o) => o.id === order.id)) options.unshift(order);

  const today = todayIso();
  const draft: InvoiceDraft = {
    orderId: order?.id ?? null,
    clientName: order?.contactName ?? "",
    clientEmail: order?.email ?? "",
    clientPhone: order?.phone ?? "",
    clientAddress: order?.address ?? "",
    issueDate: today,
    dueDate: addDays(today, settings.dueDays),
    // the site's estimate already covers the whole quantity
    items: [
      {
        // a custom request has no catalogue title worth printing, only the client's words
        description: order
          ? order.quantity
            ? `${order.title}, ${order.quantity}`
            : order.description.slice(0, 500) || order.title
          : "",
        quantityHundredths: 100,
        unitPriceCents: order?.estimateCents ?? 0,
      },
    ],
    chargeTax: true,
    note: settings.defaultNote,
  };

  return (
    <>
      <PageHeader back={{ href: "/admin/invoices", label: "Инвойсы" }} title="Новый инвойс" />
      <MissingDetails business={settings.business} isOwner={admin.role === "owner"} />
      {options.length > 0 && (
        <OrderSelect
          value={order?.id ?? ""}
          options={options.map((o) => ({
            id: o.id,
            label: `№${o.number} · ${o.contactName} · ${o.title}`,
          }))}
        />
      )}
      <InvoiceEditor
        key={order?.id ?? "blank"}
        draft={draft}
        business={settings.business}
        taxRateBp={settings.taxRateBp}
        action={createInvoiceAction}
      />
    </>
  );
}
