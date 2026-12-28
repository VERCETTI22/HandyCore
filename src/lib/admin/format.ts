export const TIME_ZONE = "America/Toronto";

const cad = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
export const formatCents = (cents: number) => cad.format(cents / 100);

const integer = new Intl.NumberFormat("ru-RU");
export const formatCount = (n: number) => integer.format(n);

export const formatTaxRate = (bp: number) => `${bp / 100}%`;

const dateTime = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
export const formatDateTime = (d: Date) => dateTime.format(d);

const isoDay = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});
/** Today's calendar date in Ottawa, yyyy-mm-dd. */
export const todayIso = (now = new Date()) => isoDay.format(now);

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A plain calendar date has no time zone, so it is formatted in UTC. */
export function formatDay(
  iso: string,
  locale: "ru-RU" | "en-CA" = "ru-RU",
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** Russian plural: plural(2, "заказ", "заказа", "заказов") */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** Where a visitor came from, as stored by sourceOf in lib/server/analytics.ts. */
export function formatSource(source: string | null): string {
  if (source === null) return "Источник не записан";
  return source || "Напрямую";
}
