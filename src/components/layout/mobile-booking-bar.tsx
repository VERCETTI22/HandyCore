"use client";

import * as React from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrderActions } from "@/components/order/order-context";
import { business } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * Keeps booking one tap away on phones. Hidden while the hero or the contact
 * section is on screen, because both already offer the same actions.
 */
export function MobileBookingBar() {
  const { openOrder } = useOrderActions();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      setVisible(onScreen.size === 0);
    });
    for (const id of ["home", "contact"]) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div
      inert={!visible}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex gap-2.5 border-t border-line bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-300 md:hidden",
        !visible && "translate-y-full",
      )}
    >
      <Button size="lg" className="flex-1" onClick={() => openOrder()}>
        Book a handyman
      </Button>
      <Button
        href={business.phoneHref}
        variant="outline"
        size="lg"
        aria-label={`Call ${business.phoneDisplay}`}
        className="w-14 px-0"
      >
        <Phone className="h-5 w-5" />
      </Button>
    </div>
  );
}
