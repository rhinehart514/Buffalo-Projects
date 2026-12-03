import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  ASKS_PARAMS,
  asksHref,
  retiredBuildAreaRedirect,
} from "@/components/public/asksIndex";
import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { authReturnPath } from "@/lib/authReturnPath";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import { legacyAppRedirect } from "@/profile/legacyAppPaths";
import { readAsksParams } from "@/projectAsks/indexParams";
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
 * The one door for a new builder is /beta. /join and /signup send people
 * there for good, carrying where they were going (`redirect`) and a room code
 * (`code`). A collaboration invite (/join?token=) still sets its password on
 * /join, and an Organization claim still signs up on /signup without a Builder.
 */
function builderDoorRedirect(request: NextRequest): URL | null {
  const { pathname, searchParams } = request.nextUrl;
  const join = pathname === "/join" && !searchParams.get("token");
  const signup =
    pathname === "/signup" &&
    !isResourceAccessRedirect(authReturnPath(searchParams.get("redirect")));
  if (!join && !signup) {
    return null;
  }
  const beta = new URL("/beta", request.url);
  // Only a same-site path survives; "/\\example.com" and the like are dropped.
  const returnTo = authReturnPath(searchParams.get("redirect"));
  if (returnTo) {
    beta.searchParams.set("redirect", returnTo);
  }
  const code = searchParams.get("code");
  if (code) {
    beta.searchParams.set("code", code);
  }
  return beta;
}

const PROTECTED_PATHS = ["/app", "/admin"] as const;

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

  // The page that sold the project import folded into /builders. Shared
  // views at /grid/[token] stay where they are.
  if (pathname === "/grid" || pathname === "/grid/") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/builders", request.url), 308),
    );
  }

  // The October 13 open house has passed; its links land on the weekly night.
  // Answer 308 here: a page-level permanentRedirect streams behind the root
  // loading boundary and returns 200, and framework config redirects are
  // reserved against legacy-route sprawl by assert-launch-surface.mjs.
  if (pathname === "/cohorts/october-13/open-house") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/cohorts/october-13", request.url), 308),
    );
  }

  // Chat and discovery search exist only while BUFFALO_INTELLIGENCE_ENABLED is
  // on. Their pages call notFound() behind the root loading boundary, which
  // streams a 200, so answer the real 404 here before the page mounts.
  if (
    (pathname === "/chat" ||
      pathname === "/intelligence" ||
      pathname.startsWith("/intelligence/")) &&
    process.env["BUFFALO_INTELLIGENCE_ENABLED"] !== "1"
  ) {
    return applySecurityHeaders(
      NextResponse.rewrite(new URL("/_not-found", request.url), {
        status: 404,
      }),
    );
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
      return applySecurityHeaders(NextResponse.redirect(retired, 301));
    }
  }

  // Open asks are a view of /builders. /asks keeps working with a 308,
  // carrying its search and page cursor; each ask's page stays at /asks/[id].
  // Here, not in a route: a route handler behind App Hosting sees the
  // container's own address, so its redirect pointed at 0.0.0.0:8080.
  if (pathname === "/asks") {
    const search = request.nextUrl.searchParams;
    const params = readAsksParams({
      [ASKS_PARAMS.query]: search.get(ASKS_PARAMS.query) ?? undefined,
      [ASKS_PARAMS.cursor]: search.get(ASKS_PARAMS.cursor) ?? undefined,
    });
    return applySecurityHeaders(
      NextResponse.redirect(new URL(asksHref(params), request.url), 308),
    );
  }

  // The Build area (ship log, exhibits, the science fair, production) is off
  // the public site. Its addresses land on the asks index, with the old
  // hub's ask search and cursor carried over.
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

  // The /manage workspace was retired on November 15, 2026 (ADR 0006). Its two
  // operator pages moved under /admin; everything else lands on the team page.
  if (pathname === "/manage" || pathname.startsWith("/manage/")) {
    const operatorPage = MANAGE_OPERATOR_PAGE.exec(pathname);
    const destination = new URL(
      operatorPage ? `/admin/${operatorPage[1]}` : "/app/team",
      request.url,
    );
    return applySecurityHeaders(NextResponse.redirect(destination, 308));
  }

  // Directory forms and app submissions ask for the short policy addresses.
  if (pathname === "/terms" || pathname === "/privacy") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/legal${pathname}`, request.url), 308),
    );
  }

  if (pathname === "/cohorts") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/?cohorts=1", request.url), 307),
    );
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

  // Redirect to signin with original path for post-auth redirect
  const redirectUrl = new URL("/signin", request.url);
  const originalPath = `${pathname}${request.nextUrl.search}`;
  redirectUrl.searchParams.set("redirect", originalPath);
  redirectUrl.searchParams.set("source", "middleware");

  return applySecurityHeaders(NextResponse.redirect(redirectUrl));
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
