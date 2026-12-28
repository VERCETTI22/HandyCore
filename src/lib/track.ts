/**
 * What brought this visitor here, remembered in memory until the page is
 * closed: no cookies, nothing kept in the browser. The server turns it into a
 * source name (see sourceOf in lib/server/analytics.ts).
 */
export type Arrival = { referrer: string; utm: string; campaign: string };

/** Something a visitor did that may lead to a job. */
export type SiteAction = "call" | "form";

let arrival: Arrival | undefined;

/** Read once: in-page links drop the campaign tag from the address. */
export function getArrival(): Arrival {
  if (!arrival) {
    const params = new URLSearchParams(location.search);
    arrival = {
      referrer: document.referrer.slice(0, 2000),
      // Google adds gclid to every ad click, so an ad without our tag still counts as one
      utm: (params.get("utm_source") || (params.has("gclid") ? "google-ads" : "")).slice(0, 100),
      campaign: (params.get("utm_campaign") ?? "").slice(0, 100),
    };
  }
  return arrival;
}

function send(body: object) {
  void fetch("/api/visit", {
    method: "POST",
    keepalive: true,
    body: JSON.stringify(body),
  }).catch(() => {});
}

export function trackView(path: string, from: Arrival) {
  send({ path, ...from });
}

export function trackAction(action: SiteAction) {
  send({ path: location.pathname, action, ...getArrival() });
}
