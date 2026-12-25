import { listBuildersForAdmin } from "@/builders/service";
import type { Builder } from "@/domain/builderContract";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
import { verifyAdmin } from "@/services/http/adminAuth";
import { logger } from "@/utils/logger";

/** The admin browser receives account operations data, never stored secrets. */
function toAdminBuilder(builder: Builder) {
  return {
    uid: builder.uid,
    name: builder.name,
    handle: builder.handle,
    email: builder.email,
    track: builder.track,
    role: builder.role,
    mode: builder.mode,
    status: builder.status,
    tags: builder.tags,
    oneLiner: builder.oneLiner,
    privacy: builder.privacy,
    showInDirectory: builder.showInDirectory,
    logVisible: builder.logVisible,
    openTo: builder.openTo,
    avatarUrl: builder.avatarUrl,
    githubUsername: builder.githubUsername,
    createdAt: builder.createdAt,
    lastActiveAt: builder.lastActiveAt,
  };
}

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized") },
    );
  }

  try {
    const { builders, skipped } = await listBuildersForAdmin();
    if (skipped > 0) {
      logger.warn("Admin builder list skipped malformed documents", {
        skipped,
      });
    }
    return jsonResponse(builders.map(toAdminBuilder), {
      // The body stays the plain list it has always been; this header says
      // how many stored documents could not be read and were left out.
      headers: { "x-skipped-records": String(skipped) },
    });
  } catch (err) {
    logger.error("Error listing builders:", err);
    return jsonResponse({ error: "Failed to list builders" }, { status: 500 });
  }
}
