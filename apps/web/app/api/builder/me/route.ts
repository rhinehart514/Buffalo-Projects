import { AccountDeletionOwnershipError } from "@/builders/deletion";
import { performBuilderAccountDeletion } from "@/builders/deletionWorkflow";
import { createEnsureOwnBuilderHandler } from "@/builders/ensureOwn";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { getBuilder, toClientSafeBuilder } from "@/builders/service";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { enforce } from "@/lib/http/rateLimit";
import {
  hasRecentAuth,
  RECENT_AUTH_REQUIRED_CODE,
} from "@/lib/http/recentAuth";
import { jsonResponse } from "@/lib/http/response";
import { NetworkIdentityDeletionOwnershipError } from "@/publicData/networkIdentityDeletion";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return jsonResponse({ builder: null });
  }

  return jsonResponse({ builder: toClientSafeBuilder(builder) });
}

export const POST = createEnsureOwnBuilderHandler({
  verify: (request) => verifyBuilderSubject(request),
  limit: (uid) => enforce("api.write", uid),
  hasBuilder: async (uid) => Boolean(await getBuilder(uid)),
  // Loaded on use: the workflow pulls in project storage the reads here don't need.
  make: async (subject) =>
    (await import("@/builders/workflow")).ensureMinimalBuilder(subject),
});

export async function DELETE(request: Request) {
  const decoded = await verifyBuilderSubject(request, { allowDeleting: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasRecentAuth(decoded)) {
    return jsonResponse(
      {
        error: "Sign in again to delete your account.",
        code: RECENT_AUTH_REQUIRED_CODE,
      },
      {
        status: 401,
        headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
      },
    );
  }

  const confirmHeader = request.headers.get("X-Confirm-Delete");

  try {
    const result = await performBuilderAccountDeletion(
      decoded.uid,
      confirmHeader,
    );
    return jsonResponse(result.body, { status: result.status });
  } catch (err) {
    if (err instanceof NetworkIdentityDeletionOwnershipError) {
      return jsonResponse(
        {
          error: "Transfer resource authority before deleting your account.",
          code: err.code,
          blockers: err.blockers,
        },
        { status: 409 },
      );
    }
    if (err instanceof AccountDeletionOwnershipError) {
      return jsonResponse(
        {
          error:
            "Remove all co-owners from these Projects before deleting your account.",
          code: "ACCOUNT_DELETION_SHARED_PROJECTS",
          projectIds: err.projectIds,
        },
        { status: 409 },
      );
    }

    // No account id: the person retries, and the retry resumes from its marker.
    logger.error("Account deletion failed", {
      error: err instanceof Error ? err.message : "failed",
    });
    return jsonResponse(
      { error: "Unable to delete your account. Try again." },
      { status: 500 },
    );
  }
}
