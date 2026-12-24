import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

/** Where any website may frame us; each serves plain HTML with no script. */
export const OPEN_WIDGET_PATHS = {
  funding: "/embed/funding",
  events: "/embed/events",
  jobs: "/embed/jobs",
} as const;

/** The line of HTML a site pastes to frame one widget. */
export function widgetSnippet(address: string, title: string): string {
  return `<iframe src="${PUBLIC_SITE_URL}${address}" title="${title}" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>`;
}

export const FUNDING_WIDGET_SNIPPET = widgetSnippet(
  `${OPEN_WIDGET_PATHS.funding}?rows=6`,
  "Startup funding open in Buffalo & WNY",
);

export const EVENTS_WIDGET_SNIPPET = widgetSnippet(
  `${OPEN_WIDGET_PATHS.events}?topic=startups&rows=6`,
  "Startup events in Buffalo",
);
