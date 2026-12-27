import type { OrderDraft } from "./order-draft";
import type { OrderStep } from "./order-context";

/** Keyed by the id of the input each message belongs to. */
export type FieldErrors = Partial<
  Record<
    "order-description" | "order-address" | "order-name" | "order-phone" | "order-email",
    string
  >
>;

/** Mirrors what /api/order requires, so the server should never have to refuse. */
export function validateStep(step: OrderStep, order: OrderDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (step === "details" && order.isCustom && order.description.trim().length < 10) {
    errors["order-description"] = "Describe the job in a few words so we can quote it.";
  }
  if (step === "visit" && order.address.trim().length < 5) {
    errors["order-address"] = "Enter the address where the work is.";
  }
  if (step === "contact") {
    if (!order.contactName.trim()) errors["order-name"] = "Enter your name.";
    if (order.phone.replace(/\D/g, "").length < 7) {
      errors["order-phone"] = "Enter a phone number we can reach you at.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email.trim())) {
      errors["order-email"] = "Enter an email like name@example.com.";
    }
  }
  return errors;
}
