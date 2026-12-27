"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAX_DATES, useOrder } from "./order-context";
import { isoDate } from "./order-draft";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYS_PER_PAGE = 21;
const MAX_PAGE = 8; // about half a year ahead

const WINDOWS = [
  { label: "Any time", from: "08:00", to: "20:00" },
  { label: "Morning", from: "08:00", to: "12:00" },
  { label: "Afternoon", from: "12:00", to: "17:00" },
  { label: "Evening", from: "17:00", to: "20:00" },
];

/** every half hour of the working day, 8:00 to 20:00 */
const TIMES = Array.from({ length: 25 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 ? "30" : "00"}`;
});

export function formatTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: m ? "2-digit" : undefined,
  });
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/**
 * Three rolling weeks starting from the current one. A month grid would show
 * mostly past days whenever someone books near the end of a month.
 */
export function DateTimePicker() {
  const { dates, toggleDate, timeFrom, timeTo, update } = useOrder();
  const [page, setPage] = React.useState(0);
  const preset = WINDOWS.find((w) => w.from === timeFrom && w.to === timeTo);
  const [exact, setExact] = React.useState(!preset);

  const now = new Date();
  const today = isoDate(now);
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const days = Array.from({ length: DAYS_PER_PAGE }, (_, i) =>
    addDays(monday, page * DAYS_PER_PAGE + i),
  );
  const range = [days[0], days[DAYS_PER_PAGE - 1]]
    .map((d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" }))
    .join(" – ");
  const full = dates.length >= MAX_DATES;

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-ink" aria-live="polite">
          {range}
        </span>
        <div className="flex">
          <PageButton label="Earlier dates" disabled={page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-5 w-5" />
          </PageButton>
          <PageButton
            label="Later dates"
            disabled={page === MAX_PAGE}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight className="h-5 w-5" />
          </PageButton>
        </div>
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAYS.map((w) => (
          <span key={w} aria-hidden className="pb-1 text-center text-xs font-semibold text-muted">
            {w}
          </span>
        ))}
        {days.map((d, i) => {
          const iso = isoDate(d);
          const selected = dates.includes(iso);
          const past = iso < today;
          return (
            <button
              key={iso}
              type="button"
              disabled={past || (full && !selected)}
              onClick={() => toggleDate(iso)}
              aria-pressed={selected}
              aria-label={d.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
              className={cn(
                "flex h-12 flex-col items-center justify-center rounded-xl border text-base font-semibold leading-none transition-colors",
                selected
                  ? "border-brand bg-brand text-ink"
                  : "border-line bg-paper text-ink enabled:hover:border-ink",
                "disabled:border-transparent disabled:bg-surface disabled:text-faint/60",
              )}
            >
              {d.getDate()}
              {(d.getDate() === 1 || i === 0 || iso === today) && (
                <span className="mt-1 text-[11px] font-semibold">
                  {iso === today ? "Today" : d.toLocaleDateString("en-US", { month: "short" })}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {full && (
        <p className="mt-2 text-sm text-muted">
          {MAX_DATES} days is the most you can pick. Tap one to remove it.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Time of day">
        {WINDOWS.map((w) => (
          <TimeChip
            key={w.label}
            selected={!exact && preset === w}
            onClick={() => {
              setExact(false);
              update({ timeFrom: w.from, timeTo: w.to });
            }}
          >
            {w.label}
          </TimeChip>
        ))}
        <TimeChip selected={exact} onClick={() => setExact(true)}>
          Exact hours
        </TimeChip>
      </div>

      {exact ? (
        <div className="mt-3 flex items-center gap-3">
          <TimeSelect
            label="From"
            value={timeFrom}
            options={TIMES.slice(0, -1)}
            onChange={(from) =>
              // keep the end after the start instead of warning about it
              update({
                timeFrom: from,
                timeTo: timeTo > from ? timeTo : TIMES[TIMES.indexOf(from) + 1],
              })
            }
          />
          <span className="text-muted">to</span>
          <TimeSelect
            label="To"
            value={timeTo}
            options={TIMES.filter((t) => t > timeFrom)}
            onChange={(to) => update({ timeTo: to })}
          />
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {formatTime(timeFrom)} to {formatTime(timeTo)}
        </p>
      )}
    </div>
  );
}

function PageButton({
  label,
  children,
  ...props
}: { label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface disabled:opacity-30"
      {...props}
    >
      {children}
    </button>
  );
}

function TimeChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-11 rounded-xl border px-4 text-sm font-semibold transition-colors",
        selected ? "border-ink bg-ink text-white" : "border-line bg-paper text-ink hover:border-ink",
      )}
    >
      {children}
    </button>
  );
}

function TimeSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      aria-label={`${label} time`}
      onChange={(e) => onChange(e.target.value)}
      className="h-12 min-w-0 flex-1 rounded-xl border border-line-strong bg-paper px-3 font-medium text-ink outline-none focus:border-ink"
    >
      {options.map((t) => (
        <option key={t} value={t}>
          {formatTime(t)}
        </option>
      ))}
    </select>
  );
}
