import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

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
// COMING SOON MODE - REDIRECT ALL TRAFFIC
// ============================================
const COMING_SOON_MODE = process.env.COMING_SOON_MODE === "true";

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

  // In coming soon mode, redirect everything except the coming-soon page itself
  if (COMING_SOON_MODE) {
    // Allow access to the coming-soon page and static assets
    if (
      pathname === "/coming-soon" ||
      pathname.startsWith("/_next") ||
      pathname.startsWith("/api") ||
      pathname.startsWith("/favicon") ||
      pathname.match(/\.(png|jpg|jpeg|gif|svg|ico|webp|css|js)$/)
    ) {
      return applySecurityHeaders(NextResponse.next());
    }

    // Redirect everything else to coming-soon
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/coming-soon", request.url)),
    );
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
      NextResponse.redirect(new URL("/example", request.url), 301),
    );
  }

  if (pathname === "/mentor") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/join", request.url), 301),
    );
  }

  // Legacy dashboard → Canonical /app hub
  if (pathname === "/dashboard" || pathname === "/profile") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app", request.url), 301),
    );
  }

  // Legacy dashboard sub-routes → /app equivalents
  if (pathname.startsWith("/dashboard/")) {
    const subPath = pathname.replace("/dashboard", "/app");
    return applySecurityHeaders(
      NextResponse.redirect(new URL(subPath, request.url), 301),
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
      NextResponse.redirect(new URL("/app/projects", request.url), 301),
    );
  }

  // Legacy creation routes → existing dashboard project routes
  if (
    pathname === "/workspace" ||
    pathname === "/showcase" ||
    pathname === "/project"
  ) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/app/projects", request.url), 301),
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
        NextResponse.redirect(
          new URL(`/app/projects/${code}`, request.url),
          301,
        ),
      );
    }
  }

  if (pathname.startsWith("/showcase/")) {
    const code = pathname.split("/")[2];
    if (code) {
      return applySecurityHeaders(
        NextResponse.redirect(
          new URL(`/app/projects/${code}`, request.url),
          301,
        ),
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
        NextResponse.redirect(
          new URL(`/app/projects/${code}`, request.url),
          301,
        ),
      );
    }
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE (disabled when COMING_SOON_MODE = true)
  // ============================================
  const PROTECTED_PATHS = [
    "/app", // Canonical authenticated hub (post-refactor)
    "/dashboard", // Legacy redirect → /app
    "/workspace", // Builder workspace
    "/showcase", // Creation flow + legacy redirects
    "/project", // Legacy redirects only
    "/admin", // Admin dashboard
    "/edit", // Legacy edit routes
    "/pod", // Legacy cohort pod route
    "/operator", // Operator surface
    "/employer", // Employer surface (W3)
    "/university", // University surface (W4)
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
