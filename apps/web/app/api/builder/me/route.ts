import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  AccountDeletionOwnershipError,
  deleteAccountData,
} from "@/services/accountDeletionService";
import { getBuilder, toClientSafeBuilder } from "@/services/domainService";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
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
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  const confirmHeader = request.headers.get("X-Confirm-Delete");
  if (confirmHeader !== builder.handle) {
    return NextResponse.json(
      {
        error: "Deletion requires X-Confirm-Delete header matching your handle",
      },
      { status: 400 },
    );
  }

  try {
    // Collect and delete every account-owned Firestore record before touching
    // Auth. If collection discovery or a batch commit fails, Auth remains
    // intact and the caller receives a retryable 500.
    const { firestoreDocumentsDeleted } = await deleteAccountData(
      decoded.uid,
      builder.handle,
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

    logger.info("Account deleted", {
      uid: decoded.uid,
      handle: builder.handle,
      firestoreDocumentsDeleted,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AccountDeletionOwnershipError) {
      return NextResponse.json(
        {
          error:
            "Account deletion is paused until shared Project ownership is transferred.",
          code: "ACCOUNT_DELETION_OWNERSHIP_TRANSFER_REQUIRED",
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
