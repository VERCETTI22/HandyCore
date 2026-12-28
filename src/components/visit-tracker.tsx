"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

/** Reports page views of the public site to our own /api/visit, which decides what counts. No cookies. */
export function VisitTracker() {
  const pathname = usePathname();
  const first = React.useRef(true);
  const last = React.useRef("");

  React.useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    // the referrer and campaign tag describe the arrival, not later clicks
    const arrival = first.current;
    first.current = false;
    void fetch("/api/visit", {
      method: "POST",
      keepalive: true,
      body: JSON.stringify({
        path: pathname,
        referrer: arrival ? document.referrer : location.origin,
        utm: arrival ? (new URLSearchParams(location.search).get("utm_source") ?? "") : "",
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
