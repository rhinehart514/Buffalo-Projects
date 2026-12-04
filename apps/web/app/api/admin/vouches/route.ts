import { getBuilderIfReadable } from "@/builders/service";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";
import { listVouchesForModeration } from "@/vouches/vouchService";

const PAGE_SIZE = 50;

/**
 * GET /api/admin/vouches
 *
 * List all vouches paginated by createdAt cursor. Joins builder handle.
 * Query params:
 *   - cursor: ISO timestamp of last doc's createdAt (optional)
 *
 * Returns: { ok, data: { vouches: [...], nextCursor: string | null,
 *   unreadableBuilders: number } }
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
    const cursor = searchParams.get("cursor");

    const page = await listVouchesForModeration({
      ...(cursor ? { cursor } : {}),
      limit: PAGE_SIZE,
    });

    const builderIds = Array.from(
      new Set(
        page.vouches
          .map((vouch) => vouch.builderId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    // A malformed Builder document never takes the page down: its vouches
    // still show, without a handle, and the count says how many were unread.
    const handleMap = new Map<string, string>();
    let unreadableBuilders = 0;
    if (builderIds.length > 0) {
      const builders = await Promise.all(
        builderIds.map((id) => getBuilderIfReadable(id)),
      );
      for (let i = 0; i < builderIds.length; i++) {
        const builder = builders[i];
        if (builder === "unreadable") {
          unreadableBuilders += 1;
        } else if (builder) {
          handleMap.set(builderIds[i]!, builder.handle ?? builderIds[i]!);
        }
      }
    }

    const vouches = page.vouches.map((vouch) => ({
      ...vouch,
      builderHandle: vouch.builderId
        ? (handleMap.get(vouch.builderId) ?? null)
        : null,
    }));

    return jsonResponse({
      ok: true,
      data: { vouches, nextCursor: page.nextCursor, unreadableBuilders },
    });
  } catch (err) {
    logger.error("Error listing vouches:", err);
    return jsonResponse({ error: "Failed to list vouches" }, { status: 500 });
  }
}
