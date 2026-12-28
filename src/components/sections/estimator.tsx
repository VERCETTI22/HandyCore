"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Loader2, Phone, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { useOrder } from "@/components/order/order-context";
import { PhotoUploader } from "@/components/order/photo-uploader";
import { blobToDataUrl, shrinkForEstimate } from "@/lib/compress-image";
import { business } from "@/lib/content";
import { MAX_ESTIMATE_TEXT, missingDetails, outsideWork, type Estimate } from "@/lib/estimate";
import {
  estimateFor,
  estimateForLines,
  findTask,
  formatCad,
  quantityLabel,
} from "@/lib/order-catalog";

const EXAMPLE = "Mount a 65 inch TV on drywall and hang 3 shelves next to it.";
const FAILED = "We couldn't work this one out. Send us the job and we'll price it by hand.";
/** Slightly longer than the server allows itself. */
const TIMEOUT_MS = 65_000;

/**
 * Describe a job, see its price from our own price list. The text and photos
 * are the order form's own, so they are already there when the visitor books.
 */
export function Estimator() {
  const { description, setDescription, photos, estimate, setEstimate } = useOrder();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const honeypotRef = React.useRef<HTMLInputElement>(null);

  const text = description.trim();
  const ready = text.length >= 5 || photos.length > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    setEstimate(null);
    // on a phone the sheet sits below the form, out of sight
    if (window.matchMedia("(max-width: 1023px)").matches) {
      sheetRef.current?.scrollIntoView({ block: "start" });
    }
    try {
      const small: string[] = [];
      // one at a time, for the sake of a phone's memory
      for (const photo of photos) {
        const url = await blobToDataUrl(await shrinkForEstimate(photo.blob));
        small.push(url.slice(url.indexOf(",") + 1));
      }
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, MAX_ESTIMATE_TEXT),
          photos: small,
          hp: honeypotRef.current?.value ?? "",
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) setEstimate(data as Estimate);
      else setError(typeof data?.error === "string" ? data.error : FAILED);
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="estimate" className="bg-surface py-24 md:py-32">
      <Container>
        <SectionHeading
          eyebrow="Instant estimate"
          title="See a price before you call"
          description="Tell us what's broken, loose or still in the box. Our AI matches it to our price list and writes up a starting price."
        />

        <Reveal className="mt-14">
          <div className="grid overflow-hidden rounded-3xl border border-line bg-paper shadow-soft lg:grid-cols-[1.05fr_1fr]">
            <form onSubmit={submit} className="flex min-w-0 flex-col p-6 sm:p-8">
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor="estimate-text" className="font-bold text-ink">
                  What needs doing?
                </label>
                {!text && (
                  <button
                    type="button"
                    onClick={() => setDescription(EXAMPLE)}
                    className="shrink-0 text-sm font-semibold text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                  >
                    Use an example
                  </button>
                )}
              </div>
              <textarea
                id="estimate-text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={MAX_ESTIMATE_TEXT}
                rows={5}
                placeholder="The bedroom door sticks, and there's a fist-sized hole in the hallway drywall."
                className="mt-3 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:bg-paper"
              />

              <span className="mt-6 font-bold text-ink">Photos, if you have them</span>
              <div className="mt-3">
                <PhotoUploader />
              </div>

              <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <input ref={honeypotRef} type="text" name="company" tabIndex={-1} autoComplete="off" />
              </div>

              <div className="mt-auto pt-7">
                <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Working it out…
                    </>
                  ) : (
                    <>{estimate ? "Estimate again" : "Estimate my job"}</>
                  )}
                </Button>
                <p className="mt-4 text-[13px] leading-relaxed text-muted">
                  Your text and photos are sent to an AI service, Anthropic, which may
                  process them outside Canada. Please leave out names, addresses and
                  people.{" "}
                  <Link
                    href="/privacy"
                    className="font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                  >
                    Privacy Policy
                  </Link>
                </p>
              </div>
            </form>

            <div
              ref={sheetRef}
              aria-live="polite"
              aria-busy={busy}
              className="relative flex min-h-[420px] min-w-0 flex-col bg-ink p-6 text-white sm:p-8"
            >
              <div aria-hidden className="bg-grid-dark absolute inset-0" />
              <div className="relative flex flex-1 flex-col">
                {busy ? (
                  <Working />
                ) : error ? (
                  <Fallback message={error} />
                ) : estimate ? (
                  <Sheet estimate={estimate} />
                ) : (
                  <Waiting />
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

function Waiting() {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-ink">
        <Ruler className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <p className="mt-6 text-2xl font-extrabold tracking-[-0.03em]">Your price sheet</p>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-white/60">
        Every job on its own line, with the starting price for each. Change it, then book it
        without typing anything twice.
      </p>
    </div>
  );
}

function Working() {
  return (
    <div className="flex flex-1 flex-col">
      <p className="font-bold">Matching your job to our price list</p>
      <div aria-hidden className="mt-7 flex flex-col gap-6">
        {["w-3/5", "w-4/5", "w-2/5"].map((width, i) => (
          <div key={width} className="flex items-center justify-between gap-6">
            <motion.span
              className={`h-3 rounded-full bg-white/20 ${width}`}
              animate={{ opacity: [0.35, 1, 0.35] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.25 }}
            />
            <span className="h-3 w-12 shrink-0 rounded-full bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Sheet({ estimate }: { estimate: Estimate }) {
  const { openEstimate, openCustom } = useOrder();
  const lines = estimate.lines.flatMap((l) => {
    const found = findTask(l.categorySlug, l.taskTitle);
    return found ? [{ ...found, quantity: l.quantity, unsure: l.unsure }] : [];
  });
  const priced = lines.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-1 flex-col"
    >
      {estimate.sample && (
        <p className="mb-5 rounded-xl bg-white/10 px-3.5 py-2.5 text-[13px] text-white/75">
          Sample answer for this preview. The AI is not connected yet.
        </p>
      )}

      <p className="font-bold">{priced ? "Your price sheet" : "We can't price this one here"}</p>

      {priced && (
        <>
          <ul className="mt-5 flex flex-col divide-y divide-white/10 border-y border-white/10">
            {lines.map((l) => (
              <li key={l.task.title} className="flex items-start justify-between gap-5 py-4">
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{l.task.title}</span>
                  <span className="mt-1 block text-[13px] text-white/60">
                    {l.task.unit === "hour"
                      ? "Per hour. We'll agree on the hours with you."
                      : quantityLabel(l.task, l.quantity)}
                    {l.unsure && l.task.unit !== "hour" && " · our best guess, please check"}
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">
                  <span className="text-[13px] font-medium text-white/60">from </span>
                  {formatCad(estimateFor(l.task, l.quantity, "basic"))}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-end justify-between gap-4">
            <span className="text-sm leading-snug text-white/60">
              Starting price.
              <br />
              We confirm the final one with you.
            </span>
            <span className="shrink-0 text-3xl font-extrabold tracking-[-0.03em] tabular-nums text-brand">
              <span className="text-base font-semibold">from </span>
              {formatCad(estimateForLines(lines, "basic"))}
            </span>
          </div>
        </>
      )}

      {estimate.outside.length > 0 && (
        <ul className="mt-6 flex flex-col gap-3">
          {estimate.outside.map((key) => (
            <li key={key} className="rounded-2xl border border-white/15 p-4 text-sm">
              <span className="block font-bold">
                {outsideWork[key].title}
                {priced && <span className="font-medium text-white/60"> · not in this price</span>}
              </span>
              <span className="mt-1 block leading-relaxed text-white/65">
                {outsideWork[key].note}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!priced && estimate.outside.length === 0 && (
        <p className="mt-3 text-[15px] leading-relaxed text-white/65">
          We couldn&apos;t find a home repair job in there. Add a few more words, or contact us.
        </p>
      )}

      {estimate.missing.length > 0 && (
        <p className="mt-5 text-sm leading-relaxed text-white/65">
          <span className="font-semibold text-white">For a firmer price, add: </span>
          {estimate.missing.map((key) => missingDetails[key].toLowerCase().replace("tv", "TV")).join(", ")}.
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-4 pt-8">
        {priced ? (
          <Button size="lg" onClick={openEstimate}>
            Book this job <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="lg" onClick={openCustom}>
            Send it to us <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        <CallLink />
      </div>
    </motion.div>
  );
}

function Fallback({ message }: { message: string }) {
  const { openCustom } = useOrder();
  return (
    <div className="flex flex-1 flex-col justify-center">
      <p className="text-xl font-extrabold leading-snug tracking-[-0.02em]">{message}</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Button size="lg" onClick={openCustom}>
          Send it to us <ArrowRight className="h-4 w-4" />
        </Button>
        <CallLink />
      </div>
    </div>
  );
}

function CallLink() {
  return (
    <a
      href={business.phoneHref}
      className="inline-flex items-center gap-2 py-2 text-sm font-semibold text-white/80 transition-colors hover:text-white"
    >
      <Phone className="h-4 w-4" />
      {business.phoneDisplay}
    </a>
  );
}
