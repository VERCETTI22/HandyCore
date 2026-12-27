import * as React from "react";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-xl border bg-paper px-4 text-ink outline-none transition-colors placeholder:text-faint focus:border-ink focus:ring-1 focus:ring-ink";

/** Label, optional hint and error, wired to the control for screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  multiline = false,
  className,
  ...props
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  className?: string;
} & Omit<React.ComponentProps<"input">, "onChange"> & {
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  }) {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const shared = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };
  const border = error ? "border-red-600" : "border-line-strong";

  return (
    <div className={className}>
      <label htmlFor={id} className="block font-bold text-ink">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea
          {...(props as React.ComponentProps<"textarea">)}
          {...shared}
          rows={4}
          className={cn(control, border, "mt-2 block resize-y py-3")}
        />
      ) : (
        <input {...props} {...shared} className={cn(control, border, "mt-2 h-13")} />
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Same type treatment as a Field label, for groups that aren't one input. */
export function GroupLabel({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-3">
      <h3 className="font-bold tracking-normal text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
