import { Phone } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { faqs, business } from "@/lib/content";

export function Faq() {
  return (
    <section id="faq" className="bg-surface py-20 lg:py-28">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          {/* left — intro */}
          <div className="lg:pr-6">
            <Reveal delay={1}>
              <h2 className="text-[1.875rem] font-bold leading-[1.08] text-ink sm:text-4xl lg:text-[2.75rem]">
                Before you book
              </h2>
            </Reveal>
            <Reveal delay={2}>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
                The things homeowners ask us most. Still unsure about something? Call
                and ask, there&apos;s no obligation.
              </p>
            </Reveal>
            <Reveal delay={3}>
              <div className="mt-8">
                <Button href={business.phoneHref} variant="dark" size="lg">
                  <Phone className="h-4 w-4" />
                  {business.phoneDisplay}
                </Button>
              </div>
            </Reveal>
          </div>

          {/* right — accordion */}
          <Reveal delay={1}>
            <Accordion type="single" collapsible defaultValue="item-0" className="flex flex-col gap-3">
              {faqs.map((faq, i) => (
                <AccordionItem key={faq.q} value={`item-${i}`}>
                  <AccordionTrigger>{faq.q}</AccordionTrigger>
                  <AccordionContent>{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
