import * as React from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

type Tone = "light" | "dark";

/** Section title with an optional lead paragraph. */
export function SectionHeading({
  title,
  description,
  align = "left",
  tone = "light",
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  tone?: Tone;
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div
      className={cn(
        "flex flex-col",
        centered ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      <Reveal>
        <h2
          className={cn(
            "text-[1.875rem] leading-[1.08] font-bold sm:text-4xl lg:text-[2.75rem]",
            tone === "dark" ? "text-white" : "text-ink",
            centered && "max-w-3xl",
          )}
        >
          {title}
        </h2>
      </Reveal>
      {description && (
        <Reveal delay={1}>
          <p
            className={cn(
              "mt-4 max-w-xl text-base leading-relaxed md:text-lg",
              centered && "mx-auto",
              tone === "dark" ? "text-white/60" : "text-muted",
            )}
          >
            {description}
          </p>
        </Reveal>
      )}
    </div>
  );
}
