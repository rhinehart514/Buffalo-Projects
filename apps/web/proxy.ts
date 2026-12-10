import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { retiredBuildAreaRedirect } from "@/components/public/retiredBuildArea";
import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
import { authReturnPath } from "@/lib/authReturnPath";
import { isResourceAccessRedirect } from "@/lib/resourceAccessRedirect";
import { retiredNounRedirect } from "@/lib/retiredNounRedirects";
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

  // Nothing about a builder is public, so the builders door is Your
  // projects: it takes an idea or an address, signed out or in.
  if (pathname === "/builders" || pathname === "/builders/") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/projects", request.url), 307),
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
    return applySecurityHeaders(NextResponse.redirect(retiredNoun, 301));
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
    // Opportunity outcomes (/manage/actions) retired on 11/29; it opens admin.
    const operatorPage = MANAGE_OPERATOR_PAGE.exec(pathname)?.[1];
    const destination = new URL(
      operatorPage === "intelligence"
        ? "/admin/intelligence"
        : operatorPage
          ? "/admin"
          : "/app",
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
