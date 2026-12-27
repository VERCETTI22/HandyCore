/**
 * Invoice arithmetic. Money is whole cents and quantities are hundredths, so
 * nothing here depends on floating-point dollars. Shared by the live preview
 * and the server, which always recalculates before saving.
 */
export type InvoiceItem = {
  description: string;
  /** 150 = 1.5 */
  quantityHundredths: number;
  unitPriceCents: number;
};

export type InvoiceTotals = {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
};

export function lineTotalCents(item: InvoiceItem): number {
  return Math.round((item.quantityHundredths * item.unitPriceCents) / 100);
}

export function invoiceTotals(
  items: InvoiceItem[],
  chargeTax: boolean,
  taxRateBp: number,
): InvoiceTotals {
  const subtotalCents = items.reduce((sum, item) => sum + lineTotalCents(item), 0);
  const taxCents = chargeTax ? Math.round((subtotalCents * taxRateBp) / 10_000) : 0;
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

/** "1 250,50", "1,250.50" and "1250.5" all give 125050; anything else is null. */
export function parseHundredths(input: string): number | null {
  let value = input.replace(/[\s\u00a0$]/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(value)) value = value.replace(/,/g, "");
  value = value.replace(",", ".");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) return null;
  return Math.round(Number(value) * 100);
}

export function formatHundredths(value: number): string {
  return (value / 100).toFixed(2).replace(/\.?0+$/, "");
}
