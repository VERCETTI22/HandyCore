import { getCategory, type PackageId } from "@/lib/order-catalog";

/**
 * The typed part of an order, kept for the life of the browser tab. Phones
 * often discard a background tab while the customer is in the camera app; this
 * brings the form back as they left it. Photos are not stored.
 */
export type OrderDraft = {
  categorySlug: string | null;
  taskIndex: number | null;
  isCustom: boolean;
  quantity: number;
  pkg: PackageId;
  description: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  lat: number | null;
  lng: number | null;
  dates: string[];
  timeFrom: string;
  timeTo: string;
};

const KEY = "handycore-order-draft";

export function isoDate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function saveDraft(draft: OrderDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* storage is full or blocked: the form still works, it just won't survive a reload */
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing was stored */
  }
}

/** Reads the draft back, dropping anything that no longer makes sense. */
export function loadDraft(): Partial<OrderDraft> {
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return {};
    raw = parsed as Record<string, unknown>;
  } catch {
    return {};
  }

  const draft: Partial<OrderDraft> = {};
  for (const key of ["description", "contactName", "phone", "email", "address"] as const) {
    const value = raw[key];
    if (typeof value === "string") draft[key] = value;
  }
  for (const key of ["timeFrom", "timeTo"] as const) {
    const value = raw[key];
    if (typeof value === "string" && /^\d{2}:\d{2}$/.test(value)) draft[key] = value;
  }
  if (typeof raw.lat === "number" && typeof raw.lng === "number") {
    draft.lat = raw.lat;
    draft.lng = raw.lng;
  }
  if (typeof raw.quantity === "number" && raw.quantity >= 1 && raw.quantity <= 50) {
    draft.quantity = Math.round(raw.quantity);
  }
  if (raw.pkg === "basic" || raw.pkg === "express") draft.pkg = raw.pkg;
  if (Array.isArray(raw.dates)) {
    const today = isoDate(new Date());
    draft.dates = raw.dates.filter((d): d is string => typeof d === "string" && d >= today);
  }

  if (raw.isCustom === true) {
    draft.isCustom = true;
  } else if (typeof raw.categorySlug === "string") {
    const category = getCategory(raw.categorySlug);
    if (category) {
      draft.categorySlug = category.slug;
      if (typeof raw.taskIndex === "number" && category.tasks[raw.taskIndex]) {
        draft.taskIndex = raw.taskIndex;
      }
    }
  }
  return draft;
}
