"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { getArrival, trackAction, trackView } from "@/lib/track";

/**
 * Reports page views and taps on our phone number to our own /api/visit, which
 * decides what counts. No cookies.
 */
export function VisitTracker() {
  const pathname = usePathname();
  const first = React.useRef(true);
  const last = React.useRef("");

  React.useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    // the referrer and campaign tag describe the arrival, not later clicks
    const arrival = getArrival();
    trackView(
      pathname,
      first.current ? arrival : { referrer: location.origin, utm: "", campaign: "" },
    );
    first.current = false;
  }, [pathname]);

  // One listener for every phone link, so a new one is counted without extra code.
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('a[href^="tel:"]')) trackAction("call");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
