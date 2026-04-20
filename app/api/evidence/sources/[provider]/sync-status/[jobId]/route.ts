import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * GET /api/evidence/sources/:provider/sync-status/:jobId
 * Report on a previously-enqueued sync job.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string; jobId: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const { jobId } = await params;
  const doc = await adminDb.collection("jobs").doc(jobId).get();
  if (!doc.exists) {
    return NextResponse.json(
      { error: "Unknown job", code: "EVIDENCE_JOB_NOT_FOUND" },
      { status: 404 },
    );
  }
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return NextResponse.json({
    status: data["status"] ?? "unknown",
    attempts: data["attempts"] ?? 0,
    lastError: data["lastError"] ?? null,
    updatedAt: data["updatedAt"] ?? null,
  });
}
