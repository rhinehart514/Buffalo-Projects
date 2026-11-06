import { z } from "zod";

import {
  beginAccountDeletion,
  completeAccountDeletion,
  deleteAccountData,
  getAccountDeletionIntent,
} from "@/builders/deletion";
import { getBuilder } from "@/builders/service";
import {
  beginNetworkAccountDeletion,
  completeNetworkAccountDeletion,
  getNetworkAccountDeletionIntent,
  preflightNetworkIdentityDeletion,
  revokeAndLeaveNetworkIdentities,
} from "@/publicData/networkIdentityDeletion";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function performAccountDeletion(uid: string) {
  // Authority transfer is a read-only global gate. Do not create either
  // deletion marker or mutate Builder state while a shared aggregate would
  // be left without an owner/operator/convener.
  const pendingNetworkIntent = await getNetworkAccountDeletionIntent(uid);
  const deletionAt =
    pendingNetworkIntent?.requestedAt ?? new Date().toISOString();
  const plan = await preflightNetworkIdentityDeletion(uid, {
    now: deletionAt,
  });

  // Existing Builder accounts retain their stricter shared-Project barrier
  // and legacy deletion marker. A network-only account never enters this
  // branch and therefore never needs a handle or profile.
  const builder = await getBuilder(uid);
  const legacyIntent = builder
    ? await beginAccountDeletion(uid, builder.handle)
    : await getAccountDeletionIntent(uid);
  const intent = await beginNetworkAccountDeletion(uid, deletionAt);

  const network = await revokeAndLeaveNetworkIdentities(uid, {
    now: intent.requestedAt,
    plan,
  });
  const account = await deleteAccountData(uid, legacyIntent?.confirmedHandle);

  try {
    await adminAuth.deleteUser(uid);
  } catch (error) {
    // A retry after Auth succeeded must still be treated as terminal.
    if (
      !z.object({ code: z.literal("auth/user-not-found") }).safeParse(error)
        .success
    ) {
      throw error;
    }
  }

  await completeNetworkAccountDeletion(uid);
  if (legacyIntent) {
    await completeAccountDeletion(uid);
  }

  logger.info("Network account deleted", {
    uid,
    grantsRevoked: network.grantsRevoked,
    participantsLeft: network.participantsLeft,
    firestoreDocumentsDeleted: account.firestoreDocumentsDeleted,
  });
  return {
    success: true,
    network,
    firestoreDocumentsDeleted: account.firestoreDocumentsDeleted,
  };
}

function deletionResult<T>(body: T, options: { status?: number } = {}) {
  return { body, status: options.status ?? 200 };
}
export async function performBuilderAccountDeletion(
  uid: string,
  confirmHeader: string | null,
) {
  const builder = await getBuilder(uid);
  if (builder && confirmHeader !== builder.handle) {
    return deletionResult(
      {
        error: "Deletion requires X-Confirm-Delete header matching your handle",
      },
      { status: 400 },
    );
  }
  const pendingNetworkIntent = await getNetworkAccountDeletionIntent(uid);
  const deletionAt =
    pendingNetworkIntent?.requestedAt ?? new Date().toISOString();
  const networkPlan = await preflightNetworkIdentityDeletion(uid, {
    now: deletionAt,
  });
  const intent = builder
    ? await beginAccountDeletion(uid, builder.handle)
    : await getAccountDeletionIntent(uid);
  if (!intent) {
    return deletionResult(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }
  if (confirmHeader !== intent.confirmedHandle) {
    return deletionResult(
      {
        error: "Deletion requires X-Confirm-Delete header matching your handle",
      },
      { status: 400 },
    );
  }

  // Collect and delete every account-owned Firestore record before touching
  // Auth. If collection discovery or a batch commit fails, Auth remains
  // intact and the caller receives a retryable 500.
  // Network grants and Cohort participation are shared-resource identities,
  // so revoke/leave them before deleting the account-owned roots.
  const networkIntent = await beginNetworkAccountDeletion(uid, deletionAt);
  await revokeAndLeaveNetworkIdentities(uid, {
    plan: networkPlan,
    now: networkIntent.requestedAt,
  });
  const { firestoreDocumentsDeleted } = await deleteAccountData(
    uid,
    intent.confirmedHandle,
  );

  // Delete Firebase Auth user
  try {
    await adminAuth.deleteUser(uid);
  } catch (error) {
    // A previous attempt may have removed Auth after Firestore completed.
    // The account is already gone, so keep deletion idempotent.
    if (
      !z.object({ code: z.literal("auth/user-not-found") }).safeParse(error)
        .success
    ) {
      throw error;
    }
  }

  await completeAccountDeletion(uid);
  await completeNetworkAccountDeletion(uid);

  logger.info("Account deleted", {
    uid: uid,
    handle: intent.confirmedHandle,
    firestoreDocumentsDeleted,
  });

  return deletionResult({ success: true });
}
