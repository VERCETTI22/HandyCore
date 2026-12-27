"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { InvoiceDocument } from "./invoice-document";
import { ActionForm, SubmitButton } from "./form";
import { buttonClass, Card, Field, inputClass } from "./ui";
import { formatHundredths, invoiceTotals, parseHundredths } from "@/lib/admin/invoice-math";
import { formatTaxRate } from "@/lib/admin/format";
import type { FormState } from "@/lib/admin/form-state";
import type { BusinessDetails } from "@/lib/server/schema";
import { orderCategories } from "@/lib/order-catalog";

export type InvoiceDraft = {
  orderId: string | null;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  issueDate: string;
  dueDate: string;
  items: { description: string; quantityHundredths: number; unitPriceCents: number }[];
  chargeTax: boolean;
  note: string;
};

type Line = { key: number; description: string; quantity: string; price: string };

const tasks = orderCategories.flatMap((c) => c.tasks.map((t) => t.title));

export function InvoiceEditor({
  draft,
  business,
  taxRateBp,
  action,
}: {
  draft: InvoiceDraft;
  business: BusinessDetails;
  taxRateBp: number;
  action: (state: FormState, data: FormData) => Promise<FormState>;
}) {
  const [fields, setFields] = React.useState(draft);
  const nextKey = React.useRef(draft.items.length);
  const [lines, setLines] = React.useState<Line[]>(() =>
    draft.items.map((item, key) => ({
      key,
      description: item.description,
      quantity: formatHundredths(item.quantityHundredths),
      price: item.unitPriceCents ? formatHundredths(item.unitPriceCents) : "",
    })),
  );

  const set =
    (name: keyof InvoiceDraft) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFields((f) => ({ ...f, [name]: e.target.value }));
  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const canTax = business.hstNumber !== "";
  const chargeTax = fields.chargeTax && canTax;
  const items = lines.map((l) => ({
    description: l.description,
    quantityHundredths: parseHundredths(l.quantity) ?? 0,
    unitPriceCents: parseHundredths(l.price) ?? 0,
  }));
  const totals = invoiceTotals(items, chargeTax, taxRateBp);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <ActionForm action={action} className="space-y-5">
        <input type="hidden" name="orderId" value={fields.orderId ?? ""} />

        <Card title="Клиент">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ФИО" className="sm:col-span-2">
              <input name="clientName" required maxLength={160} value={fields.clientName} onChange={set("clientName")} className={inputClass} />
            </Field>
            <Field label="Адрес" className="sm:col-span-2">
              <textarea name="clientAddress" rows={2} maxLength={400} value={fields.clientAddress} onChange={set("clientAddress")} className={inputClass} />
            </Field>
            <Field label="Телефон">
              <input name="clientPhone" type="tel" maxLength={40} value={fields.clientPhone} onChange={set("clientPhone")} className={inputClass} />
            </Field>
            <Field label="Email">
              <input name="clientEmail" type="email" maxLength={160} value={fields.clientEmail} onChange={set("clientEmail")} className={inputClass} />
            </Field>
          </div>
        </Card>

        <Card title="Работы">
          <datalist id="invoice-tasks">
            {tasks.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <ul className="space-y-4">
            {lines.map((line, i) => (
              <li key={line.key} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 border-b border-line pb-4 last:border-0 last:pb-0">
                <Field label={lines.length > 1 ? `Работа ${i + 1}` : "Работа"} className="col-span-3">
                  <input name="description" list="invoice-tasks" required maxLength={500} value={line.description} onChange={(e) => setLine(line.key, { description: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Количество">
                  <input name="quantity" inputMode="decimal" required value={line.quantity} onChange={(e) => setLine(line.key, { quantity: e.target.value })} aria-invalid={parseHundredths(line.quantity) === null} className={inputClass} />
                </Field>
                <Field label="Цена, $">
                  <input name="price" inputMode="decimal" required placeholder="0.00" value={line.price} onChange={(e) => setLine(line.key, { price: e.target.value })} aria-invalid={line.price !== "" && parseHundredths(line.price) === null} className={inputClass} />
                </Field>
                <button
                  type="button"
                  aria-label={`Удалить работу ${i + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
                  className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface hover:text-red-700 disabled:opacity-30"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`${buttonClass.outline} mt-4`}
            disabled={lines.length >= 50}
            onClick={() =>
              setLines((all) => [
                ...all,
                { key: nextKey.current++, description: "", quantity: "1", price: "" },
              ])
            }
          >
            <Plus className="size-4" aria-hidden />
            Добавить работу
          </button>

          <label className="mt-5 flex items-start gap-3 border-t border-line pt-5 text-sm">
            <input
              type="checkbox"
              name="chargeTax"
              checked={chargeTax}
              disabled={!canTax}
              onChange={(e) => setFields((f) => ({ ...f, chargeTax: e.target.checked }))}
              className="mt-0.5 size-5 accent-ink"
            />
            <span>
              <span className="font-semibold text-ink">Начислить HST {formatTaxRate(taxRateBp)}</span>
              {!canTax && (
                <span className="block text-muted">
                  Налог начисляют только с номером GST/HST. Добавьте его в реквизитах.
                </span>
              )}
            </span>
          </label>
        </Card>

        <Card title="Даты и примечание">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Дата инвойса">
              <input name="issueDate" type="date" required value={fields.issueDate} onChange={set("issueDate")} className={inputClass} />
            </Field>
            <Field label="Оплатить до">
              <input name="dueDate" type="date" required min={fields.issueDate} value={fields.dueDate} onChange={set("dueDate")} className={inputClass} />
            </Field>
            <Field label="Примечание для клиента" className="sm:col-span-2">
              <textarea name="note" rows={3} maxLength={1000} value={fields.note} onChange={set("note")} className={inputClass} />
            </Field>
          </div>
        </Card>

        <SubmitButton className="w-full sm:w-auto">Сохранить черновик</SubmitButton>
      </ActionForm>

      <section aria-label="Как увидит клиент" className="xl:sticky xl:top-8">
        <h2 className="mb-3 text-sm font-semibold text-muted">Как увидит клиент</h2>
        <div className="rounded-2xl border border-line bg-white p-5 sm:p-8">
          <InvoiceDocument
            {...fields}
            number={null}
            status="draft"
            business={business}
            items={items}
            chargeTax={chargeTax}
            taxRateBp={taxRateBp}
            {...totals}
          />
        </div>
      </section>
    </div>
  );
}
