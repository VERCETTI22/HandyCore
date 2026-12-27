"use client";

import * as React from "react";
import { formatCount, formatDay } from "@/lib/admin/format";

type Day = { day: string; views: number; visitors: number };

/** A round axis maximum with a whole-number midpoint. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((m) => m * step).find((m) => m >= max && m % 2 === 0) ?? max;
}

const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };

/** Daily visitors as bars. One series, so the title names it and there is no legend. */
export function VisitsChart({ series }: { series: Day[] }) {
  const [active, setActive] = React.useState<number | null>(null);
  const max = niceMax(Math.max(...series.map((d) => d.visitors)));
  const labelEvery = Math.ceil(series.length / 6);
  const current = active === null ? null : series[active];

  function onKeyDown(e: React.KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((i) => Math.min(series.length - 1, Math.max(0, (i ?? series.length) + move)));
  }

  return (
    <figure>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div className="flex h-52 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden>
          {[max, max / 2, 0].map((tick) => (
            <span key={tick} className="-my-2">
              {formatCount(tick)}
            </span>
          ))}
        </div>
        <div
          className="relative h-52 rounded focus-visible:outline-2"
          tabIndex={0}
          role="group"
          aria-label="Посетители по дням. Стрелки переключают дни."
          onKeyDown={onKeyDown}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
            <span className="border-t border-line" />
            <span className="border-t border-line" />
            <span className="border-t border-line-strong" />
          </div>
          <div className="absolute inset-0 flex items-end">
            {series.map((d, i) => (
              <div
                key={d.day}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                className="flex h-full flex-1 items-end justify-center px-px"
              >
                <div
                  className={`w-full max-w-6 rounded-t transition-colors ${
                    active === null || active === i ? "bg-[#a87700]" : "bg-[#a87700]/40"
                  }`}
                  style={{ height: `${(d.visitors / max) * 100}%` }}
                />
              </div>
            ))}
          </div>
          {current && active !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 rounded-xl bg-ink px-3 py-2 text-xs whitespace-nowrap text-white"
              style={
                active < series.length / 2
                  ? { left: `${((active + 1) / series.length) * 100}%` }
                  : { right: `${(1 - active / series.length) * 100}%` }
              }
            >
              <span className="block text-white/70">{formatDay(current.day)}</span>
              <span className="block font-bold">Посетители: {formatCount(current.visitors)}</span>
              <span className="block">Просмотры: {formatCount(current.views)}</span>
            </div>
          )}
        </div>
        <div aria-hidden className="col-start-2 mt-2 flex text-xs text-muted">
          {series.map((d, i) => (
            <span key={d.day} className="relative h-4 flex-1">
              {i % labelEvery === 0 && (
                <span className="absolute left-0 whitespace-nowrap">
                  {formatDay(d.day, "ru-RU", short)}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
