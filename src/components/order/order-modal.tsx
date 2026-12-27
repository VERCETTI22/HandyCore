"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { business } from "@/lib/content";
import { estimateFor, formatCad } from "@/lib/order-catalog";
import { ORDER_STEPS, useOrder, type OrderStep } from "./order-context";
import { ContactStep, DetailsStep, JobStep, VisitStep } from "./order-steps";
import { useDialog } from "./use-dialog";
import { validateStep, type FieldErrors } from "./validation";

const STEP_TITLES: Record<OrderStep, string> = {
  job: "What needs doing?",
  details: "About the job",
  visit: "Where and when",
  contact: "How do we reach you?",
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function OrderModal() {
  const order = useOrder();
  const { isOpen, status, close, goBack } = order;
  const done = status === "success";
  const panelRef = useDialog(isOpen, { onClose: close, onBack: done ? close : goBack });

  // the portal target only exists in the browser; the form always starts closed
  if (typeof document === "undefined") return null;

  // A stray tap beside the form must not throw away a request in progress.
  const started = order.hasJob || order.description !== "" || order.contactName !== "";

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="order-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/60 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget && (done || !started)) close();
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
            tabIndex={-1}
            initial={{ y: 24 }}
            animate={{ y: 0 }}
            exit={{ y: 24 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="flex h-dvh w-full flex-col overflow-hidden bg-paper outline-none sm:h-auto sm:max-h-[min(820px,calc(100dvh-3rem))] sm:max-w-2xl sm:rounded-3xl sm:shadow-lift"
          >
            {done ? <SuccessView /> : <OrderForm />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function OrderForm() {
  const order = useOrder();
  const { step, status, errorMessage, task, quantity, pkg, hasJob } = order;
  const [checked, setChecked] = React.useState<OrderStep | null>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const shownStep = React.useRef(step);

  const index = ORDER_STEPS.indexOf(step);
  const isLast = index === ORDER_STEPS.length - 1;
  const sending = status === "submitting";
  // errors show once Continue was pressed on this step, then clear as they're fixed
  const errors: FieldErrors = checked === step ? validateStep(step, order) : {};

  // a new step starts at its top, and is announced to screen readers
  React.useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    bodyRef.current?.scrollTo(0, 0);
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const [firstInvalid] = Object.keys(validateStep(step, order));
    if (firstInvalid) {
      setChecked(step);
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    if (isLast) void order.submit();
    else order.goTo(ORDER_STEPS[index + 1]);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="flex items-center gap-1">
          {index > 0 ? (
            <button
              type="button"
              onClick={order.goBack}
              aria-label="Back"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <h2
            ref={titleRef}
            id="order-modal-title"
            tabIndex={-1}
            className="flex-1 text-xl font-bold text-ink outline-none sm:text-2xl"
          >
            {STEP_TITLES[step]}
          </h2>
          <button
            type="button"
            onClick={order.close}
            aria-label="Close"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <TapeProgress step={index + 1} total={ORDER_STEPS.length} />

      <div
        ref={bodyRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-6 sm:px-7"
      >
        {step === "job" && <JobStep />}
        {step === "details" && <DetailsStep errors={errors} />}
        {step === "visit" && <VisitStep errors={errors} />}
        {step === "contact" && <ContactStep errors={errors} />}
      </div>

      {hasJob && (
        <footer className="shrink-0 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-7">
          {isLast && status === "error" && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {errorMessage}
            </div>
          )}
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm leading-tight text-muted">
              {task ? (
                <>
                  <span className="block text-xl font-bold text-ink">
                    from {formatCad(estimateFor(task, quantity, pkg))}
                  </span>
                  We confirm the final price
                </>
              ) : (
                "We'll send you a quote"
              )}
            </p>
            <Button type="submit" size="lg" disabled={sending} className="shrink-0">
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                </>
              ) : isLast ? (
                "Send request"
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </footer>
      )}
    </form>
  );
}

/** The blade pulls out a quarter of the way with every step. */
function TapeProgress({ step, total }: { step: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label={`Step ${step} of ${total}`}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={step}
      className="mt-3 h-4 shrink-0 bg-surface-200"
    >
      <motion.div
        className="tape h-full border-r-4 border-ink"
        initial={false}
        animate={{ width: `${(step / total) * 100}%` }}
        transition={{ duration: 0.5, ease: EASE }}
      />
    </div>
  );
}

function SuccessView() {
  const { close, contactName, phone, email } = useOrder();
  const firstName = contactName.trim().split(/\s+/)[0];
  return (
    <div className="flex flex-1 flex-col justify-center overflow-y-auto px-6 py-12 sm:px-12">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-ink">
        <Check className="h-7 w-7" strokeWidth={3} />
      </span>
      <h2 id="order-modal-title" className="mt-6 text-3xl font-bold text-ink">
        Request sent
      </h2>
      <p className="mt-3 max-w-md text-lg leading-relaxed text-muted">
        Thanks, {firstName}. We&apos;ll look it over and contact you at{" "}
        <strong className="whitespace-nowrap font-semibold text-ink">{phone}</strong> or{" "}
        <strong className="wrap-anywhere font-semibold text-ink">{email}</strong> to confirm the price
        and time.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="lg" onClick={close}>
          Done
        </Button>
        <Button href={business.phoneHref} variant="outline" size="lg">
          <Phone className="h-4 w-4" />
          {business.phoneDisplay}
        </Button>
      </div>
    </div>
  );
}
