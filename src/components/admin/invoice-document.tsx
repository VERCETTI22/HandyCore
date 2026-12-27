import Image from "next/image";
import { formatCents, formatDay, formatTaxRate } from "@/lib/admin/format";
import { formatHundredths, lineTotalCents, type InvoiceItem } from "@/lib/admin/invoice-math";
import type { BusinessDetails, InvoiceStatus } from "@/lib/server/schema";

export type InvoiceDocumentProps = {
  number: string | null;
  status: InvoiceStatus;
  business: BusinessDetails;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItem[];
  chargeTax: boolean;
  taxRateBp: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  note: string;
};

/** Marks a detail that nobody has filled in yet, so it can't be mistaken for a real one. */
function Stub({ children }: { children: string }) {
  return <span className="rounded bg-red-100 px-1 text-red-800">[{children}]</span>;
}

const day = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? formatDay(iso, "en-CA", { day: "numeric", month: "long", year: "numeric" })
    : "";

const heading = "text-[0.6875rem] font-bold tracking-wide text-muted uppercase";

/**
 * The invoice the client receives, in English. One template serves the live
 * preview, the invoice page and the printed PDF. An issued invoice shows the
 * tax details a GST/HST registrant's client needs: seller, registration
 * number, date, terms, description, rate and tax amount.
 */
export function InvoiceDocument(p: InvoiceDocumentProps) {
  const { business: b } = p;
  const terms = p.issueDate === p.dueDate ? "Due on receipt" : `Due by ${day(p.dueDate)}`;
  return (
    <article lang="en" className="invoice-sheet relative bg-white text-sm text-text">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 border-b-4 border-brand pb-6">
        <div className="flex items-start gap-3">
          <Image src="/logo.png" alt="" width={44} height={48} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-ink">{b.name}</p>
            <p className="whitespace-pre-line text-muted">
              {b.address || <Stub>Business address</Stub>}
            </p>
            <p className="text-muted">
              {b.phone} · {b.email}
            </p>
            {b.hstNumber && <p className="text-muted">GST/HST No. {b.hstNumber}</p>}
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-extrabold text-ink">Invoice</p>
          <p className="font-semibold text-ink">{p.number ?? "Draft"}</p>
          {p.status === "paid" && <p className="font-bold text-green-800">Paid</p>}
          {p.status === "void" && <p className="font-bold text-red-700">Void</p>}
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-6">
        <div className="min-w-0">
          <h3 className={heading}>Bill to</h3>
          <p className="mt-1.5 font-bold break-words text-ink">
            {p.clientName || <Stub>Client name</Stub>}
          </p>
          <p className="break-words whitespace-pre-line">{p.clientAddress}</p>
          <p className="break-words">{p.clientPhone}</p>
          <p className="break-words">{p.clientEmail}</p>
        </div>
        <dl className="grid content-start gap-3 text-right">
          <div>
            <dt className={heading}>Invoice date</dt>
            <dd className="mt-0.5">{day(p.issueDate)}</dd>
          </div>
          <div>
            <dt className={heading}>Payment terms</dt>
            <dd className="mt-0.5">{terms}</dd>
          </div>
        </dl>
      </div>

      <table className="mt-8 w-full border-collapse">
        <thead>
          <tr className={`${heading} border-b border-line-strong`}>
            <th className="py-2 pr-3 text-left">Description</th>
            <th className="px-2 py-2 text-right">Qty</th>
            <th className="px-2 py-2 text-right">Price</th>
            <th className="py-2 pl-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {p.items.map((item, i) => (
            <tr key={i} className="break-inside-avoid border-b border-line align-top">
              <td className="py-2.5 pr-3 break-words whitespace-pre-line">
                {item.description || <Stub>Work description</Stub>}
              </td>
              <td className="px-2 py-2.5 text-right">{formatHundredths(item.quantityHundredths)}</td>
              <td className="px-2 py-2.5 text-right">{formatCents(item.unitPriceCents)}</td>
              <td className="py-2.5 pl-2 text-right">{formatCents(lineTotalCents(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto w-full max-w-64 space-y-1.5 break-inside-avoid tabular-nums">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatCents(p.subtotalCents)}</dd>
        </div>
        {p.chargeTax && (
          <div className="flex justify-between">
            <dt>HST ({formatTaxRate(p.taxRateBp)})</dt>
            <dd>{formatCents(p.taxCents)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t-2 border-ink pt-2 text-base font-extrabold text-ink">
          <dt>Total (CAD)</dt>
          <dd>{formatCents(p.totalCents)}</dd>
        </div>
      </dl>

      <div className="mt-8 grid gap-5 break-inside-avoid">
        <div>
          <h3 className={heading}>How to pay</h3>
          <p className="mt-1.5 whitespace-pre-line">
            {b.paymentInstructions || <Stub>Payment instructions</Stub>}
          </p>
        </div>
        {p.note && (
          <div>
            <h3 className={heading}>Notes</h3>
            <p className="mt-1.5 whitespace-pre-line">{p.note}</p>
          </div>
        )}
      </div>
    </article>
  );
}
