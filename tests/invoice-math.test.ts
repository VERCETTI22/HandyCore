import { expect, test } from "vitest";
import { formatHundredths, invoiceTotals, parseHundredths } from "@/lib/admin/invoice-math";

test("reads amounts the way people type them", () => {
  expect(parseHundredths("1250.5")).toBe(125050);
  expect(parseHundredths("1 250,50")).toBe(125050);
  expect(parseHundredths("$1,250.50")).toBe(125050);
  expect(parseHundredths("1,250")).toBe(125000);
  expect(parseHundredths("1,5")).toBe(150);
  for (const bad of ["", "abc", "-5", "1.234", "1e5", "NaN"]) {
    expect(parseHundredths(bad)).toBeNull();
  }
});

test("formats quantities without trailing zeros", () => {
  expect([100, 150, 125, 1000].map(formatHundredths)).toEqual(["1", "1.5", "1.25", "10"]);
});

test("adds 13% HST to the subtotal, rounded to a cent", () => {
  const items = [
    { description: "a", quantityHundredths: 150, unitPriceCents: 6500 },
    { description: "b", quantityHundredths: 100, unitPriceCents: 1999 },
  ];
  expect(invoiceTotals(items, true, 1300)).toEqual({
    subtotalCents: 11749,
    taxCents: 1527,
    totalCents: 13276,
  });
  expect(invoiceTotals(items, false, 1300).totalCents).toBe(11749);
});
