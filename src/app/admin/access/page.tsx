import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AuthCard } from "@/components/admin/auth-card";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { Field, inputClass } from "@/components/admin/ui";
import { setupCodeEnabled } from "@/lib/server/auth";
import { enterSetupCode, requestAccessLink } from "../actions/auth";

export const metadata: Metadata = { title: "Ссылка для входа" };

export default async function AccessPage() {
  await connection(); // the setup code is read when asked, not at build time
  return (
    <AuthCard title="Задать пароль" text="Пришлём на почту ссылку, по которой можно задать новый пароль.">
      <ActionForm action={requestAccessLink} className="space-y-4">
        <Field label="Email">
          <input name="email" type="email" autoComplete="username" required className={inputClass} />
        </Field>
        <SubmitButton className="w-full">Прислать ссылку</SubmitButton>
      </ActionForm>
      {setupCodeEnabled() && (
        <details className="mt-5 border-t border-line pt-5 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">
            Первый вход без письма
          </summary>
          <p className="mt-2 mb-4 text-muted">
            Введите email владельца и код из переменной ADMIN_SETUP_CODE.
          </p>
          <ActionForm action={enterSetupCode} className="space-y-4">
            <Field label="Email">
              <input name="email" type="email" autoComplete="username" required className={inputClass} />
            </Field>
            <Field label="Код">
              <input name="code" type="password" autoComplete="off" maxLength={200} required className={inputClass} />
            </Field>
            <SubmitButton variant="outline" className="w-full">
              Продолжить
            </SubmitButton>
          </ActionForm>
        </details>
      )}
      <Link
        href="/admin/login"
        className="mt-5 block text-center text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Вернуться ко входу
      </Link>
    </AuthCard>
  );
}
