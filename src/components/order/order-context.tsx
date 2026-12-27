"use client";

import * as React from "react";
import {
  getCategory,
  type OrderCategory,
  type OrderTask,
} from "@/lib/order-catalog";
import { blobToDataUrl } from "@/lib/compress-image";
import { business } from "@/lib/content";
import { clearDraft, loadDraft, saveDraft, type OrderDraft } from "./order-draft";

export const ORDER_STEPS = ["job", "details", "visit", "contact"] as const;
export type OrderStep = (typeof ORDER_STEPS)[number];
export type SubmitStatus = "idle" | "submitting" | "success" | "error";

export const MAX_PHOTOS = 5;
export const MAX_DATES = 6;

export type OrderPhoto = {
  id: string;
  name: string;
  /** object URL for preview */
  preview: string;
  /** already compressed, always a JPEG */
  blob: Blob;
};

type OrderState = OrderDraft & {
  isOpen: boolean;
  step: OrderStep;
  photos: OrderPhoto[];
  status: SubmitStatus;
  errorMessage: string;
};

/** What a page button already knows about the job. */
export type OrderPreset = { categorySlug?: string; taskIndex?: number; custom?: boolean };

type OrderActions = {
  /** Opens the form. Anything the customer already typed is kept. */
  openOrder: (preset?: OrderPreset) => void;
  close: () => void;
  goTo: (step: OrderStep) => void;
  /** One step back, or closes the form from the first step. */
  goBack: () => void;
  selectCategory: (slug: string) => void;
  selectTask: (index: number) => void;
  selectCustom: () => void;
  setQuantity: (q: number) => void;
  /** Sets plain fields. Text is trimmed to the lengths the server accepts. */
  update: (fields: Partial<OrderFields>) => void;
  toggleDate: (iso: string) => void;
  addPhotos: (photos: OrderPhoto[]) => void;
  removePhoto: (id: string) => void;
  submit: () => Promise<void>;
};

type OrderFields = Omit<
  OrderDraft,
  "categorySlug" | "taskIndex" | "isCustom" | "quantity" | "dates"
>;

type OrderContextValue = OrderState &
  OrderActions & {
    category: OrderCategory | null;
    task: OrderTask | null;
    /** a task is picked, or the customer chose to describe their own job */
    hasJob: boolean;
  };

const LIMITS = {
  description: 2000,
  contactName: 120,
  phone: 40,
  email: 160,
  address: 200,
} as const;

const initialState: OrderState = {
  isOpen: false,
  step: "job",
  categorySlug: null,
  taskIndex: null,
  isCustom: false,
  quantity: 1,
  pkg: "basic",
  description: "",
  contactName: "",
  phone: "",
  email: "",
  address: "",
  lat: null,
  lng: null,
  dates: [],
  // the whole working day until the customer narrows it down
  timeFrom: "08:00",
  timeTo: "20:00",
  photos: [],
  status: "idle",
  errorMessage: "",
};

// Two contexts: page sections only open the form, and must not re-render on
// every keystroke inside it.
const OrderContext = React.createContext<OrderContextValue | null>(null);
const OrderActionsContext = React.createContext<OrderActions | null>(null);

export function useOrder() {
  const ctx = React.useContext(OrderContext);
  if (!ctx) throw new Error("useOrder must be used inside <OrderProvider>");
  return ctx;
}

export function useOrderActions() {
  const ctx = React.useContext(OrderActionsContext);
  if (!ctx) throw new Error("useOrderActions must be used inside <OrderProvider>");
  return ctx;
}

const SEND_FAILED = `We couldn't send your request. Check your connection and try again, or call us at ${business.phoneDisplay}.`;

/** An error whose text came from our server and is meant for the customer. */
class OrderRejected extends Error {}

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<OrderState>(initialState);
  const honeypotRef = React.useRef<HTMLInputElement>(null);
  const draftLoaded = React.useRef(false);

  // lets the stable submit() and the unmount cleanup read current values
  const stateRef = React.useRef(state);
  React.useEffect(() => {
    stateRef.current = state;
  }, [state]);

  React.useEffect(() => () => revokePreviews(stateRef.current.photos), []);

  React.useEffect(() => {
    if (state.isOpen && state.status !== "success") saveDraft(toDraft(state));
  }, [state]);

  const actions = React.useMemo<OrderActions>(() => {
    const patch = (fields: Partial<OrderState>) => setState((s) => ({ ...s, ...fields }));

    return {
      openOrder(preset = {}) {
        const stored = draftLoaded.current ? {} : loadDraft();
        draftLoaded.current = true;
        setState((s) => {
          const next: OrderState = { ...s, ...stored, isOpen: true };
          if (next.status === "error") next.status = "idle";
          if (preset.custom) {
            return { ...next, isCustom: true, categorySlug: null, taskIndex: null, step: "details" };
          }
          if (preset.categorySlug) {
            const taskIndex = preset.taskIndex ?? null;
            const sameTask =
              next.categorySlug === preset.categorySlug && next.taskIndex === taskIndex;
            return {
              ...next,
              isCustom: false,
              categorySlug: preset.categorySlug,
              taskIndex,
              quantity: sameTask ? next.quantity : 1,
              step: taskIndex === null ? "job" : "details",
            };
          }
          return next;
        });
      },

      close() {
        setState((s) => {
          if (s.status !== "success") return { ...s, isOpen: false };
          revokePreviews(s.photos);
          return initialState;
        });
      },

      goTo: (step) => patch({ step }),

      goBack() {
        setState((s) => {
          const i = ORDER_STEPS.indexOf(s.step);
          return i === 0 ? { ...s, isOpen: false } : { ...s, step: ORDER_STEPS[i - 1] };
        });
      },

      selectCategory(slug) {
        setState((s) =>
          s.categorySlug === slug
            ? s
            : { ...s, isCustom: false, categorySlug: slug, taskIndex: null, quantity: 1 },
        );
      },

      selectTask(index) {
        setState((s) => ({
          ...s,
          isCustom: false,
          taskIndex: index,
          quantity: s.taskIndex === index ? s.quantity : 1,
          step: "details",
        }));
      },

      selectCustom: () =>
        patch({ isCustom: true, categorySlug: null, taskIndex: null, step: "details" }),

      setQuantity: (q) => patch({ quantity: Math.min(50, Math.max(1, Math.round(q || 1))) }),

      update(fields) {
        const next = { ...fields };
        for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
          const value = next[key];
          if (value !== undefined) next[key] = value.slice(0, LIMITS[key]);
        }
        patch(next);
      },

      toggleDate(iso) {
        setState((s) => {
          if (s.dates.includes(iso)) return { ...s, dates: s.dates.filter((d) => d !== iso) };
          if (s.dates.length >= MAX_DATES) return s;
          return { ...s, dates: [...s.dates, iso].sort() };
        });
      },

      addPhotos: (photos) =>
        setState((s) => ({ ...s, photos: [...s.photos, ...photos].slice(0, MAX_PHOTOS) })),

      removePhoto(id) {
        setState((s) => {
          revokePreviews(s.photos.filter((p) => p.id === id));
          return { ...s, photos: s.photos.filter((p) => p.id !== id) };
        });
      },

      async submit() {
        const order = stateRef.current;
        if (order.status === "submitting") return;
        patch({ status: "submitting", errorMessage: "" });
        try {
          const res = await fetch("/api/order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(await toPayload(order, honeypotRef.current?.value ?? "")),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => null);
            throw new OrderRejected(typeof data?.error === "string" ? data.error : SEND_FAILED);
          }
          clearDraft();
          patch({ status: "success" });
        } catch (err) {
          // fetch's own messages ("Failed to fetch") mean nothing to a customer
          patch({
            status: "error",
            errorMessage: err instanceof OrderRejected ? err.message : SEND_FAILED,
          });
        }
      },
    };
  }, []);

  const category = state.categorySlug ? (getCategory(state.categorySlug) ?? null) : null;
  const task = state.taskIndex === null ? null : (category?.tasks[state.taskIndex] ?? null);
  const value: OrderContextValue = {
    ...state,
    ...actions,
    category,
    task,
    hasJob: state.isCustom || task !== null,
  };

  return (
    <OrderActionsContext.Provider value={actions}>
      <OrderContext.Provider value={value}>
        {children}
        {/* Honeypot: people never see or reach this field, bots fill it in. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <input
            ref={honeypotRef}
            type="text"
            name="website"
            aria-label="Leave this field empty"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>
      </OrderContext.Provider>
    </OrderActionsContext.Provider>
  );
}

function revokePreviews(photos: OrderPhoto[]) {
  photos.forEach((p) => URL.revokeObjectURL(p.preview));
}

function toDraft(s: OrderState): OrderDraft {
  return {
    categorySlug: s.categorySlug,
    taskIndex: s.taskIndex,
    isCustom: s.isCustom,
    quantity: s.quantity,
    pkg: s.pkg,
    description: s.description,
    contactName: s.contactName,
    phone: s.phone,
    email: s.email,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    dates: s.dates,
    timeFrom: s.timeFrom,
    timeTo: s.timeTo,
  };
}

/** The body /api/order expects. */
async function toPayload(s: OrderState, honeypot: string) {
  const task =
    s.categorySlug && s.taskIndex !== null
      ? getCategory(s.categorySlug)?.tasks[s.taskIndex]
      : undefined;
  return {
    mode: s.isCustom ? "custom" : "catalog",
    categorySlug: s.categorySlug ?? "",
    taskTitle: task?.title ?? "",
    quantity: s.quantity,
    package: s.pkg,
    description: s.description,
    contactName: s.contactName,
    phone: s.phone,
    email: s.email,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    dates: s.dates,
    timeFrom: s.timeFrom,
    timeTo: s.timeTo,
    photos: await Promise.all(
      s.photos.map(async (p) => ({
        name: p.name,
        type: p.blob.type,
        dataUrl: await blobToDataUrl(p.blob),
      })),
    ),
    hp: honeypot,
  };
}
