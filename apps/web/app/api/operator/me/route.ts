import { NextResponse } from "next/server";

import { forbidden } from "@/lib/appError";
import { requireRole } from "@/lib/roleAuth";

/**
 * GET /api/operator/me
 * Check if the current user has operator access.
 * Used by the layout to gate the operator dashboard.
 */
export async function GET(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — operator access required");
  }

  return NextResponse.json({
    uid: decoded.uid,
    email: decoded.email,
    authorized: true,
  });
}
