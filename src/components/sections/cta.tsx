import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { OrderButton } from "@/components/order/order-button";
import { business } from "@/lib/content";

export function Cta() {
  return (
    <section id="contact" className="bg-brand py-20 text-ink lg:py-24">
      <Container className="grid items-end gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
        <div>
          <h2 className="text-4xl font-extrabold leading-[1.04] text-ink sm:text-5xl lg:text-6xl">
            Get it off your list this week.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink/80">
            Tell us what needs doing and we&apos;ll send an honest, no-obligation quote the same
            day.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <OrderButton variant="dark" size="lg" />
            <Button href={business.phoneHref} variant="light" size="lg">
              <Phone className="h-4 w-4" />
              Call {business.phoneDisplay}
            </Button>
          </div>
        </div>

        <ul className="divide-y divide-ink/15 border-y border-ink/15 font-semibold">
          <li>
            <a
              href={`mailto:${business.email}`}
              className="flex min-h-14 items-center gap-3 underline-offset-4 hover:underline"
            >
              <Mail className="h-5 w-5 shrink-0" strokeWidth={1.8} />
              {business.email}
            </a>
          </li>
          <li className="flex min-h-14 items-center gap-3">
            <Clock className="h-5 w-5 shrink-0" strokeWidth={1.8} />
            {business.hours}
          </li>
          <li className="flex min-h-14 items-center gap-3">
            <MapPin className="h-5 w-5 shrink-0" strokeWidth={1.8} />
            {business.area}
          </li>
        </ul>
      </Container>
    </section>
  );
}
