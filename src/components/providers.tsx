"use client";

import { MotionConfig } from "framer-motion";
import { OrderProvider } from "@/components/order/order-context";
import { OrderModal } from "@/components/order/order-modal";

/** Global motion settings — honours the user's reduced-motion preference. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <OrderProvider>
        {children}
        <OrderModal />
      </OrderProvider>
    </MotionConfig>
  );
}
