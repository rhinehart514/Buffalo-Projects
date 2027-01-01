import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { markdownTwinRoute } from "@/composition/markdownTwin";
import SECURITY from "@/composition/securityHeaders.json";
import { eventsRoute } from "@/events/eventsAddress";
import { jobsRoute } from "@/jobs/jobsAddress";
import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { googleRobotsTag } from "@/lib/googlePages";
import { retiredAddress } from "@/lib/retiredAddresses";
import { mapMoveRedirect } from "@/map/mapMove";
import { legacyJobsEditionPath } from "@/reports/jobsEditionPaths";

/**
 * next.config.mjs puts the same headers, with the content security policy, on
 * every response, assets included. They are set here too so a redirect or
 * rewrite answered by the proxy never depends on that.
 */
function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY.headers)) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * A permanent redirect the CDN may answer for a day. Without a Cache-Control
 * every crawler hit on a closed posting's or retired page's address reached
 * Cloud Run. Both tables are fixed per build, and a rollout purges the CDN.
 */
function cachedRedirect(location: URL): NextResponse {
  const response = NextResponse.redirect(location, 301);
  response.headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
  return response;
}

/** As PLATFORM_HOSTS in next.config.mjs, where every engine is told noindex. */
const PLATFORM_HOST = /\.(?:hosted\.app|run\.app)$/u;

const PROTECTED_PATHS = ["/app", "/admin"] as const;

/** /b/{handle}/{project}: one project's room, for its people alone. */
const BUILDER_PROJECT = /^\/b\/[^/]+\/[^/]+\/?$/u;

function isProtectedPath(path: string): boolean {
  return PROTECTED_PATHS.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

// Cookie presence only improves navigation. Every API route verifies the
// identity and resource authority on the server before reading or writing.
function hasAuthCookie(incoming: NextRequest): boolean {
  if (incoming.cookies.get("buffalo-auth")?.value === "1") {
    return true;
  }
  const session = incoming.cookies.get("__session")?.value;
  return Boolean(session && session.length > 20);
}

/** Google is offered the pages in lib/googlePages.ts and no others. */
export function proxy(request: NextRequest): NextResponse {
  const response = answer(request);
  // A header set here replaces next.config.mjs's, so the hosts' own copies of
  // the site keep the stricter rule it gives them.
  const robots = PLATFORM_HOST.test(
    request.headers.get("x-forwarded-host") ?? "",
  )
    ? null
    : googleRobotsTag(request.nextUrl.pathname);
  if (robots && !response.headers.has("location")) {
    response.headers.set("X-Robots-Tag", robots);
  }
  return response;
}

function answer(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  // Dedicated embed handlers construct a resource-specific CSP from the
  // server-owned exact-origin allowlist. Adding the normal DENY header here
  // would override that narrower contract and make every embed unusable.
  if (pathname.startsWith(SECURITY.ownFramingPrefix)) {
    return NextResponse.next();
  }

  // A job or event page's Markdown twin for agents: /jobs/<slug>.md and
  // /events/<id>.md answer from app/md/*. Its own URL, so the CDN never
  // serves Markdown at the HTML address.
  const twin = markdownTwinRoute(pathname);
  if (twin) {
    return applySecurityHeaders(
      NextResponse.rewrite(new URL(twin, request.url)),
    );
  }

  // Retired addresses answer here: a page-level permanentRedirect streams
  // behind the root loading boundary and returns 200, a route handler behind
  // App Hosting sees the container's own address, and framework config
  // redirects are ruled out by assert-launch-surface.mjs. Before the map move,
  // so `/?saved=1` reaches /saved in one hop.
  const retired = retiredAddress(request.nextUrl);
  if (retired) {
    return applySecurityHeaders(
      retired.row.cached
        ? cachedRedirect(retired.location)
        : NextResponse.redirect(retired.location, retired.row.status),
    );
  }

  // The home is the week and the map lives at /map (12/10). A map address
  // made before (a search from results, a shared search) keeps
  // working: `/?q=…` lands on the map's results, query intact.
  const mapMove = mapMoveRedirect(request.nextUrl);
  if (mapMove) {
    return applySecurityHeaders(NextResponse.redirect(mapMove, 308));
  }

  // Plain /jobs is cached; a search or chip is read on /jobs/search behind
  // the same address, and a cleared search lands back on plain /jobs.
  const jobs = jobsRoute(request.nextUrl);
  if (jobs) {
    return applySecurityHeaders(
      jobs.kind === "rewrite"
        ? NextResponse.rewrite(jobs.url)
        : NextResponse.redirect(jobs.url, 307),
    );
  }

  const events = eventsRoute(request.nextUrl);
  if (events) {
    return applySecurityHeaders(
      events.kind === "rewrite"
        ? NextResponse.rewrite(events.url)
        : NextResponse.redirect(events.url, 307),
    );
  }

  // One project's room opens only for its people. Signed out, every project
  // address asks for sign in and comes back, the same for every address, so
  // a link from an email opens the project instead of a 404.
  if (BUILDER_PROJECT.test(pathname) && !hasAuthCookie(request)) {
    return applySecurityHeaders(NextResponse.redirect(signInFor(request)));
  }

  // A closed posting's page is not rebuilt, so its URL would 404. Send it,
  // permanently, to the closest page that still exists (its role, employer,
  // or field). Live postings and the static jobs routes pass through.
  if (pathname.startsWith("/jobs/")) {
    const closest = retiredJobRedirectUrl(
      request.nextUrl,
      retiredJobRedirectTable(),
    );
    if (closest) {
      return applySecurityHeaders(cachedRedirect(closest));
    }
  }

  // Monthly jobs reports moved from /reports/buffalo-jobs-september-2026 to
  // /reports/buffalo-jobs/2026-09. The CSVs keep their names.
  const jobsEdition = legacyJobsEditionPath(pathname);
  if (jobsEdition) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(jobsEdition, request.url), 308),
    );
  }

  if (!isProtectedPath(pathname)) {
    return applySecurityHeaders(NextResponse.next());
  }

  if (hasAuthCookie(request)) {
    return applySecurityHeaders(NextResponse.next());
  }

  return applySecurityHeaders(NextResponse.redirect(signInFor(request)));
}

/** Sign in, then come back to this address with its query. */
function signInFor(request: NextRequest): URL {
  const redirectUrl = new URL("/signin", request.url);
  const { pathname, search } = request.nextUrl;
  redirectUrl.searchParams.set("redirect", `${pathname}${search}`);
  redirectUrl.searchParams.set("source", "middleware");
  return redirectUrl;
}

export const config = {
  matcher: [
    // Match all routes so security headers and auth guards apply
    // consistently, except static assets: a proxy invocation per image, font,
    // or script costs latency and invocations and protects nothing. Dynamic
    // routes with extensions (.ics, .json, .txt, .xml) still match.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|css|js|map|mp4|webm)$).*)",
  ],
};
