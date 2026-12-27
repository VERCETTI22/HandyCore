import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/admin/invoice-document";
import { PrintButton } from "@/components/admin/print-button";
import { isUuid } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { getInvoice } from "@/lib/server/invoices";

type Props = { params: Promise<{ id: string }> };

const load = async (params: Props["params"]) => {
  await requireAdmin();
  const { id } = await params;
  return isUuid(id) ? getInvoice(id) : null;
};

/** Browsers suggest the page title as the PDF's file name. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invoice = await load(params);
  return { title: { absolute: `HandyCore ${invoice?.number ?? "invoice"}` } };
}

export default async function PrintInvoicePage({ params }: Props) {
  const invoice = await load(params);
  if (!invoice?.business) notFound(); // drafts have no number and are not sent out
  return (
    <main className="min-h-dvh bg-surface px-4 py-6 print:bg-white print:p-0">
      {/* A4/Letter margins come from the page; the browser's own header and footer stay off */}
      <style>{`@page { margin: 14mm } @media print { html { -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>
      <div className="mx-auto mb-5 flex max-w-3xl flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted">В окне печати выберите «Сохранить как PDF».</p>
        <PrintButton />
      </div>
      <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-5 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <InvoiceDocument {...invoice} business={invoice.business} />
      </div>
    </main>
  );
}
