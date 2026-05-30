import { NextResponse } from "next/server";

import {
  ACCESS_GATE_COOKIE,
  ACCESS_GATE_LIFTS_AT,
  ACCESS_CODE,
  isAccessGateActive,
  isValidAccessCode,
} from "@/lib/accessGate";

/**
 * Validates the soft-launch access code and, on success, sets the gate cookie
 * so middleware lets the visitor through until Monday. See src/lib/accessGate.ts.
 */
export async function POST(request: Request) {
  // Gate already lifted — accept anyone so a stale tab can't get stuck.
  if (!isAccessGateActive()) {
    return NextResponse.json({ ok: true, lifted: true });
  }

  let code: string | undefined;
  try {
    const body = (await request.json()) as { code?: string };
    code = body.code;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!isValidAccessCode(code)) {
    return NextResponse.json({ error: "Wrong code" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ACCESS_GATE_COOKIE,
    // Store the code itself so the cookie can't be forged with a flag value.
    value: ACCESS_CODE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Cookie dies exactly when the gate lifts — no lingering state past launch.
    expires: ACCESS_GATE_LIFTS_AT,
  });
  return response;
}
