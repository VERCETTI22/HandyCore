import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  buttonClass,
  EmptyState,
  inputClass,
  OrderBadge,
  PageHeader,
  Pager,
  Tabs,
} from "@/components/admin/ui";
import { formatCents, formatDateTime } from "@/lib/admin/format";
import { ORDER_GROUPS, type OrderGroup } from "@/lib/admin/order-status";
import { firstParam, pageParam, type SearchParams } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { countOrders, listOrders, ORDERS_PER_PAGE } from "@/lib/server/orders";

export const metadata: Metadata = { title: "Заказы" };

const groups = Object.keys(ORDER_GROUPS) as OrderGroup[];

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const requested = firstParam(params.status) as OrderGroup;
  const group = groups.includes(requested) ? requested : "active";
  const search = firstParam(params.q).trim().slice(0, 100);
  const page = pageParam(params.page);

  const [counts, { rows, total }] = await Promise.all([
    countOrders(),
    listOrders(group, search, page),
  ]);
  const href = (status: OrderGroup, p = 1) =>
    `/admin/orders?${new URLSearchParams({
      status,
      ...(search && { q: search }),
      ...(p > 1 && { page: String(p) }),
    })}`;

  return (
    <>
      <PageHeader title="Заказы" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Статус заказов"
          items={groups.map((g) => ({
            href: href(g),
            label: ORDER_GROUPS[g].label,
            count: counts[g],
            active: g === group,
          }))}
        />
        <form className="flex w-full gap-2 sm:w-auto" role="search">
          <input type="hidden" name="status" value={group} />
          <input
            name="q"
            type="search"
            aria-label="Поиск по имени, телефону, адресу или номеру"
            placeholder="Имя, телефон, адрес, №"
            defaultValue={search}
            className={`${inputClass} sm:w-64`}
          />
          <button className={buttonClass.outline} aria-label="Найти">
            <Search className="size-4" aria-hidden />
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        {rows.length === 0 ? (
          <EmptyState title={search ? "Ничего не нашлось" : "Здесь пока пусто"}>
            {search
              ? "Попробуйте другое имя, номер телефона или вкладку."
              : group === "active" && "Новые заявки с сайта появятся здесь сразу."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-4 transition-colors hover:bg-surface sm:px-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem_7rem]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-ink">{o.title}</span>
                    <span className="block truncate text-sm text-muted">
                      №{o.number} · {formatDateTime(o.createdAt)}
                    </span>
                  </span>
                  <span className="order-3 min-w-0 md:order-none">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {o.contactName}
                    </span>
                    <span className="block truncate text-sm text-muted">{o.address}</span>
                  </span>
                  <span className="order-4 text-right text-sm font-semibold text-ink md:order-none">
                    {o.estimateCents === null ? (
                      <span className="font-normal text-muted">без оценки</span>
                    ) : (
                      `от ${formatCents(o.estimateCents)}`
                    )}
                  </span>
                  <span className="text-right">
                    <OrderBadge status={o.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / ORDERS_PER_PAGE)} href={(p) => href(group, p)} />
    </>
  );
}
