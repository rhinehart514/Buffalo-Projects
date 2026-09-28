import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  allowAttempt,
  COOKIE,
  issueSession,
  SESSION_SECONDS,
  verifyPassword,
} from "@/community-commons/session";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
function sameOrigin(request: NextRequest) {
  return request.headers.get("origin") === new URL(request.url).origin;
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403, headers },
    );
  }
  try {
    const ip =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    if (!(await allowAttempt(ip))) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in 15 minutes." },
        { status: 429, headers: { ...headers, "Retry-After": "900" } },
      );
    }
    const raw = await request.text();
    if (raw.length > 1024) {
      return NextResponse.json(
        { error: "Password is too long." },
        { status: 400, headers },
      );
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { error: "Enter a password." },
        { status: 400, headers },
      );
    }
    const password =
      typeof body === "object" && body !== null && "password" in body
        ? body.password
        : undefined;
    if (
      typeof password !== "string" ||
      password.length > 128 ||
      !(await verifyPassword(password))
    ) {
      return NextResponse.json(
        { error: "That password is incorrect." },
        { status: 401, headers },
      );
    }
    const response = NextResponse.json({ ok: true }, { headers });
    response.cookies.set(COOKIE, await issueSession(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/datatest",
      maxAge: SESSION_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Access is temporarily unavailable. Try again shortly." },
      { status: 503, headers },
    );
  }
}
export function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403, headers },
    );
  }
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/datatest",
    maxAge: 0,
  });
  return response;
}
