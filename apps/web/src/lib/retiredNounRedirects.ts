/**
 * Public addresses for nouns that left the site on December 7, 2026. The
 * weekly night lives at /tuesdays (its calendar feeds move with it so
 * subscriptions keep updating) and places are Organizations.
 */
const TUESDAYS = "/tuesdays";

const EXACT = new Map([
  ["/cohorts/october-13/calendar.ics", `${TUESDAYS}/calendar.ics`],
  // The October 13 opening is over; its feed hands subscribers the weekly one.
  ["/cohorts/october-13/opening-night.ics", `${TUESDAYS}/calendar.ics`],
  [`${TUESDAYS}/opening-night.ics`, `${TUESDAYS}/calendar.ics`],
  // The one place on the old Spaces page; Tuesday nights happen there.
  ["/spaces/469-franklin", TUESDAYS],
] as const satisfies readonly (readonly [string, string])[]);

function under(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

/** Where a retired Cohort, open-cohort or Space address now lives, if it is one. */
export function retiredNounRedirect(url: URL): URL | null {
  const { pathname } = url;
  const exact = (EXACT as ReadonlyMap<string, string>).get(pathname);
  const feed = exact?.endsWith(".ics") ? exact : undefined;
  const destination =
    exact ??
    (under(pathname, "/open-cohort") || under(pathname, "/cohorts")
      ? TUESDAYS
      : under(pathname, "/spaces")
        ? "/organizations"
        : null);
  if (!destination) {
    return null;
  }
  const next = new URL(url.href);
  next.pathname = destination;
  // /tuesdays reads ?from=map&q=… and ?group=…; feeds and Organizations don't.
  if (feed || destination !== TUESDAYS) {
    next.search = "";
  }
  if (pathname === "/cohorts/interest") {
    next.hash = "interest";
  }
  return next;
}
