import "server-only";
import { getDb } from "./db";
import { settings, type BusinessDetails } from "./schema";
import { business } from "@/lib/content";

export type Settings = Omit<typeof settings.$inferSelect, "id">;

/** Used until the owner saves their own. Unknown details stay empty, never invented. */
const DEFAULTS: Settings = {
  business: {
    name: business.name,
    address: "",
    phone: business.phoneDisplay,
    email: business.email,
    hstNumber: "",
    paymentInstructions: "",
  },
  taxRateBp: 1300, // Ontario HST: 13% (canada.ca, checked December 2026)
  dueDays: 14,
  defaultNote: "",
  invoicePrefix: "INV-",
  nextInvoiceNumber: 1,
};

export async function getSettings(): Promise<Settings> {
  const [row] = await getDb().select().from(settings);
  return row ?? DEFAULTS;
}

export async function saveSettings(values: Settings) {
  await getDb()
    .insert(settings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: settings.id, set: values });
}

/** What still has to be filled in before an invoice is complete. */
export function missingDetails(b: BusinessDetails): string[] {
  return [
    !b.address && "адрес бизнеса",
    !b.paymentInstructions && "способ оплаты",
    !b.hstNumber && "номер GST/HST",
  ].filter((x): x is string => Boolean(x));
}
