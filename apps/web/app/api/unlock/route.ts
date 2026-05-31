import { NextResponse } from "next/server";

/**
 * Retired soft-launch unlock endpoint. Kept so stale tabs do not get stuck.
 */
export function POST() {
  return NextResponse.json({ ok: true, lifted: true });
}
