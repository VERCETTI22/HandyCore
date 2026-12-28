import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Mail, MapPin, Phone } from "lucide-react";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/admin/form";
import {
  buttonClass,
  Card,
  Field,
  inputClass,
  InvoiceBadge,
  OrderBadge,
  PageHeader,
} from "@/components/admin/ui";
import { formatCents, formatDateTime, formatSource } from "@/lib/admin/format";
import { groupOf, ORDER_GROUPS, ORDER_STATUS_LABEL } from "@/lib/admin/order-status";
import { isUuid } from "@/lib/admin/params";
import { requireAdmin } from "@/lib/server/auth";
import { invoicesForOrder } from "@/lib/server/invoices";
import { getOrder } from "@/lib/server/orders";
import type { OrderStatus } from "@/lib/server/schema";
import { removeOrder, setOrderStatus, updateOrderNotes } from "../../../actions/orders";

export const metadata: Metadata = { title: "Заказ" };

function StatusForm({
  id,
  to,
  variant,
  children,
}: {
  id: string;
  to: OrderStatus;
  variant: "primary" | "dark" | "outline";
  children: React.ReactNode;
}) {
  return (
    <form action={setOrderStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={to} />
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </form>
  );
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const order = isUuid(id) ? await getOrder(id) : null;
  if (!order) notFound();
  const invoices = await invoicesForOrder(id);
  const group = groupOf(order.status);
  const isOpen = group === "active";
  const map =
    order.lat !== null && order.lng !== null
      ? `${order.lat.toFixed(6)},${order.lng.toFixed(6)}`
      : order.address;

  const details = [
    ["Категория", order.category],
    ["Объём", order.quantity],
    ["Срочность", order.timing],
    ["Оценка на сайте", order.estimateCents === null ? null : `от ${formatCents(order.estimateCents)}`],
    ["Удобное время", order.preferredTime],
    ["Откуда пришёл", order.source === null ? null : formatSource(order.source)],
    ["Причина отмены", order.cancelReason],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <>
      <PageHeader
        back={{ href: `/admin/orders?status=${group}`, label: ORDER_GROUPS[group].label }}
        title={order.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <OrderBadge status={order.status} /> №{order.number} · {formatDateTime(order.createdAt)}
          </span>
        }
        actions={
          <>
            {order.status === "new" && (
              <StatusForm id={id} to="in_progress" variant="primary">
                Взять в работу
              </StatusForm>
            )}
            {order.status === "in_progress" && (
              <StatusForm id={id} to="completed" variant="primary">
                Закрыть заказ
              </StatusForm>
            )}
            {isOpen ? (
              <ConfirmButton
                action={setOrderStatus}
                label="Отменить"
                title="Отменить заказ?"
                text="Он перейдёт в «Отменённые». Клиент не получит уведомления, вернуть заказ можно в любой момент."
                confirmLabel="Отменить заказ"
              >
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value="cancelled" />
                <Field label="Причина, если нужна">
                  <input name="reason" maxLength={500} className={inputClass} />
                </Field>
              </ConfirmButton>
            ) : (
              <StatusForm id={id} to="in_progress" variant="outline">
                Вернуть в работу
              </StatusForm>
            )}
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-5">
          <Card title="Что нужно сделать">
            {order.description && (
              <p className="mb-5 break-words whitespace-pre-line text-ink">{order.description}</p>
            )}
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="mt-0.5 font-semibold break-words text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {order.photos.length > 0 && (
            <Card title="Фото от клиента">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {order.photos.map((photo, i) => (
                  <li key={photo.id}>
                    <a href={`/admin/photos/${photo.id}`} target="_blank" rel="noopener noreferrer">
                      {/* private, already compressed: must not go through the public image optimizer */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/admin/photos/${photo.id}`}
                        alt={`Фото ${i + 1}`}
                        loading="lazy"
                        className="aspect-square w-full rounded-xl border border-line object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Заметки для команды">
            <ActionForm action={updateOrderNotes} className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <textarea
                name="notes"
                rows={4}
                maxLength={4000}
                aria-label="Заметки, клиент их не видит"
                placeholder="Клиент этого не видит"
                defaultValue={order.adminNotes}
                className={inputClass}
              />
              <SubmitButton variant="outline">Сохранить заметку</SubmitButton>
            </ActionForm>
          </Card>
        </div>

        <div className="grid gap-5">
          <Card title="Клиент">
            <p className="font-bold break-words text-ink">{order.contactName}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {[
                { icon: Phone, href: `tel:${order.phone.replace(/[^+\d]/g, "")}`, text: order.phone },
                { icon: Mail, href: `mailto:${order.email}`, text: order.email },
                {
                  icon: MapPin,
                  href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map)}`,
                  text: order.address,
                },
              ].map(({ icon: Icon, href, text }) => (
                <li key={href}>
                  <a
                    href={href}
                    {...(href.startsWith("https") && { target: "_blank", rel: "noopener noreferrer" })}
                    className="flex min-h-11 items-center gap-3 rounded-lg text-ink underline-offset-4 hover:underline sm:min-h-9"
                  >
                    <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 break-words">{text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Инвойсы">
            {invoices.length > 0 && (
              <ul className="mb-4 space-y-3 text-sm">
                {invoices.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between gap-3">
                    <Link
                      href={`/admin/invoices/${inv.id}`}
                      className="font-semibold text-ink underline-offset-4 hover:underline"
                    >
                      {inv.number ?? "Черновик"} · {formatCents(inv.totalCents)}
                    </Link>
                    {inv.number && <InvoiceBadge status={inv.status} />}
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/admin/invoices/new?order=${id}`} className={`${buttonClass.outline} w-full`}>
              <FileText className="size-4" aria-hidden />
              Создать инвойс
            </Link>
          </Card>

          <Card title="История">
            <ol className="space-y-3 text-sm">
              {order.events.map((e) => (
                <li key={e.id}>
                  <span className="font-semibold text-ink">
                    {e.from ? ORDER_STATUS_LABEL[e.to] : "Заявка с сайта"}
                  </span>
                  <span className="block text-muted">
                    {formatDateTime(e.at)}
                    {e.admin && ` · ${e.admin}`}
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          {admin.role === "owner" && (
            <ConfirmButton
              action={removeOrder}
              variant="danger"
              label="Удалить данные заказа"
              title="Удалить заказ навсегда?"
              text="Удалятся контакты, фото и история. Инвойсы останутся. Нужно, если клиент попросил удалить его данные."
              confirmLabel="Удалить навсегда"
            >
              <input type="hidden" name="id" value={id} />
            </ConfirmButton>
          )}
        </div>
      </div>
    </>
  );
}
