import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  buttonClass,
  EmptyState,
  InvoiceBadge,
  PageHeader,
  Pager,
  Tabs,
} from "@/components/admin/ui";
import { formatCents, formatDay, todayIso } from "@/lib/admin/format";
import { firstParam, pageParam, type SearchParams } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { INVOICES_PER_PAGE, listInvoices } from "@/lib/server/invoices";
import type { InvoiceStatus } from "@/lib/server/schema";

export const metadata: Metadata = { title: "Инвойсы" };

const FILTERS: { status: InvoiceStatus | null; label: string }[] = [
  { status: null, label: "Все" },
  { status: "draft", label: "Черновики" },
  { status: "issued", label: "Ждут оплаты" },
  { status: "paid", label: "Оплаченные" },
  { status: "void", label: "Аннулированные" },
];

export default async function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const requested = firstParam(params.status);
  const status = FILTERS.find((f) => f.status === requested)?.status ?? null;
  const page = pageParam(params.page);
  const { rows, total } = await listInvoices(status, page);
  const today = todayIso();
  const href = (s: InvoiceStatus | null, p = 1) => {
    const query = new URLSearchParams({ ...(s && { status: s }), ...(p > 1 && { page: String(p) }) });
    return query.size ? `/admin/invoices?${query}` : "/admin/invoices";
  };

  return (
    <>
      <PageHeader
        title="Инвойсы"
        actions={
          <Link href="/admin/invoices/new" className={buttonClass.primary}>
            <Plus className="size-4" aria-hidden />
            Новый инвойс
          </Link>
        }
      />
      <Tabs
        label="Статус инвойсов"
        items={FILTERS.map((f) => ({
          href: href(f.status),
          label: f.label,
          active: f.status === status,
        }))}
      />
      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper">
        {rows.length === 0 ? (
          <EmptyState title="Инвойсов пока нет">
            Создайте новый или откройте заказ: данные клиента подставятся сами.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((inv) => (
              <li key={inv.id}>
                <Link
                  href={`/admin/invoices/${inv.id}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-4 transition-colors hover:bg-surface sm:px-5"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-ink">{inv.clientName}</span>
                    <span className="block truncate text-sm text-muted">
                      {inv.number ?? "Без номера"} · {formatDay(inv.issueDate)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-5">
                    <span className="font-bold text-ink tabular-nums">{formatCents(inv.totalCents)}</span>
                    <span className="sm:w-28 sm:text-right">
                      <InvoiceBadge
                        status={inv.status}
                        overdue={inv.status === "issued" && inv.dueDate < today}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / INVOICES_PER_PAGE)} href={(p) => href(status, p)} />
    </>
  );
}
