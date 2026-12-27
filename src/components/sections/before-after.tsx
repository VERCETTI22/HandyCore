import Image from "next/image";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";

/** Real customer feedback, published with first name only and no location. */
type Review = {
  quote: string;
  name: string;
};

type Project = {
  title: string;
  before: string;
  after: string;
  /** optional — a card shows just the photos until a real review exists */
  review?: Review;
};

const projects: Project[] = [
  {
    title: '85" TV wall-mount & cable setup',
    before: "/projects/1-before.jpg",
    after: "/projects/1-after.jpg",
    review: { quote: "Great", name: "Neel" },
  },
  {
    title: "Exterior light fixture replaced",
    before: "/projects/2-before.jpg",
    after: "/projects/2-after.jpg",
    review: { quote: "Awesome 👍", name: "Sandra" },
  },
  {
    // no written feedback left for this job — photos speak for themselves
    title: "Floating shelves installed",
    before: "/projects/3-before.jpg",
    after: "/projects/3-after.jpg",
  },
  {
    title: "Hardwired smoke & CO alarm",
    before: "/projects/4-before.jpg",
    after: "/projects/4-after.jpg",
    review: {
      quote: "Conscientious, polite, communicative, adaptable.",
      name: "Danl",
    },
  },
];

export function BeforeAfter() {
  return (
    <section id="projects" className="bg-ink py-20 text-white lg:py-28">
      <Container>
        <SectionHeading
          title="Recent jobs around Ottawa"
          description="Before, after, and what the homeowner said."
          tone="dark"
        />

        <div className="mt-10 grid gap-x-8 gap-y-12 lg:mt-14 lg:grid-cols-2 lg:gap-y-16">
          {projects.map((project, i) => (
            <Reveal key={project.title} delay={i % 2}>
              <article>
                <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-2xl">
                  <ProjectImage
                    src={project.before}
                    alt={`${project.title}, before`}
                    label="Before"
                  />
                  <ProjectImage src={project.after} alt={`${project.title}, after`} label="After" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-white">{project.title}</h3>
                {project.review && (
                  <blockquote className="mt-2 leading-relaxed text-white/75">
                    “{project.review.quote}”{" "}
                    <cite className="font-semibold not-italic text-white">
                      {project.review.name}
                    </cite>
                  </blockquote>
                )}
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}

function ProjectImage({
  src,
  alt,
  label,
}: {
  src: string;
  alt: string;
  label: "Before" | "After";
}) {
  const isAfter = label === "After";
  return (
    <div className="relative aspect-square overflow-hidden">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 1024px) 290px, 46vw"
        className="object-cover"
      />
      <span
        className={cn(
          "absolute bottom-0 left-0 rounded-tr-xl px-3 py-1.5 text-sm font-bold",
          isAfter
            ? "bg-brand text-ink"
            : "bg-ink text-white",
        )}
      >
        {label}
      </span>
    </div>
  );
}
