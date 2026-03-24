import { NextResponse } from "next/server";

import { adminAuth } from "@/services/firebaseAdmin";

const ADMIN_EMAILS = ["laney@buffaloprojects.com", "laneyfraass@gmail.com"];

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ isAdmin: false }, { status: 401 });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? "";
    const isAdmin = ADMIN_EMAILS.includes(email);
    return NextResponse.json({ isAdmin });
  } catch {
    return NextResponse.json({ isAdmin: false }, { status: 401 });
  }
}
