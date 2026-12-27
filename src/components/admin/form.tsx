"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./ui";
import type { FormState } from "@/lib/admin/form-state";

export function SubmitButton({
  variant = "primary",
  className,
  children,
  ...props
}: { variant?: keyof typeof buttonClass } & React.ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${buttonClass[variant]} ${className ?? ""}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
        state.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800"
      }`}
    >
      {state.message}
    </p>
  );
}

/** A form that reports the result of its action next to the fields. */
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, run] = React.useActionState(action, null);
  // React clears a form after its action; keep what was typed if it failed.
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    React.startTransition(() => run(data));
  };
  return (
    <form action={run} onSubmit={onSubmit} className={className}>
      {children}
      <FormMessage state={state} />
    </form>
  );
}

/** Asks before running an action that is hard or impossible to undo. */
export function ConfirmButton({
  action,
  label,
  title,
  text,
  confirmLabel,
  variant = "outline",
  children,
}: {
  action: (data: FormData) => Promise<void>;
  label: React.ReactNode;
  title: string;
  text: string;
  confirmLabel: string;
  variant?: keyof typeof buttonClass;
  /** hidden or extra fields sent with the action */
  children?: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  return (
    <>
      <button type="button" className={buttonClass[variant]} onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-paper p-6 text-left shadow-[var(--shadow-lift)] backdrop:bg-ink/50"
      >
        <h2 id={titleId} className="text-lg font-bold text-ink">
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted">{text}</p>
        <form
          action={async (data) => {
            await action(data);
            ref.current?.close();
          }}
          className="mt-5 space-y-5"
        >
          {children}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={buttonClass.outline} onClick={() => ref.current?.close()}>
              Не сейчас
            </button>
            <SubmitButton variant={variant === "danger" ? "danger" : "dark"}>
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
