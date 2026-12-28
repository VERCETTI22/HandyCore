import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/admin/auth-card";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { Field, inputClass } from "@/components/admin/ui";
import { requireDoor } from "@/lib/server/admin-door";
import { requestAccessLink } from "../actions/auth";

export const metadata: Metadata = { title: "Ссылка для входа" };

export default async function AccessPage() {
  await requireDoor();
  return (
    <AuthCard title="Задать пароль" text="Пришлём на почту ссылку, по которой можно задать новый пароль.">
      <ActionForm action={requestAccessLink} className="space-y-4">
        <Field label="Email">
          <input name="email" type="email" autoComplete="username" required className={inputClass} />
        </Field>
        <SubmitButton className="w-full">Прислать ссылку</SubmitButton>
      </ActionForm>
      <Link
        href="/admin/login"
        className="mt-5 block text-center text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Вернуться ко входу
      </Link>
    </AuthCard>
  );
}
