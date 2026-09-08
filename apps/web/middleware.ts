import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// ============================================
// SECURITY HEADERS
// ============================================
const SECURITY_HEADERS = {
  "X-Frame-Options": "DENY",
  // Prevent MIME type sniffing
  "X-Content-Type-Options": "nosniff",
  // Enable XSS protection (legacy browsers)
  "X-XSS-Protection": "1; mode=block",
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
 * Temporary compatibility redirects live in one layer so framework redirects
 * cannot disagree with middleware or point at retired route families.
 */
const LEGACY_EXACT_REDIRECTS: Readonly<Record<string, string>> = {
  "/apply": "/open-cohort",
  "/cohort": "/open-cohort",
  "/employer": "/",
  "/university": "/",
  "/curriculum": "/open-cohort",
  "/program": "/open-cohort",
  "/programs": "/open-cohort",
  "/builders": "/",
  "/mentor": "/",
  "/mentors": "/open-cohort",
  "/how-it-works": "/open-cohort",
  "/agents": "/",
  "/profile": "/app",
  "/operator": "/app",
  "/pod": "/app",
  "/dashboard": "/app",
  "/discover/dashboard": "/app",
  "/discover/dashboard/settings": "/app/settings",
  "/dashboard/log": "/app",
  "/dashboard/coach": "/app",
  "/dashboard/profile": "/app/settings",
  "/dashboard/settings": "/app/settings",
  "/dashboard/integrations": "/app/settings",
  "/dashboard/evidence": "/app/settings",
  "/dashboard/opportunities": "/app",
  "/dashboard/analytics": "/app",
  "/dashboard/cohort": "/app",
  "/dashboard/projects": "/app",
  "/dashboard/projects/new": "/app/projects/new",
  "/app/log": "/app",
  "/app/project": "/app",
  "/app/projects": "/app",
  "/app/sources": "/app/settings",
  "/app/use": "/app",
  "/app/signals": "/app",
  "/app/integrations": "/app/settings",
  "/app/opportunities": "/app",
  "/app/analytics": "/app",
  "/app/cohort": "/app",
  "/gallery": "/app",
  "/projects": "/app",
  "/workspace": "/app",
  "/showcase": "/app",
  "/project": "/app",
  "/workspace/new": "/app/projects/new",
  "/showcase/new": "/app/projects/new",
  "/project/new": "/app/projects/new",
  "/home": "/",
};

const LEGACY_PERMANENT_REDIRECTS: Readonly<Record<string, string>> = {
  "/targets": "/jobs",
};

const LEGACY_APP_PREFIXES = ["/operator/", "/pod/"] as const;
const PARKED_APP_PREFIXES = ["/opportunities"] as const;

function legacyManagedResourceDestination(pathname: string): string | null {
  const match = /^\/manage\/(organization|space|cohort)\/([^/]+)$/.exec(
    pathname,
  );
  if (!match?.[2]) {
    return null;
  }

  switch (match[1]) {
    case "organization":
      return `/manage/organizations/${match[2]}`;
    case "space":
      return `/manage/spaces/${match[2]}`;
    case "cohort":
      return `/manage/cohorts/${match[2]}`;
    default:
      return null;
  }
}

/**
 * `/join` is retained only for legacy collaboration and account handoffs.
 * Public cohort interest starts on the dedicated Open Cohort route.
 */
function isLegacyJoinHandoff(request: NextRequest): boolean {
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
  // URL REDIRECTS - Legacy routes → Clean unified IA
  // ============================================

  // Resolve Project creation before the authenticated layout mounts. Keeping
  // this here avoids competing framework redirects and preserves return context.
  if (pathname === "/app/projects/new") {
    const destination = new URL("/app", request.url);
    destination.search = request.nextUrl.search;
    destination.searchParams.set("new", "1");
    return applySecurityHeaders(NextResponse.redirect(destination, 307));
  }

  if (pathname === "/join" && !isLegacyJoinHandoff(request)) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/open-cohort", request.url), 307),
    );
  }

  const permanentLegacyDestination = LEGACY_PERMANENT_REDIRECTS[pathname];
  if (permanentLegacyDestination) {
    return applySecurityHeaders(
      NextResponse.redirect(
        new URL(permanentLegacyDestination, request.url),
        308,
      ),
    );
  }

  const legacyDestination = LEGACY_EXACT_REDIRECTS[pathname];
  if (legacyDestination) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(legacyDestination, request.url), 307),
    );
  }

  const managedResourceDestination = legacyManagedResourceDestination(pathname);
  if (managedResourceDestination) {
    const redirectUrl = new URL(managedResourceDestination, request.url);
    redirectUrl.search = request.nextUrl.search;
    return applySecurityHeaders(NextResponse.redirect(redirectUrl, 307));
  }

  if (LEGACY_APP_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 307),
    );
  }

  if (
    PARKED_APP_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 307),
    );
  }

  if (pathname === "/cohorts") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/open-cohort", request.url), 307),
    );
  }

  if (pathname.startsWith("/programs/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/open-cohort", request.url), 307),
    );
  }

  if (pathname.startsWith("/dashboard/projects/")) {
    const projectPath = pathname.replace(/^\/dashboard\/projects/, "");
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/app${projectPath}`, request.url), 307),
    );
  }

  if (pathname.startsWith("/app/projects/")) {
    const projectPath = pathname.replace(/^\/app\/projects/, "");
    if (projectPath === "/new" || projectPath.startsWith("/new/")) {
      return applySecurityHeaders(NextResponse.next());
    }
    const [projectId] = projectPath.split("/").filter(Boolean);
    if (projectId) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${projectId}`, request.url), 307),
      );
    }
  }

  if (pathname.startsWith("/dashboard/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 307),
    );
  }

  if (pathname.startsWith("/gallery/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 307),
    );
  }

  if (pathname.startsWith("/workspace/")) {
    const code = pathname.split("/")[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 307),
      );
    }
  }

  if (pathname.startsWith("/showcase/")) {
    const code = pathname.split("/")[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 307),
      );
    }
  }

  if (pathname === "/project/new") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app/projects/new", request.url), 307),
    );
  }

  if (pathname.startsWith("/project/")) {
    const parts = pathname.split("/");
    const code = parts[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 307),
      );
    }
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE
  // ============================================
  const PROTECTED_PATHS = [
    "/app", // Canonical authenticated hub
    "/manage", // Resource-scoped Organization, Space, and Cohort management
    "/workspace", // Builder workspace
    "/showcase", // Creation flow + legacy redirects
    "/project", // Legacy redirects only
    "/admin", // Admin surface
    "/edit", // Legacy edit routes
  ] as const;

  // Standard Firebase auth cookie (preferred)
  const PRIMARY_AUTH_COOKIE = "__session";
  // Presence-based session cookie set on sign-in (no token validation needed)
  const SESSION_COOKIE = "buffalo-auth";
  // Legacy cookies for backward compatibility (to be phased out)
  const LEGACY_AUTH_COOKIES = ["buffalo-auth-token"];

  // Auth guard enabled — sign-in/register/join flows set the buffalo-auth cookie.
  // This is a UX guard only; Firestore security rules are the real auth boundary.
  const guardEnabled = true;

  const isProtectedPath = (pathname: string): boolean => {
    return PROTECTED_PATHS.some((prefix) => pathname.startsWith(prefix));
  };

  /**
   * Check for valid authentication cookie
   *
   * SECURITY NOTE: This only checks cookie existence and basic format.
   * Full JWT verification is handled by Firebase Admin SDK in API routes.
   * Firestore security rules provide the actual authorization layer.
   *
   * This middleware serves as:
   * 1. User experience improvement (redirect to signin)
   * 2. First line of defense (prevents trivial bypasses)
   * 3. Not a security boundary (Firestore rules are)
   */
  const hasAuthCookie = (request: NextRequest): boolean => {
    // Check presence-based session cookie (set on sign-in, value is "1")
    const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
    if (sessionCookie) {
      return true;
    }

    // Check primary Firebase session cookie
    const primaryCookie = request.cookies.get(PRIMARY_AUTH_COOKIE)?.value;
    if (primaryCookie && primaryCookie.length > 20) {
      return true;
    }

    // Fall back to legacy cookies for backward compatibility
    for (const name of LEGACY_AUTH_COOKIES) {
      const value = request.cookies.get(name)?.value;
      if (value && value.length > 20) {
        return true;
      }
    }

    return false;
  };

  if (!guardEnabled) {
    return applySecurityHeaders(NextResponse.next());
  }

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
    // Match all routes so legacy redirects and auth guards apply consistently.
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
