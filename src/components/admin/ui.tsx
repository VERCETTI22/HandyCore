import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { INVOICE_STATUS_LABEL, ORDER_STATUS_LABEL } from "@/lib/admin/order-status";
import type { InvoiceStatus, OrderStatus } from "@/lib/server/schema";

export const inputClass =
  "w-full rounded-xl border border-line-strong bg-paper px-3.5 py-2.5 text-base text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:bg-surface disabled:text-muted sm:text-sm";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 sm:min-h-10";

export const buttonClass = {
  primary: cn(buttonBase, "bg-brand text-ink hover:bg-brand-600"),
  dark: cn(buttonBase, "bg-ink text-white hover:bg-ink-700"),
  outline: cn(buttonBase, "border border-line-strong bg-paper text-ink hover:bg-surface"),
  danger: cn(buttonBase, "border border-red-200 bg-paper text-red-700 hover:bg-red-50"),
};

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-extrabold text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-2xl border border-line bg-paper p-5", className)}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <span className="text-sm font-medium text-muted">{label}</span>
      <span className="mt-1.5 block text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        {value}
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </>
  );
  const box = "block rounded-2xl border border-line bg-paper p-4 sm:p-5";
  return href ? (
    <Link href={href} className={cn(box, "transition-colors hover:border-faint")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const badge = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap";

const orderTone: Record<OrderStatus, string> = {
  new: "bg-brand text-ink",
  in_progress: "bg-blue-100 text-blue-900",
  completed: "bg-green-100 text-green-900",
  cancelled: "bg-surface-200 text-muted",
};
export function OrderBadge({ status }: { status: OrderStatus }) {
  return <span className={cn(badge, orderTone[status])}>{ORDER_STATUS_LABEL[status]}</span>;
}

const invoiceTone: Record<InvoiceStatus, string> = {
  draft: "bg-surface-200 text-text",
  issued: "bg-blue-100 text-blue-900",
  paid: "bg-green-100 text-green-900",
  void: "bg-surface-200 text-muted line-through",
};
export function InvoiceBadge({ status, overdue }: { status: InvoiceStatus; overdue?: boolean }) {
  if (overdue) return <span className={cn(badge, "bg-red-100 text-red-900")}>Просрочен</span>;
  return <span className={cn(badge, invoiceTone[status])}>{INVOICE_STATUS_LABEL[status]}</span>;
}

/** Filters as links, so a filtered view can be reloaded or bookmarked. */
export function Tabs({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; count?: number; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-xl bg-surface-200 p-1">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors sm:min-h-9",
                item.active ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {item.label}
              {item.count !== undefined && (
                <span className="text-xs font-bold text-muted">{item.count}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="font-bold text-ink">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Pager({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Страницы" className="mt-4 flex items-center justify-center gap-3 text-sm">
      {page > 1 && (
        <Link href={href(page - 1)} className={buttonClass.outline} aria-label="Предыдущая страница">
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      )}
      <span className="text-muted">
        {page} из {pages}
      </span>
      {page < pages && (
        <Link href={href(page + 1)} className={buttonClass.outline} aria-label="Следующая страница">
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
