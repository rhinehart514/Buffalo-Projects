/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import type { QuerySnapshot, Timestamp } from "firebase-admin/firestore";

import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";
import { logger } from "@/utils/logger";

const PAGE_SIZE = 50;
const VALID_CATEGORIES = new Set(["auth", "cron", "webhook", "error"]);

/**
 * GET /api/admin/logs
 *
 * Query the systemLogs collection. Paginated by createdAt cursor.
 *
 * Logs are written server-side through src/services/systemLogger.ts.
 * Firestore rules allow admin reads only and deny client writes; filtered
 * category queries are backed by firestore.indexes.json.
 *
 * Query params:
 *   - category: 'auth' | 'cron' | 'webhook' | 'error' (optional)
 *   - cursor: ISO timestamp (optional)
 */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const cursor = searchParams.get("cursor");

    if (category && !VALID_CATEGORIES.has(category)) {
      return jsonResponse({ error: "Invalid category" }, { status: 400 });
    }

    let query = adminDb
      .collection("systemLogs")
      .orderBy("createdAt", "desc")
      .limit(PAGE_SIZE + 1);

    if (category) {
      query = query.where("category", "==", category);
    }
    if (cursor) {
      const cursorDate = new Date(cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        query = query.startAfter(cursorDate);
      }
    }

    let snap: QuerySnapshot;
    try {
      snap = await query.get();
    } catch (err) {
      logger.error("Error querying system logs:", {
        category: category ?? "all",
        hasCursor: Boolean(cursor),
        error: err,
      });
      return jsonResponse(
        {
          error: "Logs temporarily unavailable",
          retryable: true,
        },
        { status: 503 },
      );
    }

    const docs = snap.docs;
    const hasMore = docs.length > PAGE_SIZE;
    const pageDocs = hasMore ? docs.slice(0, PAGE_SIZE) : docs;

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

    const logs = pageDocs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        category: data["category"] ?? null,
        level: data["level"] ?? "info",
        message: data["message"] ?? "",
        context: data["context"] ?? null,
        createdAt: tsToISO(data["createdAt"]),
      };
    });

    const lastDoc = pageDocs[pageDocs.length - 1];
    let nextCursor: string | null = null;
    if (hasMore && lastDoc) {
      nextCursor = tsToISO(lastDoc.data()["createdAt"]);
    }

    return jsonResponse({
      ok: true,
      data: { logs, nextCursor },
    });
  } catch (err) {
    logger.error("Error querying system logs:", err);
    return jsonResponse({ error: "Failed to query logs" }, { status: 500 });
  }
}
