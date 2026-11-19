import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { legacyBuildAreaRedirect } from "@/components/public/buildArea";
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
 * `/join` supports explicit collaboration and account handoffs.
 * Public cohort interest starts on the dedicated Open Cohort route.
 */
function isAccountHandoff(request: NextRequest): boolean {
  const token = request.nextUrl.searchParams.get("token");
  if (token) {
    return true;
  }

  if (request.nextUrl.searchParams.get("start") === "account") {
    return true;
  }

  const redirect = request.nextUrl.searchParams.get("redirect");
  return Boolean(redirect?.startsWith("/") && !redirect.startsWith("//"));
}

export function middleware(request: NextRequest) {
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

  // Resolve Project creation before the authenticated layout mounts. Keeping
  // this here avoids competing framework redirects and preserves return context.
  if (pathname === "/app/projects/new") {
    const destination = new URL("/app", request.url);
    destination.search = request.nextUrl.search;
    destination.searchParams.set("new", "1");
    return applySecurityHeaders(NextResponse.redirect(destination, 307));
  }

  if (pathname === "/join" && !isAccountHandoff(request)) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/open-cohort", request.url), 307),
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

  // Asks, exhibits, the science fair and the production record are sections
  // of the Build area now. Their old index URLs land on the matching section,
  // with search and page cursors carried over. Detail pages are unchanged.
  const buildArea = legacyBuildAreaRedirect(request.nextUrl);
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
    const operatorPage = /^\/manage\/(intelligence|actions)\/?$/u.exec(
      pathname,
    );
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
  const PROTECTED_PATHS = ["/app", "/admin"] as const;
  const isProtectedPath = (path: string): boolean =>
    PROTECTED_PATHS.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    );

  // Cookie presence only improves navigation. Every API route verifies the
  // identity and resource authority on the server before reading or writing.
  const hasAuthCookie = (incoming: NextRequest): boolean => {
    if (incoming.cookies.get("buffalo-auth")?.value === "1") {
      return true;
    }
    const session = incoming.cookies.get("__session")?.value;
    return Boolean(session && session.length > 20);
  };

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
    // consistently, except static assets: an edge invocation per image, font,
    // or script costs latency and invocations and protects nothing. Dynamic
    // routes with extensions (.ics, .json, .txt, .xml) still match.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|css|js|map|mp4|webm)$).*)",
  ],
};
