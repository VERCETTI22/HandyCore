"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";

/**
 * One horizontal row of equal cards. It starts on the page's content edge and
 * runs off the right side of the screen. Swipe, trackpad, arrow keys and the
 * two buttons all move it.
 */
export function ProjectRow({
  heading,
  children,
}: {
  heading: React.ReactNode;
  children: React.ReactNode;
}) {
  const rowRef = React.useRef<HTMLUListElement>(null);
  const [edges, setEdges] = React.useState({ start: true, end: false });

  React.useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () => {
      const start = row.scrollLeft <= 4;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
      setEdges((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  function move(direction: 1 | -1) {
    const row = rowRef.current;
    const card = row?.firstElementChild;
    if (!row || !card) return;
    const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * step, behavior: reduced ? "auto" : "smooth" });
  }

  const fits = edges.start && edges.end;

  return (
    <div className="relative">
      <Container className="flex items-end justify-between gap-6">
        {heading}
        {!fits && (
          <div className="hidden shrink-0 gap-3 sm:flex">
            <ArrowButton label="Previous projects" disabled={edges.start} onClick={() => move(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </ArrowButton>
            <ArrowButton label="More projects" disabled={edges.end} onClick={() => move(1)}>
              <ArrowRight className="h-5 w-5" />
            </ArrowButton>
          </div>
        )}
      </Container>

      <Reveal className="mt-12 md:mt-14">
        {/* the side padding mirrors Container, so the first card lines up with the heading */}
        <ul
          ref={rowRef}
          tabIndex={0}
          aria-label="Recent projects"
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-(--edge) py-1 [--edge:1.5rem] scroll-px-(--edge) focus-visible:outline-brand focus-visible:-outline-offset-2 sm:gap-5 md:[--edge:max(2rem,calc((100%-1200px)/2+2rem))]"
        >
          {React.Children.map(children, (child) => (
            <li className="w-[80%] max-w-[340px] shrink-0 snap-start sm:w-[340px]">{child}</li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}

function ArrowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-12 w-12 items-center justify-center rounded-full text-white ring-1 ring-inset ring-white/20 transition-colors hover:bg-brand hover:text-ink hover:ring-brand focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}
