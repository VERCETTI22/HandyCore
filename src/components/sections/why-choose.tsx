import { Check } from "lucide-react";
import { Container } from "@/components/ui/container";
import { OrderButton } from "@/components/order/order-button";
import { reasons } from "@/lib/content";

const badges = ["Fully insured", "Police-checked", "Satisfaction guaranteed"];

export function WhyChoose() {
  return (
    <section className="py-20 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="text-[1.875rem] font-bold leading-[1.08] text-ink sm:text-4xl lg:text-[2.75rem]">
            The person who answers is the person who fixes it
          </h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            You&apos;re not calling a call centre. You get experienced local handymen who answer the
            phone, quote the job, and do the work themselves.
          </p>
          <ul className="mt-7 flex flex-col gap-3">
            {badges.map((badge) => (
              <li key={badge} className="flex items-center gap-3 text-lg font-bold text-ink">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
                {badge}
              </li>
            ))}
          </ul>
          <OrderButton size="lg" className="mt-9" />
        </div>

        <dl className="divide-y divide-line self-start border-y border-line">
          {reasons.map(({ icon: Icon, title, blurb }) => (
            <div key={title} className="flex gap-5 py-6">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-ink" strokeWidth={1.8} />
              <div>
                <dt className="text-lg font-bold text-ink">{title}</dt>
                <dd className="mt-1 leading-relaxed text-muted">{blurb}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
