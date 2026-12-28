"use client";

import * as React from "react";
import Image from "next/image";
import type { Project } from "@/lib/content";
import { cn } from "@/lib/utils";

type Side = "before" | "after";

/** One finished job. The photo switches between before and after in place. */
export function ProjectCard({ project }: { project: Project }) {
  const [side, setSide] = React.useState<Side>("after");
  const { title, tag, before, after, review } = project;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-ink-800 ring-1 ring-inset ring-white/10">
      <div className="relative aspect-[4/5] overflow-hidden">
        {(["before", "after"] as const).map((key) => {
          const photo = key === "before" ? before : after;
          if (!photo) return null;
          return (
            <Image
              key={key}
              src={photo.src}
              alt={before ? `${title} — ${key}` : title}
              aria-hidden={side !== key}
              fill
              sizes="(min-width: 640px) 340px, 80vw"
              style={{ objectPosition: photo.position }}
              className={cn(
                "object-cover transition-opacity duration-500",
                side === key ? "opacity-100" : "opacity-0",
              )}
            />
          );
        })}

        {before && (
          <div
            role="group"
            aria-label={`${title}: photo`}
            className="absolute left-3 top-3 flex rounded-full bg-ink/75 p-1 backdrop-blur-sm"
          >
            {(["before", "after"] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={side === key}
                onClick={() => setSide(key)}
                className={cn(
                  "h-9 rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-wider transition-colors focus-visible:outline-brand",
                  side === key ? "bg-brand text-ink" : "text-white/85 hover:text-white",
                )}
              >
                {key}
              </button>
            ))}
          </div>
        )}

        {review && (
          <p className="absolute bottom-3 left-3 right-3 w-fit max-w-[calc(100%-1.5rem)] rounded-2xl bg-ink/75 px-4 py-2.5 text-sm leading-snug text-white backdrop-blur-sm">
            “{review.quote}”
            <span className="ml-2 text-xs font-semibold text-white/60">{review.name}</span>
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 px-5 py-5">
        <span className="spec-label text-white/50">{tag}</span>
        <h3 className="text-[17px] font-bold leading-snug text-white">{title}</h3>
      </div>
    </article>
  );
}
