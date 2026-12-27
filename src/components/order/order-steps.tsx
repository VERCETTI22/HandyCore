"use client";

import * as React from "react";
import { Check, Map as MapIcon, MapPin, Minus, PenLine, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { estimateFor, formatCad, orderCategories, packages } from "@/lib/order-catalog";
import { DateTimePicker, formatTime } from "./date-time-picker";
import { Field, GroupLabel } from "./fields";
import { MapPicker } from "./map-picker";
import { useOrder, type OrderStep } from "./order-context";
import { PhotoUploader } from "./photo-uploader";
import type { FieldErrors } from "./validation";

/* ---- 1. Job -------------------------------------------------------- */
export function JobStep() {
  const { category, taskIndex, isCustom, selectCategory, selectTask, selectCustom } = useOrder();
  const tasksRef = React.useRef<HTMLDivElement>(null);

  function pick(slug: string) {
    selectCategory(slug);
    // on a phone the task list opens below the fold
    requestAnimationFrame(() =>
      tasksRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {orderCategories.map((c) => (
          <ServiceTile
            key={c.slug}
            icon={c.icon}
            label={c.title}
            selected={category?.slug === c.slug}
            onClick={() => pick(c.slug)}
          />
        ))}
        <ServiceTile
          icon={PenLine}
          label="Something else"
          selected={isCustom}
          onClick={selectCustom}
        />
      </div>

      <div ref={tasksRef} className="scroll-mb-4">
        {category && (
          <div className="pt-7">
            <GroupLabel title={category.title} hint="Starting prices. Pick the closest match." />
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {category.tasks.map((task, i) => (
                <li key={task.title}>
                  <button
                    type="button"
                    onClick={() => selectTask(i)}
                    aria-pressed={taskIndex === i}
                    className={cn(
                      "flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors",
                      taskIndex === i ? "bg-brand-tint" : "bg-paper hover:bg-surface",
                    )}
                  >
                    <span className="font-semibold text-ink">{task.title}</span>
                    <span className="shrink-0 text-sm text-muted">
                      from{" "}
                      <strong className="text-base font-bold text-ink">
                        {formatCad(task.estimateFrom)}
                      </strong>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function ServiceTile({
  icon: Icon,
  label,
  selected,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-24 flex-col justify-between gap-3 rounded-2xl border p-4 text-left font-bold leading-tight text-ink transition-colors",
        selected ? "border-ink bg-brand" : "border-line bg-paper hover:border-ink",
      )}
    >
      <Icon className="h-6 w-6" strokeWidth={1.8} />
      {label}
    </button>
  );
}

/* ---- 2. Details ---------------------------------------------------- */
export function DetailsStep({ errors }: { errors: FieldErrors }) {
  const { task, isCustom, quantity, setQuantity, pkg, description, update } = useOrder();

  return (
    <div className="flex flex-col gap-8">
      {task && (
        <>
          <div>
            <h3 className="text-lg font-bold leading-snug text-ink">{task.title}</h3>
            <ul className="mt-3 flex flex-col gap-1.5">
              {task.includes.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[15px]">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-brand-700" strokeWidth={2.5} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="font-bold text-ink">How many {plural(task.unit, 2)}?</span>
            <QuantityStepper value={quantity} onChange={setQuantity} />
          </div>

          <div>
            <GroupLabel title="How soon?" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              {packages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={pkg === p.id}
                  onClick={() => update({ pkg: p.id })}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition-colors",
                    pkg === p.id
                      ? "border-ink bg-brand-tint ring-1 ring-ink"
                      : "border-line bg-paper hover:border-ink",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-3 font-bold text-ink">
                    {p.name}
                    <span>from {formatCad(estimateFor(task, quantity, p.id))}</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">{p.tagline}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <Field
        id="order-description"
        label={isCustom ? "What do you need done?" : "Anything we should know? (optional)"}
        multiline
        value={description}
        onChange={(e) => update({ description: e.target.value })}
        error={errors["order-description"]}
        placeholder={
          isCustom
            ? "For example: replace two light switches and fix a loose stair railing."
            : "For example: concrete wall, third floor with no elevator."
        }
      />

      <div>
        <GroupLabel
          title="Photos (optional)"
          hint="Up to 5. A photo of the space or the item helps us quote accurately."
        />
        <PhotoUploader />
      </div>
    </div>
  );
}

function QuantityStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const button =
    "inline-flex h-12 w-12 items-center justify-center text-ink transition-colors hover:bg-surface disabled:opacity-30";
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-line-strong">
      <button
        type="button"
        aria-label="One fewer"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        className={button}
      >
        <Minus className="h-4 w-4" />
      </button>
      <span aria-live="polite" className="w-10 text-center text-lg font-bold tabular-nums text-ink">
        {value}
      </span>
      <button
        type="button"
        aria-label="One more"
        onClick={() => onChange(value + 1)}
        disabled={value >= 50}
        className={button}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/* ---- 3. Visit ------------------------------------------------------ */
export function VisitStep({ errors }: { errors: FieldErrors }) {
  const { address, lat, lng, update } = useOrder();
  const [mapOpen, setMapOpen] = React.useState(false);
  const pinned = lat !== null && lng !== null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Field
          id="order-address"
          label="Where is the job?"
          value={address}
          onChange={(e) => update({ address: e.target.value })}
          error={errors["order-address"]}
          placeholder="Street address and unit"
          autoComplete="street-address"
          enterKeyHint="next"
        />
        <div className="mt-1 flex flex-wrap items-center gap-x-5">
          <button
            type="button"
            onClick={() => setMapOpen(!mapOpen)}
            aria-expanded={mapOpen}
            className="inline-flex h-11 items-center gap-2 text-sm font-bold text-ink underline decoration-brand decoration-2 underline-offset-4"
          >
            <MapIcon className="h-4 w-4" />
            {mapOpen ? "Hide map" : "Find it on the map"}
          </button>
          {pinned && (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted">
              <MapPin className="h-4 w-4 text-brand-700" />
              Pin saved
              <button
                type="button"
                onClick={() => update({ lat: null, lng: null })}
                className="h-11 px-2 font-semibold text-ink underline underline-offset-4"
              >
                Remove
              </button>
            </span>
          )}
        </div>
        {mapOpen && (
          <div className="mt-1">
            <MapPicker
              lat={lat}
              lng={lng}
              onPick={(la, lo) => update({ lat: la, lng: lo })}
              onAddress={(value) => update({ address: value })}
            />
          </div>
        )}
      </div>

      <div>
        <GroupLabel
          title="When suits you? (optional)"
          hint="Pick a few days and we'll confirm one of them."
        />
        <DateTimePicker />
      </div>
    </div>
  );
}

/* ---- 4. Contact and review ----------------------------------------- */
export function ContactStep({ errors }: { errors: FieldErrors }) {
  const { contactName, phone, email, update } = useOrder();

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="order-name"
          label="Your name"
          className="sm:col-span-2"
          value={contactName}
          onChange={(e) => update({ contactName: e.target.value })}
          error={errors["order-name"]}
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
        />
        <Field
          id="order-phone"
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          value={phone}
          onChange={(e) => update({ phone: e.target.value })}
          error={errors["order-phone"]}
        />
        <Field
          id="order-email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          enterKeyHint="done"
          value={email}
          onChange={(e) => update({ email: e.target.value })}
          error={errors["order-email"]}
        />
      </div>
      <Recap />
    </div>
  );
}

function Recap() {
  const { task, isCustom, quantity, pkg, description, photos, address, lat, dates, timeFrom, timeTo } =
    useOrder();
  const pkgName = packages.find((p) => p.id === pkg)?.name;

  return (
    <div>
      <GroupLabel title="Check your request" />
      <dl className="divide-y divide-line rounded-2xl border border-line px-4">
        <RecapRow label="Job" step="job">
          {isCustom ? "Something else" : task?.title}
        </RecapRow>
        <RecapRow label="Details" step="details">
          {task && (
            <span className="block">
              {quantity} {plural(task.unit, quantity)}, {pkgName}
            </span>
          )}
          {description && (
            <span className="line-clamp-3 whitespace-pre-line break-words">{description}</span>
          )}
          {photos.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-1.5">
              {photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.preview} alt="" className="h-11 w-11 rounded-lg object-cover" />
              ))}
            </span>
          )}
        </RecapRow>
        <RecapRow label="Address" step="visit">
          <span className="break-words">{address}</span>
          {lat !== null && <span className="block text-sm text-muted">Map pin attached</span>}
        </RecapRow>
        <RecapRow label="When" step="visit">
          {dates.length === 0 ? (
            "Any day"
          ) : (
            <>
              {dates.map(formatDay).join(" or ")}
              <span className="block text-sm text-muted">
                {formatTime(timeFrom)} to {formatTime(timeTo)}
              </span>
            </>
          )}
        </RecapRow>
      </dl>
    </div>
  );
}

function RecapRow({
  label,
  step,
  children,
}: {
  label: string;
  step: OrderStep;
  children: React.ReactNode;
}) {
  const { goTo } = useOrder();
  return (
    <div className="flex items-start gap-3 py-1.5">
      <dt className="w-16 shrink-0 py-2.5 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 py-2 font-medium text-ink">{children}</dd>
      <dd>
        <button
          type="button"
          onClick={() => goTo(step)}
          aria-label={`Change ${label.toLowerCase()}`}
          className="h-11 px-1 text-sm font-bold text-ink underline decoration-brand decoration-2 underline-offset-4"
        >
          Change
        </button>
      </dd>
    </div>
  );
}

/* ---- helpers ------------------------------------------------------- */
function plural(unit: string, n: number): string {
  if (n === 1) return unit;
  return /(ch|sh|s|x)$/.test(unit) ? `${unit}es` : `${unit}s`;
}

function formatDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .replace(",", "");
}
