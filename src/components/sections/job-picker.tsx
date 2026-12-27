"use client";

import { PenLine } from "lucide-react";
import { useOrderActions } from "@/components/order/order-context";
import { services } from "@/lib/content";

/** The first question of the booking form, answered straight from the hero. */
export function JobPicker() {
  const { openOrder } = useOrderActions();
  const jobs = [
    ...services.map((s) => ({
      label: s.title,
      icon: s.icon,
      open: () => openOrder({ categorySlug: s.slug }),
    })),
    { label: "Something else", icon: PenLine, open: () => openOrder({ custom: true }) },
  ];

  return (
    <div className="mt-8">
      <h2 className="font-sans text-base font-bold tracking-normal text-ink [font-stretch:100%]">
        What needs doing?
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2.5">
        {jobs.map(({ label, icon: Icon, open }) => (
          <li key={label}>
            <button
              type="button"
              onClick={open}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line-strong bg-paper px-3.5 py-2 text-left text-[15px] font-bold leading-tight text-ink transition-colors hover:border-ink hover:bg-brand sm:px-4 sm:text-base"
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
