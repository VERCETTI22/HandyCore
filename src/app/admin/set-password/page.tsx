import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/admin/auth-card";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { buttonClass, Field, inputClass } from "@/components/admin/ui";
import { findAccessToken, MIN_PASSWORD_LENGTH } from "@/lib/server/auth";
import { hasDatabase } from "@/lib/server/db";
import { setPassword } from "../actions/auth";

export const metadata: Metadata = { title: "Новый пароль" };

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const found = typeof token === "string" && hasDatabase() ? await findAccessToken(token) : null;

  if (!found) {
    return (
      <AuthCard title="Ссылка не работает" text="Она уже использована или прошло больше 24 часов.">
        <Link href="/admin/access" className={`${buttonClass.primary} w-full`}>
          Запросить новую
        </Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Придумайте пароль" text={found.email}>
      <ActionForm action={setPassword} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="username" autoComplete="username" value={found.email} />
        <Field label="Новый пароль" hint={`Не короче ${MIN_PASSWORD_LENGTH} символов`}>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={200}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Повторите пароль">
          <input
            name="repeat"
            type="password"
            autoComplete="new-password"
            required
            className={inputClass}
          />
        </Field>
        <SubmitButton className="w-full">Сохранить и войти</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
