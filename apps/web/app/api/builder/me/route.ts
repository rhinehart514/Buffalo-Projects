import { NextResponse } from "next/server";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import { hasRecentAuth, RECENT_AUTH_REQUIRED_CODE } from "@/lib/recentAuth";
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
} from "@/services/networkIdentityDeletion";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json({ builder: null });
  }

  return NextResponse.json({ builder: toClientSafeBuilder(builder) });
}

export async function DELETE(request: Request) {
  const decoded = await verifyBuilderSubject(request, { allowDeleting: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasRecentAuth(decoded)) {
    return NextResponse.json(
      {
        error: "Sign in again to delete your account.",
        code: RECENT_AUTH_REQUIRED_CODE,
      },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const confirmHeader = request.headers.get("X-Confirm-Delete");

  try {
    const builder = await getBuilder(decoded.uid);
    if (builder && confirmHeader !== builder.handle) {
      return NextResponse.json(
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
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }
    if (confirmHeader !== intent.confirmedHandle) {
      return NextResponse.json(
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

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof NetworkIdentityDeletionOwnershipError) {
      return NextResponse.json(
        {
          error: "Transfer resource authority before deleting your account.",
          code: err.code,
          blockers: err.blockers,
        },
        { status: 409 },
      );
    }
    if (err instanceof AccountDeletionOwnershipError) {
      return NextResponse.json(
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
    return NextResponse.json(
      { error: "Account deletion failed. Please contact support." },
      { status: 500 },
    );
  }
}
