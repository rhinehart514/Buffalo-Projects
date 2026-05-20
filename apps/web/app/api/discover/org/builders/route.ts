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
    .collection("savedBuilders")
    .where("orgId", "==", identity.orgId)
    .orderBy("savedAt", "desc")
    .get();

  const rawBuilders = snap.docs.map(
    (doc) =>
      ({ id: doc.id, ...doc.data() }) as {
        id: string;
        builderId?: string;
        [key: string]: unknown;
      },
  );

  // Resolve builder identity for each saved entry
  const builderIds = Array.from(
    new Set(
      rawBuilders
        .map((b) => (typeof b.builderId === "string" ? b.builderId : null))
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const builderMap = new Map<
    string,
    { name?: string; handle?: string; oneLiner?: string | null }
  >();
  if (builderIds.length > 0) {
    const refs = builderIds.map((id) =>
      adminDb.collection("builderSearchIndex").doc(id),
    );
    try {
      const docs = await adminDb.getAll(...refs);
      for (const doc of docs) {
        const data = doc.data() as
          | { name?: string; handle?: string; oneLiner?: string | null }
          | undefined;
        if (data) {
          builderMap.set(doc.id, {
            name: data.name,
            handle: data.handle,
            oneLiner: data.oneLiner ?? null,
          });
        }
      }
    } catch (err) {
      logger.warn("Failed to enrich saved builders with identity:", err);
    }
  }

  return NextResponse.json({
    builders: rawBuilders.map((b) => {
      const builder = b.builderId ? builderMap.get(b.builderId) : undefined;
      return {
        ...b,
        builderName: builder?.name,
        builderHandle: builder?.handle,
        builderOneLiner: builder?.oneLiner ?? undefined,
      };
    }),
  });
}

export async function POST(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      builderId?: unknown;
      notes?: unknown;
      tags?: unknown;
    };
    if (typeof body.builderId !== "string" || !body.builderId.trim()) {
      return NextResponse.json(
        { error: "builderId is required" },
        { status: 400 },
      );
    }

    const existing = await adminDb
      .collection("savedBuilders")
      .where("orgId", "==", identity.orgId)
      .where("builderId", "==", body.builderId.trim())
      .limit(1)
      .get();
    const ref = existing.empty
      ? adminDb.collection("savedBuilders").doc()
      : existing.docs[0]!.ref;
    const payload = {
      orgId: identity.orgId,
      builderId: body.builderId.trim(),
      notes: typeof body.notes === "string" ? body.notes.trim() : "",
      tags: Array.isArray(body.tags)
        ? body.tags.filter((tag): tag is string => typeof tag === "string")
        : [],
      savedAt: FieldValue.serverTimestamp(),
    };

    await ref.set(payload, { merge: true });
    return NextResponse.json(
      { builder: { id: ref.id, ...payload } },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error saving discovery builder:", err);
    return NextResponse.json(
      { error: "Failed to save builder" },
      { status: 500 },
    );
  }
}
