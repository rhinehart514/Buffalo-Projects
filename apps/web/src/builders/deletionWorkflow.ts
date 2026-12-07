import { z } from "zod";

import {
  beginAccountDeletion,
  completeAccountDeletion,
  deleteAccountData,
  getAccountDeletionIntent,
} from "@/builders/deletion";
import { getBuilder } from "@/builders/service";
import { leaveProjectRecords } from "@/projectRecord/store";
import {
  beginNetworkAccountDeletion,
  completeNetworkAccountDeletion,
  getNetworkAccountDeletionIntent,
  preflightNetworkIdentityDeletion,
  revokeAndLeaveNetworkIdentities,
} from "@/publicData/networkIdentityDeletion";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

async function prepareNetworkDeletion(uid: string) {
  // Authority transfer is a read-only global gate. Neither marker is written
  // while a shared aggregate would be left without an owner/operator/convener.
  const pending = await getNetworkAccountDeletionIntent(uid);
  const deletionAt = pending?.requestedAt ?? new Date().toISOString();
  const plan = await preflightNetworkIdentityDeletion(uid, { now: deletionAt });
  return { deletionAt, plan };
}

async function prepareLegacyDeletion(
  uid: string,
  builder: Awaited<ReturnType<typeof getBuilder>>,
) {
  return builder
    ? beginAccountDeletion(uid, builder.handle)
    : getAccountDeletionIntent(uid);
}

async function executeAccountDeletion(
  uid: string,
  preparation: Awaited<ReturnType<typeof prepareNetworkDeletion>>,
  confirmedHandle?: string,
) {
  const intent = await beginNetworkAccountDeletion(uid, preparation.deletionAt);
  const network = await revokeAndLeaveNetworkIdentities(uid, {
    now: intent.requestedAt,
    plan: preparation.plan,
  });
  // Agent keys stop working and the person leaves every project record
  // before anything else goes, so nothing acts as them in between.
  const record = await leaveProjectRecords(adminDb, uid, new Date());
  // Firestore discovery and deletion must finish before Auth is removed.
  const account = await deleteAccountData(uid, confirmedHandle);
  try {
    await adminAuth.deleteUser(uid);
  } catch (error) {
    // A retry after Auth succeeded is terminal as well.
    if (
      !z.object({ code: z.literal("auth/user-not-found") }).safeParse(error)
        .success
    ) {
      throw error;
    }
  }
  return { network, account, record };
}

export async function performAccountDeletion(uid: string) {
  const preparation = await prepareNetworkDeletion(uid);
  const builder = await getBuilder(uid);
  const legacyIntent = await prepareLegacyDeletion(uid, builder);
  const { network, account } = await executeAccountDeletion(
    uid,
    preparation,
    legacyIntent?.confirmedHandle,
  );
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
  const preparation = await prepareNetworkDeletion(uid);
  const intent = await prepareLegacyDeletion(uid, builder);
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

  const {
    account: { firestoreDocumentsDeleted },
  } = await executeAccountDeletion(uid, preparation, intent.confirmedHandle);

  await completeAccountDeletion(uid);
  await completeNetworkAccountDeletion(uid);

  logger.info("Account deleted", {
    uid: uid,
    handle: intent.confirmedHandle,
    firestoreDocumentsDeleted,
  });

  return deletionResult({ success: true });
}
