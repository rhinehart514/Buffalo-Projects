import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyDiscoveryOrgRequest } from "@/services/discoveryOrgService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const snap = await adminDb
    .collection("searchQueries")
    .where("orgId", "==", identity.orgId)
    .where("saved", "==", true)
    .orderBy("createdAt", "desc")
    .get();

  return NextResponse.json({
    searches: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
  });
}

export async function POST(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      query?: unknown;
      parsedFilters?: unknown;
      resultCount?: unknown;
      name?: unknown;
    };
    if (typeof body.query !== "string" || !body.query.trim()) {
      return NextResponse.json({ error: "query is required" }, { status: 400 });
    }

    const ref = adminDb.collection("searchQueries").doc();
    const payload = {
      orgId: identity.orgId,
      query: body.query.trim(),
      parsedFilters:
        body.parsedFilters &&
        typeof body.parsedFilters === "object" &&
        !Array.isArray(body.parsedFilters)
          ? body.parsedFilters
          : {},
      resultCount:
        typeof body.resultCount === "number"
          ? Math.max(body.resultCount, 0)
          : 0,
      saved: true,
      ...(typeof body.name === "string" && body.name.trim()
        ? { name: body.name.trim() }
        : {}),
      createdAt: FieldValue.serverTimestamp(),
    };

    await ref.set(payload);
    return NextResponse.json(
      { search: { id: ref.id, ...payload } },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error saving discovery search:", err);
    return NextResponse.json(
      { error: "Failed to save search" },
      { status: 500 },
    );
  }
}
