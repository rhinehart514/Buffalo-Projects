import { CACHE_CONTROL } from "@/lib/http/cache";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import {
  hasRecentAuth,
  RECENT_AUTH_REQUIRED_CODE,
} from "@/lib/http/recentAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  AccountDeletionOwnershipError,
  beginAccountDeletion,
  completeAccountDeletion,
  deleteAccountData,
  getAccountDeletionIntent,
} from "@/services/accountDeletionService";
import { getBuilder, toClientSafeBuilder } from "@/services/domainService";
import { adminAuth } from "@/services/firebaseAdmin";
import {
  beginNetworkAccountDeletion,
  completeNetworkAccountDeletion,
  getNetworkAccountDeletionIntent,
  NetworkIdentityDeletionOwnershipError,
  preflightNetworkIdentityDeletion,
  revokeAndLeaveNetworkIdentities,
} from "@/publicData/networkIdentityDeletion";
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
    const builder = await getBuilder(decoded.uid);
    if (builder && confirmHeader !== builder.handle) {
      return jsonResponse(
        {
          error:
            "Deletion requires X-Confirm-Delete header matching your handle",
        },
        { status: 400 },
      );
    }
    const pendingNetworkIntent = await getNetworkAccountDeletionIntent(
      decoded.uid,
    );
    const deletionAt =
      pendingNetworkIntent?.requestedAt ?? new Date().toISOString();
    const networkPlan = await preflightNetworkIdentityDeletion(decoded.uid, {
      now: deletionAt,
    });
    const intent = builder
      ? await beginAccountDeletion(decoded.uid, builder.handle)
      : await getAccountDeletionIntent(decoded.uid);
    if (!intent) {
      return jsonResponse(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }
    if (confirmHeader !== intent.confirmedHandle) {
      return jsonResponse(
        {
          error:
            "Deletion requires X-Confirm-Delete header matching your handle",
        },
        { status: 400 },
      );
    }

    // Collect and delete every account-owned Firestore record before touching
    // Auth. If collection discovery or a batch commit fails, Auth remains
    // intact and the caller receives a retryable 500.
    // Network grants and Cohort participation are shared-resource identities,
    // so revoke/leave them before deleting the account-owned roots.
    const networkIntent = await beginNetworkAccountDeletion(
      decoded.uid,
      deletionAt,
    );
    await revokeAndLeaveNetworkIdentities(decoded.uid, {
      plan: networkPlan,
      now: networkIntent.requestedAt,
    });
    const { firestoreDocumentsDeleted } = await deleteAccountData(
      decoded.uid,
      intent.confirmedHandle,
    );

    // Delete Firebase Auth user
    try {
      await adminAuth.deleteUser(decoded.uid);
    } catch (error) {
      // A previous attempt may have removed Auth after Firestore completed.
      // The account is already gone, so keep deletion idempotent.
      if (
        !(
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "auth/user-not-found"
        )
      ) {
        throw error;
      }
    }

    await completeAccountDeletion(decoded.uid);
    await completeNetworkAccountDeletion(decoded.uid);

    logger.info("Account deleted", {
      uid: decoded.uid,
      handle: intent.confirmedHandle,
      firestoreDocumentsDeleted,
    });

    return jsonResponse({ success: true });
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

    logger.error("Account deletion failed", { uid: decoded.uid, error: err });
    return jsonResponse(
      { error: "Account deletion failed. Please contact support." },
      { status: 500 },
    );
  }
}
