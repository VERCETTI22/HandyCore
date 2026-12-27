import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Delta } from "@/components/admin/delta";
import {
  buttonClass,
  Card,
  EmptyState,
  OrderBadge,
  PageHeader,
  StatTile,
} from "@/components/admin/ui";
import { VisitsChart } from "@/components/admin/visits-chart";
import { formatCents, formatCount, formatDateTime, plural } from "@/lib/admin/format";
import { getAnalytics } from "@/lib/server/analytics";
import { requireAdmin } from "@/lib/server/auth";
import { unpaidTotal } from "@/lib/server/invoices";
import { countOrders, listOrders } from "@/lib/server/orders";

export const metadata: Metadata = { title: "Обзор" };

const more = "text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline";

export default async function OverviewPage() {
  await requireAdmin();
  const [counts, active, analytics, unpaid] = await Promise.all([
    countOrders(),
    listOrders("active", "", 1),
    getAnalytics(30),
    unpaidTotal(),
  ]);

  return (
    <>
      <PageHeader
        title="Обзор"
        actions={
          <Link href="/admin/invoices/new" className={buttonClass.primary}>
            <Plus className="size-4" aria-hidden />
            Новый инвойс
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Активные заказы"
          value={formatCount(counts.active)}
          hint={`${counts.new} ${plural(counts.new, "новый", "новых", "новых")}`}
          href="/admin/orders"
        />
        <StatTile
          label="Закрытые"
          value={formatCount(counts.completed)}
          hint={`${counts.cancelled} ${plural(counts.cancelled, "отменён", "отменены", "отменены")}`}
          href="/admin/orders?status=completed"
        />
        <StatTile
          label="Ждут оплаты"
          value={formatCents(unpaid.cents)}
          hint={`${unpaid.total} ${plural(unpaid.total, "инвойс", "инвойса", "инвойсов")}`}
          href="/admin/invoices?status=issued"
        />
        <StatTile
          label="Посетители за 30 дней"
          value={formatCount(analytics.current.visitors)}
          hint={<Delta now={analytics.current.visitors} before={analytics.previous.visitors} />}
          href="/admin/analytics"
        />
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card title="Посетители по дням" action={<Link href="/admin/analytics" className={more}>Вся аналитика</Link>}>
          <VisitsChart series={analytics.series} />
        </Card>
        <Card title="Последние заявки" action={<Link href="/admin/orders" className={more}>Все активные</Link>}>
          {active.rows.length === 0 ? (
            <EmptyState title="Активных заказов нет" />
          ) : (
            <ul className="-my-3 divide-y divide-line">
              {active.rows.slice(0, 5).map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:underline"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-ink">{o.title}</span>
                      <span className="block truncate text-sm text-muted">
                        {o.contactName} · {formatDateTime(o.createdAt)}
                      </span>
                    </span>
                    <OrderBadge status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
