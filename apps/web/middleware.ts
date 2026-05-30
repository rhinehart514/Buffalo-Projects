import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  ACCESS_GATE_COOKIE,
  ACCESS_GATE_UNLOCK_PATH,
  isAccessGateActive,
  isAccessGatedPath,
  isValidAccessCode,
} from "@/lib/accessGate";

// ============================================
// SECURITY HEADERS
// ============================================
const SECURITY_HEADERS = {
  // Prevent clickjacking attacks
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

// ============================================
// MAINTENANCE MODE - REDIRECT ALL TRAFFIC
// ============================================
const COMING_SOON_MODE = process.env.COMING_SOON_MODE === "true";

const STATIC_FILE_PATTERN =
  /\.(png|jpg|jpeg|gif|svg|ico|webp|css|js|txt|json|xml|webmanifest)$/i;

const COMING_SOON_PASS_THROUGH_PREFIXES = [
  "/_next",
  "/api",
  "/favicon",
  "/icons",
  "/.well-known",
  "/agents",
  "/app",
  "/b",
  "/cli/login",
  "/developers",
  "/invite",
  "/join",
  "/legal",
  "/linkedin-complete",
  "/mentors",
  "/offline",
  "/signin",
  "/signup",
  "/vouch",
] as const;

function isPathOrChild(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isComingSoonPassThroughPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    STATIC_FILE_PATTERN.test(pathname) ||
    COMING_SOON_PASS_THROUGH_PREFIXES.some((prefix) =>
      isPathOrChild(pathname, prefix),
    )
  );
}

/**
 * Apply security headers to response
 */
function applySecurityHeaders(response: NextResponse): NextResponse {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // In maintenance mode, keep the real launch surface available instead of
  // redirecting every landing CTA back to the home page.
  if (COMING_SOON_MODE) {
    if (!isComingSoonPassThroughPath(pathname)) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/", request.url)),
      );
    }
  }

  // ============================================
  // SOFT-LAUNCH ACCESS GATE - code required until Monday
  // ============================================
  // Temporary: product-entry routes need a shared code until 2026-06-01.
  // Self-lifts after that instant (see src/lib/accessGate.ts). Public proof
  // pages and the landing page stay open so already-shared links keep working.
  if (isAccessGateActive() && isAccessGatedPath(pathname)) {
    const gateCookie = request.cookies.get(ACCESS_GATE_COOKIE)?.value;
    if (!isValidAccessCode(gateCookie)) {
      const unlockUrl = new URL(ACCESS_GATE_UNLOCK_PATH, request.url);
      unlockUrl.searchParams.set(
        "redirect",
        `${pathname}${request.nextUrl.search}`,
      );
      return applySecurityHeaders(NextResponse.redirect(unlockUrl));
    }
  }

  // ============================================
  // URL REDIRECTS - Legacy routes → Clean unified IA
  // ============================================

  // Apply → Signup (Phase 3 — no application process, direct sign-up)
  if (pathname === "/apply") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/signup", request.url), 301),
    );
  }

  // Legacy public information architecture → current proof-first pages
  if (pathname === "/curriculum" || pathname === "/program") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/how-it-works", request.url), 301),
    );
  }

  if (pathname === "/builders") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/", request.url), 301),
    );
  }

  if (pathname === "/mentor") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/join", request.url), 301),
    );
  }

  // Legacy profile route -> canonical /app hub
  if (pathname === "/profile") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  if (pathname === "/opportunities" || pathname.startsWith("/opportunities/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  if (pathname === "/cohorts" || pathname.startsWith("/cohorts/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  if (
    pathname === "/operator" ||
    pathname.startsWith("/operator/") ||
    pathname === "/pod" ||
    pathname.startsWith("/pod/")
  ) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  const legacyAppRedirects: Record<string, string> = {
    "/dashboard": "/app",
    "/dashboard/log": "/app",
    "/dashboard/coach": "/app",
    "/dashboard/profile": "/app/settings",
    "/dashboard/settings": "/app/settings",
    "/dashboard/integrations": "/app/settings",
    "/dashboard/evidence": "/app/settings",
    "/dashboard/opportunities": "/app",
    "/dashboard/analytics": "/app",
    "/dashboard/cohort": "/app",
    "/app/log": "/app",
    "/app/profile": "/app/settings",
    "/app/project": "/app",
    "/app/projects": "/app",
    "/app/sources": "/app/settings",
    "/app/use": "/app",
    "/app/signals": "/app",
    "/app/integrations": "/app/settings",
    "/app/opportunities": "/app",
    "/app/analytics": "/app",
    "/app/cohort": "/app",
  };

  const legacyDestination = legacyAppRedirects[pathname];
  if (legacyDestination) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(legacyDestination, request.url), 301),
    );
  }

  if (pathname === "/dashboard/projects") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  if (pathname === "/dashboard/projects/new") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app/projects/new", request.url), 301),
    );
  }

  if (pathname.startsWith("/dashboard/projects/")) {
    const projectPath = pathname.replace(/^\/dashboard\/projects/, "");
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/app${projectPath}`, request.url), 301),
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
        NextResponse.redirect(new URL(`/app/${projectId}`, request.url), 301),
      );
    }
  }

  if (pathname.startsWith("/dashboard/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  // Legacy public gallery → App
  if (pathname === "/gallery" || pathname.startsWith("/gallery/")) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  // Legacy projects list → App projects
  if (pathname === "/projects") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  // Legacy creation routes -> existing project routes
  if (
    pathname === "/workspace" ||
    pathname === "/showcase" ||
    pathname === "/project"
  ) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  if (pathname === "/workspace/new" || pathname === "/showcase/new") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app/projects/new", request.url), 301),
    );
  }

  if (pathname.startsWith("/workspace/")) {
    const code = pathname.split("/")[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 301),
      );
    }
  }

  if (pathname.startsWith("/showcase/")) {
    const code = pathname.split("/")[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 301),
      );
    }
  }

  if (pathname === "/project/new") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app/projects/new", request.url), 301),
    );
  }

  if (pathname.startsWith("/project/")) {
    const parts = pathname.split("/");
    const code = parts[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/app/${code}`, request.url), 301),
      );
    }
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE
  // ============================================
  const PROTECTED_PATHS = [
    "/app", // Canonical authenticated hub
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

  // Allow access to locally created projects when present in cookie
  // Cookie is managed by LocalWorkspaceService on the client
  // Format: bp_local_projects=BUF-ABCD|BUF-EFGH
  try {
    if (pathname.startsWith("/project/")) {
      const parts = pathname.split("/");
      const code = parts[2] || "";
      // Validate project code format to prevent injection attacks
      if (code && /^(BUF-[A-Z0-9]{4,8})$/.test(code)) {
        const cookieValue =
          request.cookies.get("bp_local_projects")?.value || "";
        // Sanitize cookie value to prevent injection
        const codes = cookieValue
          .split("|")
          .map((s) => s.trim())
          .filter((s) => /^BUF-[A-Z0-9]{4,8}$/.test(s)); // Validate each code
        if (codes.includes(code)) {
          return applySecurityHeaders(NextResponse.next());
        }
      }
    }
  } catch {
    // fallthrough to redirect on any error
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
    // Match all routes when in coming soon mode
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
