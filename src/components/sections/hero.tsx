import Image from "next/image";
import { Container } from "@/components/ui/container";
import { heroStats } from "@/lib/content";
import { JobPicker } from "./job-picker";

export function Hero() {
  return (
    <section id="home">
      <div className="relative flex flex-col lg:min-h-[min(780px,100svh)] lg:justify-center">
        {/* One image element for every breakpoint, so the shot downloads once.
            From lg up it fills the hero: the toolbox sits on the right and the
            copy goes over the empty wall. Below that it follows the copy. */}
        <div className="relative order-2 mt-10 aspect-[3/2] w-full sm:aspect-[2/1] lg:absolute lg:inset-0 lg:mt-0 lg:aspect-auto">
          <Image
            src="/hero.jpg"
            alt="HandyCore toolbox with a drill, level, tape measure and hammer in a bright room"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[100%_70%]"
          />
          <div
            aria-hidden
            className="absolute inset-0 hidden bg-gradient-to-r from-white/85 via-white/55 via-30% to-transparent to-52% lg:block"
          />
        </div>

        <Container className="relative pt-24 lg:pb-16 lg:pt-28">
          <div className="max-w-xl lg:max-w-[33rem]">
            <h1 className="text-[clamp(2.125rem,10.7vw,2.625rem)] font-extrabold leading-[1.02] text-ink sm:text-6xl lg:text-[4rem]">
              Hand over your <span className="whitespace-nowrap">to-do list.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-text">
              A local handyman for Ottawa homes. Pick a job, see the starting price and choose a
              time that suits you.
            </p>
            <JobPicker />
          </div>
        </Container>
      </div>

      <div className="bg-ink text-white">
        <Container>
          <ul className="grid grid-cols-3 divide-x divide-white/15 py-5 sm:py-6">
            {heroStats.map(({ icon: Icon, value, label }) => (
              <li
                key={label}
                className="flex flex-col gap-1.5 px-3 first:pl-0 last:pr-0 sm:flex-row sm:items-center sm:gap-3 sm:px-6"
              >
                <Icon className="h-5 w-5 shrink-0 text-brand sm:h-6 sm:w-6" strokeWidth={1.8} />
                <p className="text-[13px] leading-snug text-white/75 sm:text-base">
                  <strong className="block font-bold text-white sm:inline">{value}</strong> {label}
                </p>
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </section>
  );
}
