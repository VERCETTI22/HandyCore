"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useOrderActions, type OrderPreset } from "./order-context";

/** Opens the booking form. Lets server components do so without going client. */
export function OrderButton({
  preset,
  children = "Book a handyman",
  ...props
}: {
  preset?: OrderPreset;
  children?: React.ReactNode;
} & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const { openOrder } = useOrderActions();
  return (
    <Button {...props} onClick={() => openOrder(preset)}>
      {children}
    </Button>
  );
}
