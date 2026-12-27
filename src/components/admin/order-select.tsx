"use client";

import { useRouter } from "next/navigation";
import { Field, inputClass } from "./ui";

/** Fills a new invoice from an order by reopening the page with that order. */
export function OrderSelect({
  value,
  options,
}: {
  value: string;
  options: { id: string; label: string }[];
}) {
  const router = useRouter();
  return (
    <Field label="Взять данные из заказа" className="mb-5 max-w-xl">
      <select
        value={value}
        onChange={(e) =>
          router.push(e.target.value ? `/admin/invoices/new?order=${e.target.value}` : "/admin/invoices/new")
        }
        className={inputClass}
      >
        <option value="">Заполню сам</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
