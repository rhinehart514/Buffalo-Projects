import { NextResponse } from "next/server";

/**
 * The printed QR code points here. A temporary redirect, so where it lands
 * can change week to week without reprinting anything.
 */
export function GET(request: Request) {
  return NextResponse.redirect(new URL("/shipped", request.url), 307);
}
