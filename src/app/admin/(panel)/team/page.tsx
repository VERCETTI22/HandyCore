import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/admin/form";
import { Card, Field, inputClass, PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { entryLink } from "@/lib/server/admin-door";
import { requireOwner } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { admins } from "@/lib/server/schema";
import { inviteAdmin, resendLink, setAdminDisabled } from "../../actions/owner";

export const metadata: Metadata = { title: "Команда" };

export default async function TeamPage() {
  await requireOwner();
  const people = await getDb()
    .select({
      id: admins.id,
      name: admins.name,
      email: admins.email,
      role: admins.role,
      disabledAt: admins.disabledAt,
      lastLoginAt: admins.lastLoginAt,
    })
    .from(admins)
    .orderBy(asc(admins.createdAt), asc(admins.email));

  return (
    <>
      <PageHeader title="Команда" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <ul className="-my-4 divide-y divide-line">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className={`font-bold ${p.disabledAt ? "text-muted line-through" : "text-ink"}`}>
                    {p.name}
                  </p>
                  <p className="text-sm break-all text-muted">{p.email}</p>
                  <p className="text-sm text-muted">
                    {p.role === "owner" ? "Владелец" : "Админ"} ·{" "}
                    {p.disabledAt
                      ? "доступ закрыт"
                      : p.lastLoginAt
                        ? `последний вход ${formatDateTime(p.lastLoginAt)}`
                        : "входа ещё не было"}
                  </p>
                </div>
                {p.role !== "owner" && (
                  <div className="flex flex-wrap gap-2">
                    {p.disabledAt ? (
                      <form action={setAdminDisabled}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="disabled" value="false" />
                        <SubmitButton variant="outline">Вернуть доступ</SubmitButton>
                      </form>
                    ) : (
                      <>
                        {!p.lastLoginAt && (
                          <form action={resendLink}>
                            <input type="hidden" name="id" value={p.id} />
                            <SubmitButton variant="outline">Отправить ссылку</SubmitButton>
                          </form>
                        )}
                        <ConfirmButton
                          action={setAdminDisabled}
                          variant="danger"
                          label="Закрыть доступ"
                          title={`Закрыть доступ: ${p.name}?`}
                          text="Человек сразу выйдет на всех устройствах. Доступ можно вернуть."
                          confirmLabel="Закрыть доступ"
                        >
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="disabled" value="true" />
                        </ConfirmButton>
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-5">
          <Card title="Добавить админа">
            <ActionForm action={inviteAdmin} className="space-y-4">
              <Field label="Имя">
                <input name="name" required maxLength={80} className={inputClass} />
              </Field>
              <Field label="Email">
                <input name="email" type="email" required maxLength={160} className={inputClass} />
              </Field>
              <SubmitButton className="w-full">Отправить приглашение</SubmitButton>
              <p className="text-xs text-muted">
                Админ видит заказы, инвойсы и аналитику. Реквизиты, команда и удаление заказов доступны
                только вам.
              </p>
            </ActionForm>
          </Card>
          <Card title="Ссылка для входа">
            <p className="rounded-xl bg-surface p-3 text-sm break-all text-ink select-all">
              {entryLink()}
            </p>
            <p className="mt-3 text-xs text-muted">
              На новом устройстве сначала откройте эту ссылку. Без неё админка выглядит как
              несуществующая страница. Сохраните ссылку в закладки и давайте её только админам.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
