import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { ConfirmButton, SubmitButton } from "@/components/admin/form";
import { InvoiceDocument } from "@/components/admin/invoice-document";
import { InvoiceEditor } from "@/components/admin/invoice-editor";
import { MissingDetails } from "@/components/admin/missing-details";
import { buttonClass, InvoiceBadge, PageHeader } from "@/components/admin/ui";
import { formatCents, todayIso } from "@/lib/admin/format";
import { firstParam, isUuid, type SearchParams } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { getInvoice } from "@/lib/server/invoices";
import { getSettings } from "@/lib/server/settings";
import {
  deleteDraftAction,
  issueInvoiceAction,
  setInvoiceStatusAction,
  updateInvoiceAction,
} from "../../../actions/invoices";

export const metadata: Metadata = { title: "Инвойс" };

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const [invoice, settings] = await Promise.all([isUuid(id) ? getInvoice(id) : null, getSettings()]);
  if (!invoice) notFound();
  const isDraft = invoice.status === "draft";
  const business = invoice.business ?? settings.business;
  const idField = <input type="hidden" name="id" value={id} />;

  if (isDraft && firstParam((await searchParams).edit)) {
    return (
      <>
        <PageHeader back={{ href: `/admin/invoices/${id}`, label: "К черновику" }} title="Изменить инвойс" />
        <InvoiceEditor
          draft={invoice}
          business={business}
          taxRateBp={settings.taxRateBp}
          action={updateInvoiceAction.bind(null, id)}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        back={{ href: "/admin/invoices", label: "Инвойсы" }}
        title={invoice.number ?? "Черновик инвойса"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <InvoiceBadge
              status={invoice.status}
              overdue={invoice.status === "issued" && invoice.dueDate < todayIso()}
            />
            {invoice.clientName} · {formatCents(invoice.totalCents)}
            {invoice.orderId && (
              <Link
                href={`/admin/orders/${invoice.orderId}`}
                className="font-semibold text-ink underline underline-offset-4"
              >
                Заказ №{invoice.orderNumber}
              </Link>
            )}
          </span>
        }
        actions={
          <>
            {isDraft && (
              <>
                <ConfirmButton
                  action={issueInvoiceAction}
                  variant="primary"
                  label="Выставить"
                  title="Выставить инвойс?"
                  text="Он получит номер, и изменить его будет нельзя. Клиенту ничего не отправится: скачайте PDF и пришлите сами."
                  confirmLabel="Выставить"
                >
                  {idField}
                </ConfirmButton>
                <Link href={`/admin/invoices/${id}?edit=1`} className={buttonClass.outline}>
                  Изменить
                </Link>
                <ConfirmButton
                  action={deleteDraftAction}
                  variant="danger"
                  label="Удалить"
                  title="Удалить черновик?"
                  text="Вернуть его не получится."
                  confirmLabel="Удалить черновик"
                >
                  {idField}
                </ConfirmButton>
              </>
            )}
            {invoice.status === "issued" && (
              <form action={setInvoiceStatusAction}>
                {idField}
                <input type="hidden" name="status" value="paid" />
                <SubmitButton>Отметить оплаченным</SubmitButton>
              </form>
            )}
            {!isDraft && (
              <a
                href={`/admin/invoices/${id}/print`}
                target="_blank"
                rel="noopener"
                className={buttonClass.outline}
              >
                <Printer className="size-4" aria-hidden />
                Скачать PDF
              </a>
            )}
            {invoice.status === "issued" && (
              <ConfirmButton
                action={setInvoiceStatusAction}
                variant="danger"
                label="Аннулировать"
                title="Аннулировать инвойс?"
                text="Номер останется занятым, в документе появится пометка Void. Отменить это нельзя."
                confirmLabel="Аннулировать"
              >
                {idField}
                <input type="hidden" name="status" value="void" />
              </ConfirmButton>
            )}
            {invoice.status === "paid" && (
              <form action={setInvoiceStatusAction}>
                {idField}
                <input type="hidden" name="status" value="issued" />
                <SubmitButton variant="outline">Снять отметку об оплате</SubmitButton>
              </form>
            )}
          </>
        }
      />
      {isDraft && <MissingDetails business={business} isOwner={admin.role === "owner"} />}
      <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-5 sm:p-10">
        <InvoiceDocument {...invoice} business={business} />
      </div>
    </>
  );
}
