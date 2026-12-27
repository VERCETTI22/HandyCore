"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { logout } from "@/app/admin/actions/auth";

type Item = { href: string; label: string; icon: LucideIcon; ownerOnly?: boolean };

const main: Item[] = [
  { href: "/admin", label: "Обзор", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Заказы", icon: ClipboardList },
  { href: "/admin/invoices", label: "Инвойсы", icon: FileText },
  { href: "/admin/analytics", label: "Аналитика", icon: BarChart3 },
];
const manage: Item[] = [
  { href: "/admin/settings", label: "Реквизиты", icon: Settings, ownerOnly: true },
  { href: "/admin/team", label: "Команда", icon: Users, ownerOnly: true },
];

export function AdminShell({
  admin,
  newOrders,
  children,
}: {
  admin: { name: string; isOwner: boolean };
  newOrders: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname.startsWith(href);
  const extra = manage.filter((i) => admin.isOwner || !i.ownerOnly);

  const count = (href: string) =>
    href === "/admin/orders" && newOrders > 0 ? (
      <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-ink">
        {newOrders}
        <span className="sr-only"> новых</span>
      </span>
    ) : null;

  const sideLink = (item: Item) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={isActive(item.href) ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
        isActive(item.href) ? "bg-white/10 text-white" : "text-white/60 hover:text-white",
      )}
    >
      <item.icon className="size-[18px]" aria-hidden />
      {item.label}
      {count(item.href)}
    </Link>
  );

  return (
    <div className="min-h-dvh bg-surface lg:pl-60">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-ink p-4 lg:flex">
        <Link href="/admin" className="px-2 py-3">
          <Logo tone="dark" height={32} />
        </Link>
        <nav aria-label="Разделы" className="mt-5 flex flex-1 flex-col gap-1">
          {main.map(sideLink)}
          {extra.length > 0 && <hr className="my-3 border-white/10" />}
          {extra.map(sideLink)}
        </nav>
        <div className="border-t border-white/10 pt-4">
          <p className="truncate px-3 text-sm font-semibold text-white">{admin.name}</p>
          <form action={logout}>
            <button className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/60 hover:text-white">
              <LogOut className="size-[18px]" aria-hidden />
              Выйти
            </button>
          </form>
        </div>
      </aside>

      {/* phone and tablet header */}
      <header className="flex items-center gap-1 bg-ink px-4 py-2 lg:hidden">
        <Link href="/admin" className="mr-auto">
          <Logo tone="dark" height={28} />
        </Link>
        {extra.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "grid size-11 place-items-center rounded-xl",
              isActive(item.href) ? "bg-white/10 text-white" : "text-white/60",
            )}
          >
            <item.icon className="size-5" aria-hidden />
          </Link>
        ))}
        <form action={logout}>
          <button aria-label="Выйти" className="grid size-11 place-items-center text-white/60">
            <LogOut className="size-5" aria-hidden />
          </button>
        </form>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>

      {/* phone and tablet navigation */}
      <nav
        aria-label="Разделы"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {main.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold",
              isActive(item.href) ? "text-ink" : "text-muted",
            )}
          >
            {isActive(item.href) && (
              <span aria-hidden className="absolute top-0 h-0.5 w-10 rounded-full bg-brand" />
            )}
            <item.icon className="size-5" aria-hidden />
            {item.label}
            {item.href === "/admin/orders" && newOrders > 0 && (
              <span className="absolute top-2 left-1/2 ml-2 rounded-full bg-brand px-1.5 text-[0.6875rem] font-bold text-ink">
                {newOrders}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
