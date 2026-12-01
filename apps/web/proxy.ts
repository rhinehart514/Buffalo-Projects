import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { retiredBuildAreaRedirect } from "@/components/public/asksIndex";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { intelligenceEnabled } from "@/intelligence/policy";
import { retiredJobRedirectUrl } from "@/jobs/retiredJobRedirects";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";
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
 * `/join` supports explicit collaboration and account handoffs. A bare visit
 * has nothing to hand off, so it goes to sign-in.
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

// Retired or merged pages and where each now lives. Prefix entries also take
// every address under them.
const MERGED_PAGES: readonly (readonly [string, string])[] = [
  // Account creation and sign-in are one email door. An organization claim
  // keeps its destination in ?redirect=.
  ["/signup", "/signin"],
  ["/cohorts", WEEKLY_COHORT_NIGHT.path],
  ["/cohorts/october-13/open-house", WEEKLY_COHORT_NIGHT.path],
  ["/open-cohort", WEEKLY_COHORT_NIGHT.path],
  ["/cohorts/interest", `${WEEKLY_COHORT_NIGHT.path}#updates`],
  ["/spaces/469-franklin", WEEKLY_COHORT_NIGHT.path],
  ["/spaces/register", "/organizations/add"],
  ["/spaces", WEEKLY_COHORT_NIGHT.path],
  ["/early-access", "/organizations/add"],
  ["/reports", "/data/jobs#reports"],
  ["/methodology/jobs-and-events", "/data/jobs#method"],
  ["/chatgpt", "/developers#chatgpt"],
  ["/guides/wny-ai-resources", "/guides/learn-ai-buffalo"],
  ["/admin/actions", "/admin"],
];
const MERGED_PREFIXES: readonly (readonly [string, string])[] = [
  // Opportunity to Action was retired on November 29, 2026.
  ["/start", "/"],
  // The vision page and its folders, formerly Build Season, live on About.
  ["/vision", "/about#building"],
  ["/build-season", "/about#building"],
];

// An Organization's corrections page is the "Something wrong?" section of its page.
const ORGANIZATION_CORRECTIONS = /^\/organizations\/([^/]+)\/corrections$/u;

function mergedPageDestination(url: URL): URL | null {
  const path = url.pathname.replace(/(.)\/$/u, "$1");
  const exact = MERGED_PAGES.find(([from]) => from === path)?.[1];
  const prefixed = MERGED_PREFIXES.find(
    ([from]) => path === from || path.startsWith(`${from}/`),
  )?.[1];
  const correction = ORGANIZATION_CORRECTIONS.exec(path)?.[1];
  const destination =
    exact ??
    prefixed ??
    (correction ? `/organizations/${correction}#corrections` : undefined);
  if (!destination) {
    return null;
  }
  const next = new URL(destination, url);
  // The old query (a campaign tag, a sign-in destination) travels along.
  for (const [key, value] of url.searchParams) {
    next.searchParams.append(key, value);
  }
  return next;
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

  // Old /app addresses (New project, Projects, People, the old profile
  // pages) answer before the authenticated layout mounts, query intact.
  const legacyApp = legacyAppRedirect(request.nextUrl);
  if (legacyApp) {
    return applySecurityHeaders(
      NextResponse.redirect(legacyApp.location, legacyApp.status),
    );
  }

  if (pathname === "/join" && !isAccountHandoff(request)) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/signin", request.url), 308),
    );
  }

  // Pages folded into another page answer 308 to their new home here: a
  // page-level permanentRedirect streams behind the loading boundary and
  // returns 200, and framework config redirects are reserved against
  // legacy-route sprawl by assert-launch-surface.mjs.
  const merged = mergedPageDestination(request.nextUrl);
  if (merged) {
    return applySecurityHeaders(NextResponse.redirect(merged, 308));
  }

  // Chat and discovery search exist only while BUFFALO_INTELLIGENCE_ENABLED is
  // on. Their pages call notFound() behind the root loading boundary, which
  // streams a 200, so answer the real 404 here before the page mounts.
  if (
    (pathname === "/chat" ||
      pathname === "/intelligence" ||
      pathname.startsWith("/intelligence/")) &&
    !intelligenceEnabled()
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

  // The /manage workspace was retired on November 15, 2026 (ADR 0006). Its two
  // operator pages moved under /admin; everything else lands on the team page.
  if (pathname === "/manage" || pathname.startsWith("/manage/")) {
    const operatorPage = MANAGE_OPERATOR_PAGE.exec(pathname);
    // The actions page retired with Opportunity to Action; admin is its home.
    const operatorPath = operatorPage
      ? operatorPage[1] === "actions"
        ? "/admin"
        : `/admin/${operatorPage[1]}`
      : "/app/team";
    const destination = new URL(operatorPath, request.url);
    return applySecurityHeaders(NextResponse.redirect(destination, 308));
  }

  // Directory forms and app submissions ask for the short policy addresses.
  if (pathname === "/terms" || pathname === "/privacy") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/legal${pathname}`, request.url), 308),
    );
  }

  // The map's old Cohorts panel (/?cohorts) lands on the page for Tuesday
  // nights.
  if (pathname === "/" && request.nextUrl.searchParams.has("cohorts")) {
    return applySecurityHeaders(
      NextResponse.redirect(
        new URL(WEEKLY_COHORT_NIGHT.path, request.url),
        308,
      ),
    );
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE
  // ============================================
  if (!isProtectedPath(pathname)) {
    return applySecurityHeaders(NextResponse.next());
  }

  if (hasAuthCookie(request)) {
    // The operator page calls notFound() behind the signed-in loading
    // boundary, which streams a 200; answer the real 404 here.
    if (
      /^\/admin\/intelligence\/?$/u.test(pathname) &&
      !intelligenceEnabled()
    ) {
      return applySecurityHeaders(
        NextResponse.rewrite(new URL("/_not-found", request.url), {
          status: 404,
        }),
      );
    }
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
