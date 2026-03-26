import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  return NextResponse.json({ isAdmin: !!admin });
}
