/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import type { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const PAGE_SIZE = 50;

/**
 * GET /api/admin/vouches
 *
 * List all vouches paginated by createdAt cursor. Joins builder handle.
 * Query params:
 *   - cursor: ISO timestamp of last doc's createdAt (optional)
 *
 * Returns: { ok, data: { vouches: [...], nextCursor: string | null } }
 */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get("cursor");

    let query = adminDb
      .collection("vouches")
      .orderBy("createdAt", "desc")
      .limit(PAGE_SIZE + 1);

    if (cursor) {
      const cursorDate = new Date(cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        query = query.startAfter(cursorDate);
      }
    }

    const snap = await query.get();
    const docs = snap.docs;
    const hasMore = docs.length > PAGE_SIZE;
    const pageDocs = hasMore ? docs.slice(0, PAGE_SIZE) : docs;

    // Join builder handles using acceleratorService
    const builderIds = Array.from(
      new Set(
        pageDocs
          .map((d) => d.data()["builderId"] as string | undefined)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const handleMap = new Map<string, string>();
    if (builderIds.length > 0) {
      const builders = await Promise.all(
        builderIds.map((id) => getBuilder(id)),
      );
      for (let i = 0; i < builderIds.length; i++) {
        const builder = builders[i];
        if (builder) {
          handleMap.set(builderIds[i]!, builder.handle ?? builderIds[i]!);
        }
      }
    }

    const tsToISO = (v: unknown): string | null => {
      if (!v) {
        return null;
      }
      if (typeof v === "object" && v !== null && "toDate" in v) {
        try {
          return (v as Timestamp).toDate().toISOString();
        } catch {
          return null;
        }
      }
      if (typeof v === "string") {
        return v;
      }
      return null;
    };

    const vouches = pageDocs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        builderId: data["builderId"] ?? null,
        builderHandle: handleMap.get(data["builderId"] as string) ?? null,
        authorName: data["authorName"] ?? null,
        authorRole: data["authorRole"] ?? null,
        text: data["text"] ?? null,
        relationship: data["relationship"] ?? null,
        contribution: data["contribution"] ?? null,
        outcome: data["outcome"] ?? null,
        visible: data["visible"] !== false, // default true
        createdAt: tsToISO(data["createdAt"]),
        completedAt: tsToISO(data["completedAt"]),
      };
    });

    const lastDoc = pageDocs[pageDocs.length - 1];
    let nextCursor: string | null = null;
    if (hasMore && lastDoc) {
      nextCursor = tsToISO(lastDoc.data()["createdAt"]);
    }

    return NextResponse.json({
      ok: true,
      data: { vouches, nextCursor },
    });
  } catch (err) {
    logger.error("Error listing vouches:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to list vouches" },
      { status: 500 },
    );
  }
}
