import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const PROTECTED_PATHS = [
  "/studio",
  "/project",
  "/mentor",
  "/groups",
] as const;

const AUTH_COOKIE_CANDIDATES = [
  process.env.AUTH_COOKIE_NAME,
  "__session",
  "buffalo-auth",
  "buffalo-auth-token",
].filter((value): value is string => Boolean(value && value.trim().length > 0));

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

export function middleware(request: NextRequest) {
  if (!guardEnabled) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (hasAuthCookie(request)) {
    return NextResponse.next();
  }

  const redirectUrl = new URL("/signin", request.url);
  const originalPath = `${pathname}${request.nextUrl.search}`;
  redirectUrl.searchParams.set("redirect", originalPath);
  redirectUrl.searchParams.set("source", "edge-guard");

  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: [
    "/studio/:path*",
    "/project/:path*",
    "/mentor/:path*",
    "/groups/:path*",
  ],
};

