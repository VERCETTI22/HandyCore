"use client";

import { motion } from "framer-motion";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { steps } from "@/lib/content";

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-surface py-20 lg:py-28">
      <Container>
        <SectionHeading title="From request to done" />

        {/* a tape measure pulled across the three steps */}
        <motion.div
          aria-hidden
          className="mt-10 h-7 overflow-hidden rounded-[4px] bg-surface-200 lg:mt-14"
          initial="closed"
          whileInView="pulled"
          viewport={{ once: true }}
        >
          <motion.div
            className="tape h-full border-r-[6px] border-ink"
            variants={{ closed: { width: "6%" }, pulled: { width: "100%" } }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          />
        </motion.div>

        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4 md:block">
              <span className="w-8 shrink-0 font-display text-4xl font-bold leading-none text-ink">
                {i + 1}
              </span>
              <div className="md:mt-5">
                <h3 className="text-xl font-bold text-ink">{step.title}</h3>
                <p className="mt-2 max-w-sm leading-relaxed text-muted">{step.blurb}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
