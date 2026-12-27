import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { Card, Field, inputClass, PageHeader } from "@/components/admin/ui";
import { formatHundredths } from "@/lib/admin/invoice-math";
import { requireOwner } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { updateSettings } from "../../actions/owner";

export const metadata: Metadata = { title: "Реквизиты" };

export default async function SettingsPage() {
  await requireOwner();
  const s = await getSettings();
  return (
    <>
      <PageHeader
        title="Реквизиты"
        description="Подставляются в новые инвойсы. Уже выставленные не меняются."
      />
      <ActionForm action={updateSettings} className="max-w-3xl space-y-5">
        <Card title="Бизнес">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Название" className="sm:col-span-2">
              <input name="name" required maxLength={160} defaultValue={s.business.name} className={inputClass} />
            </Field>
            <Field label="Адрес" className="sm:col-span-2">
              <textarea name="address" rows={2} maxLength={400} defaultValue={s.business.address} className={inputClass} />
            </Field>
            <Field label="Телефон">
              <input name="phone" type="tel" maxLength={40} defaultValue={s.business.phone} className={inputClass} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required maxLength={160} defaultValue={s.business.email} className={inputClass} />
            </Field>
            <Field
              label="Как оплатить"
              hint="Например, адрес для e-transfer. Клиент увидит это внизу инвойса."
              className="sm:col-span-2"
            >
              <textarea name="paymentInstructions" rows={3} maxLength={1000} defaultValue={s.business.paymentInstructions} className={inputClass} />
            </Field>
          </div>
        </Card>
        <Card title="Налог">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Номер GST/HST"
              hint="Пока поле пустое, налог в инвойсы не добавляется: без регистрации его не начисляют."
            >
              <input name="hstNumber" maxLength={20} placeholder="9 цифр, RT и 4 цифры" defaultValue={s.business.hstNumber} className={inputClass} />
            </Field>
            <Field label="Ставка HST, %" hint="В Онтарио 13%.">
              <input name="taxRate" inputMode="decimal" required defaultValue={formatHundredths(s.taxRateBp)} className={inputClass} />
            </Field>
          </div>
        </Card>
        <Card title="Инвойсы">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Начало номера">
              <input name="invoicePrefix" maxLength={12} defaultValue={s.invoicePrefix} className={inputClass} />
            </Field>
            <Field label="Следующий номер">
              <input name="nextInvoiceNumber" type="number" min={1} max={9999999} required defaultValue={s.nextInvoiceNumber} className={inputClass} />
            </Field>
            <Field label="Дней на оплату">
              <input name="dueDays" type="number" min={0} max={180} required defaultValue={s.dueDays} className={inputClass} />
            </Field>
            <Field label="Примечание по умолчанию" className="sm:col-span-3">
              <textarea name="defaultNote" rows={2} maxLength={1000} defaultValue={s.defaultNote} className={inputClass} />
            </Field>
          </div>
        </Card>
        <SubmitButton>Сохранить</SubmitButton>
      </ActionForm>
    </>
  );
}
