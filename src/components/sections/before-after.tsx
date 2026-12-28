import { ArrowRight } from "lucide-react";
import { ContactModalButton } from "@/components/ui/contact-modal";
import { SectionHeading } from "@/components/ui/section-heading";
import { ProjectCard } from "@/components/sections/project-card";
import { ProjectRow } from "@/components/sections/project-row";
import { projects } from "@/lib/content";

export function BeforeAfter() {
  return (
    <section
      id="projects"
      className="relative overflow-hidden bg-ink py-24 text-white md:py-32"
    >
      <div aria-hidden className="absolute inset-0 bg-grid-dark opacity-60" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-64 w-[32rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl"
      />
      <ProjectRow
        heading={
          <SectionHeading
            eyebrow="Projects & Reviews"
            title="Real work, real homes"
            description="Recent jobs around Ottawa. Tap Before to see where each one started."
            tone="dark"
          />
        }
      >
        {projects.map((project) => (
          <ProjectCard key={project.title} project={project} />
        ))}
        <NextProjectCard />
      </ProjectRow>
    </section>
  );
}

/** Closes the row with a way to book, so it never ends on empty space. */
function NextProjectCard() {
  return (
    <div className="flex h-full flex-col justify-between rounded-3xl bg-ink-800 p-7 ring-1 ring-inset ring-brand/40">
      <span className="spec-label text-brand">Your home</span>
      <div>
        <h3 className="text-[1.75rem] font-extrabold leading-[1.1] text-white">
          Your project could be next
        </h3>
        <p className="mt-4 text-[15px] leading-relaxed text-white/60">
          Tell us what needs doing and get a clear price before any work begins.
        </p>
        <ContactModalButton size="md" className="mt-7">
          Get Free Quote
          <ArrowRight className="h-4 w-4" />
        </ContactModalButton>
      </div>
    </div>
  );
}
