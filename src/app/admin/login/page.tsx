import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/admin/auth-card";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { Field, inputClass } from "@/components/admin/ui";
import { requireDoor } from "@/lib/server/admin-door";
import { getCurrentAdmin } from "@/lib/server/auth";
import { login } from "../actions/auth";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage() {
  await requireDoor();
  if (await getCurrentAdmin()) redirect("/admin");
  return (
    <AuthCard title="Вход в админку">
      <ActionForm action={login} className="space-y-4">
        <Field label="Email">
          <input name="email" type="email" autoComplete="username" required className={inputClass} />
        </Field>
        <Field label="Пароль">
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </Field>
        <SubmitButton className="w-full">Войти</SubmitButton>
      </ActionForm>
      <Link
        href="/admin/access"
        className="mt-5 block text-center text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Первый вход или забыли пароль?
      </Link>
    </AuthCard>
  );
}
