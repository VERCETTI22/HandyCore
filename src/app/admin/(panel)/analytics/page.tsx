import type { Metadata } from "next";
import { Delta } from "@/components/admin/delta";
import { Card, PageHeader, StatTile, Tabs } from "@/components/admin/ui";
import { VisitsChart } from "@/components/admin/visits-chart";
import { formatCount, formatDay } from "@/lib/admin/format";
import { firstParam, type SearchParams } from "@/lib/admin/params";
import { getAnalytics, type Breakdown } from "@/lib/server/analytics";
import { requireAdmin } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Аналитика" };

const RANGES = [7, 30, 90];
const DEVICES: Record<string, string> = {
  mobile: "Телефоны",
  tablet: "Планшеты",
  desktop: "Компьютеры",
};

function BreakdownCard({
  title,
  rows,
  label = (v) => v,
}: {
  title: string;
  rows: Breakdown[];
  label?: (value: string) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Пока нет данных.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-3">
                <span className="truncate text-ink">{label(r.label)}</span>
                <span className="font-semibold text-ink tabular-nums">{formatCount(r.visitors)}</span>
              </div>
              <div
                aria-hidden
                className="mt-1.5 h-1.5 rounded-r bg-[#a87700]"
                style={{ width: `${(r.visitors / max) * 100}%` }}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const requested = Number(firstParam((await searchParams).days));
  const days = RANGES.includes(requested) ? requested : 30;
  const { series, current, previous, paths, sources, devices } = await getAnalytics(days);
  const rate = (orders: number, visitors: number) => (visitors ? (orders / visitors) * 100 : 0);

  return (
    <>
      <PageHeader title="Аналитика" />
      <Tabs
        label="Период"
        items={RANGES.map((d) => ({
          href: `/admin/analytics?days=${d}`,
          label: `${d} дней`,
          active: d === days,
        }))}
      />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Посетители"
          value={formatCount(current.visitors)}
          hint={<Delta now={current.visitors} before={previous.visitors} />}
        />
        <StatTile
          label="Просмотры страниц"
          value={formatCount(current.views)}
          hint={<Delta now={current.views} before={previous.views} />}
        />
        <StatTile
          label="Заявки"
          value={formatCount(current.orders)}
          hint={<Delta now={current.orders} before={previous.orders} />}
        />
        <StatTile
          label="Доля заявок"
          value={`${rate(current.orders, current.visitors).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%`}
          hint="заявок на 100 посетителей"
        />
      </div>

      <Card title="Посетители по дням" className="mt-5">
        <VisitsChart series={series} />
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-semibold text-muted hover:text-ink">
            Показать таблицей
          </summary>
          <div className="mt-3 max-h-80 overflow-y-auto">
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1.5 font-medium">День</th>
                  <th className="py-1.5 text-right font-medium">Посетители</th>
                  <th className="py-1.5 text-right font-medium">Просмотры</th>
                </tr>
              </thead>
              <tbody>
                {series.toReversed().map((d) => (
                  <tr key={d.day} className="border-t border-line">
                    <td className="py-1.5">{formatDay(d.day)}</td>
                    <td className="py-1.5 text-right">{formatCount(d.visitors)}</td>
                    <td className="py-1.5 text-right">{formatCount(d.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <div className="mt-5 grid items-start gap-5 md:grid-cols-3">
        <BreakdownCard title="Откуда пришли" rows={sources} label={(v) => v || "Напрямую"} />
        <BreakdownCard title="Страницы" rows={paths} label={(v) => (v === "/" ? "Главная" : v)} />
        <BreakdownCard title="Устройства" rows={devices} label={(v) => DEVICES[v] ?? v} />
      </div>
      <p className="mt-5 text-sm text-muted">
        Человек считается один раз в день. Cookie не ставятся, IP-адреса не сохраняются, роботы и ваши
        собственные заходы не учитываются.
      </p>
    </>
  );
}
