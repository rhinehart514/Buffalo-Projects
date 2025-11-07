import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// ============================================
// COMING SOON MODE - REDIRECT ALL TRAFFIC
// ============================================
// Set to true to enable coming soon page for all routes
const COMING_SOON_MODE = false;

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
      return NextResponse.next();
    }

    // Redirect everything else to coming-soon
    return NextResponse.redirect(new URL("/coming-soon", request.url));
  }

  // ============================================
  // NORMAL AUTH MIDDLEWARE (disabled when COMING_SOON_MODE = true)
  // ============================================
  const PROTECTED_PATHS = [
    "/workspace",
    "/studio", // Legacy redirect path
    "/project",
    "/mentor",
    "/groups",
  ] as const;

  const AUTH_COOKIE_CANDIDATES = [
    process.env.AUTH_COOKIE_NAME,
    "__session",
    "buffalo-auth",
    "buffalo-auth-token",
  ].filter((value): value is string =>
    Boolean(value && value.trim().length > 0),
  );

  const guardEnabled = process.env.AUTH_MIDDLEWARE_ENABLED === "true";

  const isProtectedPath = (pathname: string): boolean => {
    return PROTECTED_PATHS.some((prefix) => pathname.startsWith(prefix));
  };

  const hasAuthCookie = (request: NextRequest): boolean => {
    for (const name of AUTH_COOKIE_CANDIDATES) {
      if (request.cookies.get(name)?.value) {
        return true;
      }
    }
    return false;
  };

  if (!guardEnabled) {
    return NextResponse.next();
  }

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (hasAuthCookie(request)) {
    return NextResponse.next();
  }

  // Allow access to locally created projects when present in cookie
  // Cookie is managed by LocalWorkspaceService on the client
  // Format: bp_local_projects=BUF-ABCD|BUF-EFGH
  try {
    if (pathname.startsWith("/project/")) {
      const parts = pathname.split("/");
      const code = parts[2] || "";
      if (code && /^(BUF-[A-Z0-9]{4,})$/.test(code)) {
        const cookieValue =
          request.cookies.get("bp_local_projects")?.value || "";
        const codes = cookieValue
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
        if (codes.includes(code)) {
          return NextResponse.next();
        }
      }
    }
  } catch {
    // fallthrough to redirect
  }

  const redirectUrl = new URL("/signin", request.url);
  const originalPath = `${pathname}${request.nextUrl.search}`;
  redirectUrl.searchParams.set("redirect", originalPath);
  redirectUrl.searchParams.set("source", "edge-guard");

  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: [
    // Match all routes when in coming soon mode
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
