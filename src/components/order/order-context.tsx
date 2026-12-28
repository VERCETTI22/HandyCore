"use client";

import * as React from "react";
import {
  clampQuantity,
  findTask,
  getCategory,
  type OrderCategory,
  type OrderLine,
  type OrderTask,
  type PackageId,
} from "@/lib/order-catalog";
import { blobToDataUrl } from "@/lib/compress-image";
import type { Estimate } from "@/lib/estimate";
import { business } from "@/lib/content";
import { getArrival, trackAction } from "@/lib/track";

export type OrderStep = "task" | "configure" | "details" | "summary";
export type SubmitStatus = "idle" | "submitting" | "success" | "error";

export type OrderPhoto = {
  id: string;
  name: string;
  /** object URL for preview */
  preview: string;
  /** already compressed, always a JPEG */
  blob: Blob;
};

/** "estimate" is a request with several jobs, filled in by the instant estimate. */
export type OrderMode = "catalog" | "custom" | "estimate";

type OrderState = {
  isOpen: boolean;
  mode: OrderMode;
  step: OrderStep;
  category: OrderCategory | null;
  taskIndex: number | null;
  quantity: number;
  pkg: PackageId;
  description: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  lat: number | null;
  lng: number | null;
  /** preferred dates, ISO yyyy-mm-dd */
  dates: string[];
  timeFrom: string;
  timeTo: string;
  photos: OrderPhoto[];
  status: SubmitStatus;
  errorMessage: string;
  /** the latest instant estimate, kept until the request is sent */
  estimate: Estimate | null;
};

type OrderContextValue = OrderState & {
  task: OrderTask | null;
  /** every priced job on the request; empty for a custom one */
  lines: OrderLine[];
  setEstimate: (estimate: Estimate | null) => void;
  openEstimate: () => void;
  setLineQuantity: (index: number, q: number) => void;
  removeLine: (index: number) => void;
  openOrder: (slug: string) => void;
  openCustom: () => void;
  close: () => void;
  goBack: () => void;
  selectTask: (index: number) => void;
  setQuantity: (q: number) => void;
  setPackage: (p: PackageId) => void;
  setDescription: (v: string) => void;
  setContactName: (v: string) => void;
  setPhone: (v: string) => void;
  setEmail: (v: string) => void;
  setAddress: (v: string) => void;
  setLocation: (lat: number, lng: number) => void;
  clearLocation: () => void;
  toggleDate: (iso: string) => void;
  clearDates: () => void;
  setTimeFrom: (v: string) => void;
  setTimeTo: (v: string) => void;
  addPhotos: (photos: OrderPhoto[]) => void;
  removePhoto: (id: string) => void;
  goTo: (step: OrderStep) => void;
  submit: () => Promise<void>;
  reset: () => void;
};

const initialState: OrderState = {
  isOpen: false,
  mode: "catalog",
  step: "task",
  category: null,
  taskIndex: null,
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
  timeFrom: "08:00",
  timeTo: "12:00",
  photos: [],
  status: "idle",
  errorMessage: "",
  estimate: null,
};

const SEND_FAILED = `We couldn't send your request. Check your connection and try again, or call us at ${business.phoneDisplay}.`;

/** An error whose text came from our server and is meant for the customer. */
class OrderRejected extends Error {}

const OrderContext = React.createContext<OrderContextValue | null>(null);

export function useOrder() {
  const ctx = React.useContext(OrderContext);
  if (!ctx) throw new Error("useOrder must be used inside <OrderProvider>");
  return ctx;
}

const STEP_ORDER_CATALOG: OrderStep[] = ["task", "configure", "details", "summary"];
const STEP_ORDER_CUSTOM: OrderStep[] = ["details", "summary"];
const STEP_ORDER_ESTIMATE: OrderStep[] = ["configure", "details", "summary"];

export function stepsForMode(mode: OrderMode): OrderStep[] {
  if (mode === "custom") return STEP_ORDER_CUSTOM;
  return mode === "estimate" ? STEP_ORDER_ESTIMATE : STEP_ORDER_CATALOG;
}

function linesOf(s: OrderState): OrderLine[] {
  if (s.mode === "custom") return [];
  if (s.mode === "estimate") {
    return (s.estimate?.lines ?? []).flatMap((l) => {
      const found = findTask(l.categorySlug, l.taskTitle);
      return found ? [{ ...found, quantity: l.quantity }] : [];
    });
  }
  const task = s.taskIndex === null ? undefined : s.category?.tasks[s.taskIndex];
  return s.category && task ? [{ category: s.category, task, quantity: s.quantity }] : [];
}

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<OrderState>(initialState);

  // mirror the latest state/photos into refs so submit() (a stable callback)
  // always reads current values and cleanup can revoke object URLs
  const stateRef = React.useRef(state);
  stateRef.current = state;
  const photosRef = React.useRef<OrderPhoto[]>([]);
  photosRef.current = state.photos;
  React.useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, []);

  const honeypotRef = React.useRef<HTMLInputElement>(null);

  const task = React.useMemo<OrderTask | null>(() => {
    if (!state.category || state.taskIndex === null) return null;
    return state.category.tasks[state.taskIndex] ?? null;
  }, [state.category, state.taskIndex]);

  const lines = React.useMemo(() => linesOf(state), [state]);

  const setEstimate = React.useCallback((estimate: Estimate | null) => {
    setState((s) => ({ ...s, estimate }));
  }, []);

  const openEstimate = React.useCallback(() => {
    trackAction("form");
    setState((s) => ({
      ...s,
      ...reopened(s),
      mode: "estimate",
      category: null,
      taskIndex: null,
      pkg: "basic",
      step: "configure",
    }));
  }, []);

  const setLineQuantity = React.useCallback((index: number, q: number) => {
    setState((s) => withLines(s, (all) =>
      all.map((l, i) => (i === index ? { ...l, quantity: clampQuantity(q) } : l)),
    ));
  }, []);

  const removeLine = React.useCallback((index: number) => {
    setState((s) => withLines(s, (all) => all.filter((_, i) => i !== index)));
  }, []);

  // Opening picks the job but keeps whatever the customer already typed, so a
  // form closed by accident comes back filled in.
  const openOrder = React.useCallback((slug: string) => {
    trackAction("form");
    const category = getCategory(slug) ?? null;
    setState((s) => ({
      ...s,
      ...reopened(s),
      mode: "catalog",
      category,
      taskIndex: null,
      quantity: 1,
      pkg: "basic",
      step: "task",
    }));
  }, []);

  const openCustom = React.useCallback(() => {
    trackAction("form");
    setState((s) => ({
      ...s,
      ...reopened(s),
      mode: "custom",
      category: null,
      taskIndex: null,
      step: "details",
    }));
  }, []);

  const close = React.useCallback(() => {
    // once the request is sent the form starts over
    if (stateRef.current.status === "success") {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview));
      setState(initialState);
      return;
    }
    setState((s) => ({ ...s, isOpen: false }));
  }, []);

  const reset = React.useCallback(() => {
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview));
    setState(initialState);
  }, []);

  const goTo = React.useCallback((step: OrderStep) => {
    setState((s) => ({ ...s, step }));
  }, []);

  const goBack = React.useCallback(() => {
    setState((s) => {
      const order = stepsForMode(s.mode);
      const i = order.indexOf(s.step);
      if (i <= 0) return { ...s, isOpen: false };
      return { ...s, step: order[i - 1] };
    });
  }, []);

  const selectTask = React.useCallback((index: number) => {
    setState((s) => ({ ...s, taskIndex: index, step: "configure", quantity: 1 }));
  }, []);

  const setQuantity = React.useCallback((q: number) => {
    setState((s) => ({ ...s, quantity: clampQuantity(q) }));
  }, []);

  const setPackage = React.useCallback((p: PackageId) => {
    setState((s) => ({ ...s, pkg: p }));
  }, []);

  const setDescription = React.useCallback((v: string) => {
    setState((s) => ({ ...s, description: v.slice(0, 2000) }));
  }, []);

  const setContactName = React.useCallback((v: string) => {
    setState((s) => ({ ...s, contactName: v.slice(0, 120) }));
  }, []);

  const setPhone = React.useCallback((v: string) => {
    setState((s) => ({ ...s, phone: v.slice(0, 40) }));
  }, []);

  const setEmail = React.useCallback((v: string) => {
    setState((s) => ({ ...s, email: v.slice(0, 160) }));
  }, []);

  const setAddress = React.useCallback((v: string) => {
    setState((s) => ({ ...s, address: v.slice(0, 200) }));
  }, []);

  const setLocation = React.useCallback((lat: number, lng: number) => {
    setState((s) => ({ ...s, lat, lng }));
  }, []);

  const clearLocation = React.useCallback(() => {
    setState((s) => ({ ...s, lat: null, lng: null }));
  }, []);

  const toggleDate = React.useCallback((iso: string) => {
    setState((s) => {
      const has = s.dates.includes(iso);
      if (has) return { ...s, dates: s.dates.filter((d) => d !== iso) };
      if (s.dates.length >= 6) return s; // keep it sane
      return { ...s, dates: [...s.dates, iso].sort() };
    });
  }, []);

  const clearDates = React.useCallback(() => {
    setState((s) => ({ ...s, dates: [] }));
  }, []);

  const setTimeFrom = React.useCallback((v: string) => {
    setState((s) => ({ ...s, timeFrom: v }));
  }, []);

  const setTimeTo = React.useCallback((v: string) => {
    setState((s) => ({ ...s, timeTo: v }));
  }, []);

  const addPhotos = React.useCallback((photos: OrderPhoto[]) => {
    setState((s) => ({ ...s, photos: [...s.photos, ...photos].slice(0, 5) }));
  }, []);

  const removePhoto = React.useCallback((id: string) => {
    setState((s) => {
      const found = s.photos.find((p) => p.id === id);
      if (found) URL.revokeObjectURL(found.preview);
      return { ...s, photos: s.photos.filter((p) => p.id !== id) };
    });
  }, []);

  const submit = React.useCallback(async () => {
    setState((s) => ({ ...s, status: "submitting", errorMessage: "" }));
    try {
      const snapshot = stateRef.current;
      const selected =
        snapshot.category?.tasks[snapshot.taskIndex ?? 0] ?? null;

      const photoPayload = await Promise.all(
        snapshot.photos.map(async (p) => ({
          name: p.name,
          type: p.blob.type,
          dataUrl: await blobToDataUrl(p.blob),
        })),
      );

      const payload = {
        mode: snapshot.mode,
        categorySlug: snapshot.category?.slug ?? "",
        taskTitle: selected?.title ?? "",
        quantity: snapshot.quantity,
        items: linesOf(snapshot).map((l) => ({
          categorySlug: l.category.slug,
          taskTitle: l.task.title,
          quantity: l.quantity,
        })),
        package: snapshot.pkg,
        description: snapshot.description,
        contactName: snapshot.contactName,
        phone: snapshot.phone,
        email: snapshot.email,
        address: snapshot.address,
        lat: snapshot.lat,
        lng: snapshot.lng,
        dates: snapshot.dates,
        timeFrom: snapshot.timeFrom,
        timeTo: snapshot.timeTo,
        photos: photoPayload,
        arrival: getArrival(),
        hp: honeypotRef.current?.value ?? "",
      };

      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new OrderRejected(typeof data?.error === "string" ? data.error : SEND_FAILED);
      }

      setState((s) => ({ ...s, status: "success" }));
    } catch (err) {
      setState((s) => ({
        ...s,
        status: "error",
        // the browser's own wording ("Failed to fetch") means nothing to a customer
        errorMessage: err instanceof OrderRejected ? err.message : SEND_FAILED,
      }));
    }
  }, []);

  const value: OrderContextValue = {
    ...state,
    task,
    lines,
    setEstimate,
    openEstimate,
    setLineQuantity,
    removeLine,
    openOrder,
    openCustom,
    close,
    goBack,
    selectTask,
    setQuantity,
    setPackage,
    setDescription,
    setContactName,
    setPhone,
    setEmail,
    setAddress,
    setLocation,
    clearLocation,
    toggleDate,
    clearDates,
    setTimeFrom,
    setTimeTo,
    addPhotos,
    removePhoto,
    goTo,
    submit,
    reset,
  };

  return (
    <OrderContext.Provider value={value}>
      {children}
      {/* Honeypot: people never see or reach this field, bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input
          ref={honeypotRef}
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
    </OrderContext.Provider>
  );
}

function withLines(
  s: OrderState,
  change: (lines: Estimate["lines"]) => Estimate["lines"],
): OrderState {
  return s.estimate ? { ...s, estimate: { ...s.estimate, lines: change(s.estimate.lines) } } : s;
}

/** Shows the form again without the error of an earlier attempt. */
function reopened(s: OrderState): Pick<OrderState, "isOpen" | "status" | "errorMessage"> {
  return {
    isOpen: true,
    status: s.status === "submitting" ? s.status : "idle",
    errorMessage: "",
  };
}
