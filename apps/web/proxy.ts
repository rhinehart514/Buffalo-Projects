import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { retiredBuildAreaRedirect } from "@/components/public/retiredBuildArea";
import { jobsRoute } from "@/jobs/jobsAddress";
import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { authReturnPath } from "@/lib/authReturnPath";
import { foldedPageRedirect } from "@/lib/foldedPageRedirects";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import { retiredNounRedirect } from "@/lib/retiredNounRedirects";
import { mapMoveRedirect } from "@/map/mapMove";
import { legacyAppRedirect } from "@/profile/legacyAppPaths";
import { legacyJobsEditionPath } from "@/reports/jobsEditionPaths";

// ============================================
// SECURITY HEADERS
// ============================================
const SECURITY_HEADERS = {
  "X-Frame-Options": "DENY",
  // Prevent MIME type sniffing
  "X-Content-Type-Options": "nosniff",
  // No X-XSS-Protection: browsers removed the XSS auditor, and the header
  // could itself be abused for cross-site leaks. CSP covers script injection.
  // Referrer policy for privacy
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Permissions policy
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

/**
 * Apply security headers to response
 */
function applySecurityHeaders(response: NextResponse): NextResponse {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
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

/**
 * There is no separate sign-up any more: GitHub or an email link on /signin
 * makes the account. /beta, /join and /signup go to /projects for good. An
 * Organization claim that started on /signup signs in on /signin instead,
 * where it gets an account without a Builder.
 */
function builderDoorRedirect(request: NextRequest): URL | null {
  const pathname = request.nextUrl.pathname.replace(/\/+$/u, "");
  if (pathname !== "/beta" && pathname !== "/join" && pathname !== "/signup") {
    return null;
  }
  const returnTo = authReturnPath(request.nextUrl.searchParams.get("redirect"));
  if (
    pathname === "/signup" &&
    returnTo &&
    isResourceAccessRedirect(returnTo)
  ) {
    const signIn = new URL("/signin", request.url);
    signIn.searchParams.set("redirect", returnTo);
    return signIn;
  }
  return new URL("/projects", request.url);
}

const PROTECTED_PATHS = ["/app", "/admin"] as const;

/** /b/{handle}: a builder's page, which is Your projects now. */
const BUILDER_PAGE = /^\/b\/[^/]+\/?$/u;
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

const MANAGE_OPERATOR_PAGE = /^\/manage\/(intelligence|actions)\/?$/u;

// ============================================
// HOLDING PAGE (temporary, 12/17)
// ============================================
// While Day 1 of shipping is in progress, every page answers this one page.
// Agents and data stay up: the API, MCP, OAuth, schemas and any address with
// a file extension (feeds, calendars, CSVs, sitemap, robots, llms.txt) pass
// through, so the daily refresh and signed-in agents keep working. 503 with
// Retry-After tells crawlers it is temporary. Set to false to reopen.
const HOLDING = true;

const HOLDING_PASS_THROUGH =
  /^\/(?:api|mcp|oauth|schemas|cli|\.well-known|_next)(?:\/|$)|\.[a-z0-9]+$/iu;

const HOLDING_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Buffalo Projects: Day 1 of shipping is in progress</title>
<style>
  html,body{height:100%;margin:0}
  body{display:grid;place-items:center;background:#fff;color:#09090B;
    font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
    -webkit-font-smoothing:antialiased;padding:24px;box-sizing:border-box}
  main{max-width:560px;text-align:center}
  p{margin:0}
  .name{font-size:13px;letter-spacing:.02em;color:#6A6A73;margin-bottom:20px}
  h1{font-size:clamp(28px,5vw,40px);line-height:1.15;font-weight:600;
    letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}
  .soon{font-size:17px;color:#52525B}
  .dot{display:inline-block;width:8px;height:8px;border-radius:50%;
    background:#0A84FF;margin-right:8px;vertical-align:middle}
  @media (prefers-reduced-motion:no-preference){
    .dot{animation:pulse 1.6s ease-in-out infinite}
    @keyframes pulse{50%{opacity:.35}}
  }
</style>
</head>
<body>
<main>
  <p class="name"><span class="dot" aria-hidden="true"></span>Buffalo Projects</p>
  <h1>Day 1 of shipping is in progress</h1>
  <p class="soon">See you soon.</p>
</main>
</body>
</html>`;

function holdingPage(pathname: string): NextResponse | null {
  if (!HOLDING || HOLDING_PASS_THROUGH.test(pathname)) {
    return null;
  }
  return applySecurityHeaders(
    new NextResponse(HOLDING_HTML, {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "3600",
      },
    }),
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Dedicated embed handlers construct a resource-specific CSP from the
  // server-owned exact-origin allowlist. Adding the normal DENY header here
  // would override that narrower contract and make every embed unusable.
  if (pathname.startsWith("/embed/")) {
    return NextResponse.next();
  }

  // ============================================
  // CURRENT PRODUCT ENTRY ROUTES
  // ============================================

  // The home is the week and the map lives at /map (12/10). A map address
  // made before (a search from results, a shared search, Saved) keeps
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

  // Old /app addresses (New project, Projects, People, the old profile
  // pages) answer before the authenticated layout mounts, query intact.
  const legacyApp = legacyAppRedirect(request.nextUrl);
  if (legacyApp) {
    return applySecurityHeaders(
      NextResponse.redirect(legacyApp.location, legacyApp.status),
    );
  }

  const door = builderDoorRedirect(request);
  if (door) {
    return applySecurityHeaders(NextResponse.redirect(door, 308));
  }

  // Nothing about a builder is public, so the builders door is Your
  // projects: it takes an idea or an address, signed out or in.
  if (pathname === "/builders" || pathname === "/builders/") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/projects", request.url), 307),
    );
  }

  // A builder's own page is Your projects, so /b/{handle} goes there for
  // everyone, whoever's handle it names: the answer is the same for every
  // handle, so it says nothing about who exists.
  if (BUILDER_PAGE.test(pathname)) {
    const projects = new URL("/projects", request.url);
    projects.search = request.nextUrl.search;
    return applySecurityHeaders(NextResponse.redirect(projects, 307));
  }

  // One project's room opens only for its people. Signed out, every project
  // address asks for sign in and comes back, the same for every address, so
  // a link from an email opens the project instead of a 404.
  if (BUILDER_PROJECT.test(pathname) && !hasAuthCookie(request)) {
    return applySecurityHeaders(NextResponse.redirect(signInFor(request)));
  }

  // Saved is the map showing only what you saved; /saved typed by hand
  // lands there.
  if (pathname === "/saved" || pathname === "/saved/") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/map?saved=1", request.url), 307),
    );
  }

  // The page that sold the project import folded into Your projects.
  if (pathname === "/grid" || pathname === "/grid/") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/projects", request.url), 308),
    );
  }

  // Cohorts and Spaces left the public site on December 7, 2026: the weekly
  // night is Tuesday nights, and places are Organizations. Old links answer
  // 301 here: a page-level permanentRedirect streams behind the root loading
  // boundary and returns 200, and framework config redirects are reserved
  // against legacy-route sprawl by assert-launch-surface.mjs.
  const retiredNoun = retiredNounRedirect(request.nextUrl);
  if (retiredNoun) {
    return applySecurityHeaders(cachedRedirect(retiredNoun));
  }

  // Pages folded into another page on December 10, 2026 (the week's views,
  // /check, /field) answer 301 here for the same reason.
  const folded = foldedPageRedirect(request.nextUrl);
  if (folded) {
    return applySecurityHeaders(NextResponse.redirect(folded, 301));
  }

  // A closed posting's page is not rebuilt, so its URL would 404. Send it,
  // permanently, to the closest page that still exists (its role, employer,
  // or field). Live postings and the static jobs routes pass through.
  if (pathname.startsWith("/jobs/")) {
    const retired = retiredJobRedirectUrl(
      request.nextUrl,
      retiredJobRedirectTable(),
    );
    if (retired) {
      return applySecurityHeaders(cachedRedirect(retired));
    }
  }

  // Asks were cut. /asks and each old ask's page land on Your projects.
  // Here, not in a route: a route handler behind App Hosting sees the
  // container's own address, so its redirect pointed at 0.0.0.0:8080.
  if (pathname === "/asks" || pathname.startsWith("/asks/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/projects", request.url), 308),
    );
  }

  // The Build area (ship log, exhibits, the science fair, production) is off
  // the public site. Its addresses land on Your projects.
  const buildArea = retiredBuildAreaRedirect(request.nextUrl);
  if (buildArea) {
    return applySecurityHeaders(NextResponse.redirect(buildArea, 308));
  }

  // Monthly jobs reports moved from /reports/buffalo-jobs-september-2026 to
  // /reports/buffalo-jobs/2026-09. The CSVs keep their names.
  const jobsEdition = legacyJobsEditionPath(pathname);
  if (jobsEdition) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(jobsEdition, request.url), 308),
    );
  }

  // Build Season became the vision page; its address and each folder's
  // address move with it, query intact.
  if (pathname === "/build-season" || pathname.startsWith("/build-season/")) {
    const vision = request.nextUrl.clone();
    vision.pathname = pathname.replace(/^\/build-season/u, "/vision");
    return applySecurityHeaders(NextResponse.redirect(vision, 308));
  }

  // The /manage workspace was retired on November 15, 2026 (ADR 0006). Its
  // operator pages land in /admin; everything else lands on /app.
  if (pathname === "/manage" || pathname.startsWith("/manage/")) {
    // Opportunity outcomes (/manage/actions) retired on 11/29 and
    // intelligence on 12/11; both open admin.
    const destination = new URL(
      MANAGE_OPERATOR_PAGE.test(pathname) ? "/admin" : "/app",
      request.url,
    );
    return applySecurityHeaders(NextResponse.redirect(destination, 308));
  }

  // The open data lives at /data/jobs; /data is the address people type.
  if (pathname === "/data" || pathname === "/data/") {
    const data = request.nextUrl.clone();
    data.pathname = "/data/jobs";
    return applySecurityHeaders(NextResponse.redirect(data, 308));
  }

  // Directory forms and app submissions ask for the short policy addresses.
  if (pathname === "/terms" || pathname === "/privacy") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/legal${pathname}`, request.url), 308),
    );
  }

  // Old addresses above still move; wherever they land is the holding page.
  const holding = holdingPage(pathname);
  if (holding) {
    return holding;
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE
  // ============================================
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
