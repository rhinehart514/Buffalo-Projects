import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * GET /api/opportunities/saved
 * List saved opportunities for the current user, sorted by savedAt desc.
 * Returns full opportunity docs (resolved from the opportunities collection).
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const savedSnap = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .collection("savedOpportunities")
      .orderBy("savedAt", "desc")
      .get();

    const ids = savedSnap.docs
      .map((d) => (d.data()["opportunityId"] as string) || d.id)
      .filter(Boolean);

    if (ids.length === 0) {
      return NextResponse.json({ opportunities: [], savedOpportunities: [] });
    }

    // Resolve full opportunity docs (n+1 — small list, paginated naturally
    // by user behavior; chunked `in` queries possible if this grows).
    const oppsCol = adminDb.collection("opportunities");
    const opps = await Promise.all(
      ids.map(async (oid) => {
        const snap = await oppsCol.doc(oid).get();
        if (!snap.exists) {
          return null;
        }
        return { id: snap.id, ...(snap.data() as Record<string, unknown>) };
      }),
    );
    const opportunities = opps.filter(
      (o): o is { id: string } & Record<string, unknown> => o !== null,
    );

    return NextResponse.json({
      opportunities,
      savedOpportunities: ids,
    });
  } catch (err) {
    logger.error("Error fetching saved opportunities:", err);
    return NextResponse.json(
      { error: "Failed to fetch saved opportunities" },
      { status: 500 },
    );
  }
}
