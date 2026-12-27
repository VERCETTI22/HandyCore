"use client";

import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { useOrderActions } from "@/components/order/order-context";
import { services } from "@/lib/content";
import { formatCad, getCategory } from "@/lib/order-catalog";
import { cn } from "@/lib/utils";

/** The full price list. Every row opens the booking form with that job filled in. */
export function Services() {
  const { openOrder } = useOrderActions();
  const [active, setActive] = React.useState(0);
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent) {
    const last = services.length - 1;
    const next = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowDown: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      ArrowUp: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <section id="services" className="py-20 lg:py-28">
      <Container>
        <SectionHeading
          title="Prices before you book"
          description="These are starting prices. We confirm the final one after seeing your request, and you approve it before any work begins."
        />

        <div className="mt-10 grid items-start gap-6 lg:mt-14 lg:grid-cols-[280px_1fr] lg:gap-12">
          <div
            role="tablist"
            aria-label="Services"
            onKeyDown={onKeyDown}
            className="flex flex-wrap gap-2 lg:sticky lg:top-28 lg:flex-col lg:gap-1"
          >
            {services.map((service, i) => {
              const Icon = service.icon;
              const selected = i === active;
              return (
                <button
                  key={service.slug}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${service.slug}`}
                  aria-selected={selected}
                  aria-controls={`prices-${service.slug}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    "flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-[15px] font-bold transition-colors lg:h-14 lg:px-4 lg:text-lg",
                    selected
                      ? "bg-ink text-white"
                      : "bg-surface text-ink hover:bg-surface-200 lg:bg-transparent",
                  )}
                >
                  <Icon
                    className={cn("h-5 w-5 shrink-0", selected && "text-brand")}
                    strokeWidth={1.8}
                  />
                  {service.title}
                </button>
              );
            })}
          </div>

          <div>
            {/* every panel stays in the HTML so search engines see all prices */}
            {services.map((service, i) => (
              <div
                key={service.slug}
                role="tabpanel"
                id={`prices-${service.slug}`}
                aria-labelledby={`tab-${service.slug}`}
                hidden={i !== active}
              >
                <p className="pb-5 text-lg text-muted">{service.blurb}</p>
                <ul className="divide-y divide-line border-y border-line">
                  {getCategory(service.slug)?.tasks.map((task, taskIndex) => (
                    <li key={task.title}>
                      <button
                        type="button"
                        onClick={() => openOrder({ categorySlug: service.slug, taskIndex })}
                        className="group flex w-full items-center gap-4 py-4 text-left sm:gap-8 sm:py-5"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-snug text-ink sm:text-lg">
                            {task.title}
                          </span>
                          <span className="mt-1 block text-sm leading-snug text-muted">
                            {task.includes.join(", ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm text-muted">from</span>
                          <span className="block font-display text-2xl font-bold tabular-nums leading-tight text-ink">
                            {formatCad(task.estimateFrom)}
                          </span>
                        </span>
                        <span className="hidden h-11 shrink-0 items-center gap-2 rounded-xl bg-surface px-4 text-sm font-bold text-ink transition-colors group-hover:bg-brand sm:inline-flex">
                          Book <ArrowRight className="h-4 w-4" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <button
              type="button"
              onClick={() => openOrder({ custom: true })}
              className="group mt-6 flex w-full flex-col items-start justify-between gap-4 rounded-2xl bg-surface p-5 text-left transition-colors hover:bg-surface-200 sm:flex-row sm:items-center sm:p-6"
            >
              <span>
                <span className="block text-lg font-bold text-ink">Not on the list?</span>
                <span className="mt-1 block text-muted">
                  Describe the job, or a whole afternoon of them, and we&apos;ll send you a quote.
                </span>
              </span>
              <span className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-white">
                Describe a job <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
      </Container>
    </section>
  );
}
