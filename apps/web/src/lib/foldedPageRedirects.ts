/**
 * Pages folded into another page on December 10, 2026. The week, today and
 * the weekend are views of /events; checking an address happens on
 * /projects; /field was only ever a redirect to the map. The vision page (once
 * Build Season) was cut the same day and goes home. An event's stage screen
 * went with its lineup on December 11 and answers with the event. /methodology
 * (December 15) was a 404 that agents read as the methodology; it has one
 * page. On December 21, 2026 Your week and the map's Saved view became /saved,
 * Sources became a view of /projects, "New this week" a filter on /jobs, the
 * three AI guides one, and the ChatGPT page a section of /developers. Old
 * links, printed QR codes included, answer 301 here.
 */
const EXACT = new Map([
  ["/field", "/"],
  ["/events/this-week", "/events"],
  ["/events/this-weekend", "/events?when=weekend"],
  ["/tonight", "/events?when=today"],
  ["/check/card", "/projects"],
  ["/check/badge.svg", "/projects"],
  ["/methodology", "/methodology/jobs-and-events"],
  ["/week", "/saved"],
  ["/sources", "/projects?view=sources"],
  ["/new-this-week", "/jobs?show=new"],
  ["/guides/ai-events-buffalo", "/guides/learn-ai-buffalo"],
  ["/guides/wny-ai-resources", "/guides/learn-ai-buffalo"],
  ["/chatgpt", "/developers#chatgpt"],
] as const satisfies readonly (readonly [string, string])[]);

/** `destination` with the old address's query, its own parameters winning. */
function withQuery(destination: string, url: URL): URL {
  const next = new URL(destination, url.href);
  const own = new Set(next.searchParams.keys());
  for (const [key, value] of url.searchParams) {
    if (!own.has(key)) {
      next.searchParams.append(key, value);
    }
  }
  return next;
}

/** Where a folded page's address now lives, if it is one. */
export function foldedPageRedirect(url: URL): URL | null {
  const pathname = url.pathname.replace(/(.)\/+$/u, "$1");
  if (/^\/(?:vision|build-season)(?:\/|$)/u.test(pathname)) {
    return new URL("/", url.href);
  }
  const stage = /^(\/events\/[^/]+)\/stage$/u.exec(pathname);
  if (stage?.[1]) {
    return new URL(stage[1], url.href);
  }
  if (pathname === "/check") {
    const next = new URL("/projects", url.href);
    const address = url.searchParams.get("address");
    if (address) {
      next.searchParams.set("start", address);
    }
    return next;
  }
  if (
    (pathname === "/map" || pathname === "/") &&
    url.searchParams.get("saved") === "1"
  ) {
    const next = withQuery("/saved", url);
    next.searchParams.delete("saved");
    return next;
  }
  const destination = (EXACT as ReadonlyMap<string, string>).get(pathname);
  return destination ? withQuery(destination, url) : null;
}
