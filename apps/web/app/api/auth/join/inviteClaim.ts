import { randomBytes } from "node:crypto";

import { isInviteExpired } from "./inviteExpiry";

import { adminDb } from "@/services/firebaseAdmin";

export interface ApplicationData {
  email: string;
  name: string;
  track: string;
  podId?: string;
  whatToBuild?: string;
  startupStatus?: string;
  inviteStatus?: string;
  createdAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
  submittedAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
  inviteClaimId?: string | null;
  inviteClaimedAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
  claimedByUid?: string;
  inviteToken?: string;
}

type InviteClaimResult =
  | { ok: true; claimId: string; appData: ApplicationData }
  | { ok: false; error: string; status: number };

export async function claimInvite(appRef: {
  id: string;
}): Promise<InviteClaimResult> {
  const claimId = randomBytes(16).toString("hex");

  return adminDb.runTransaction(async (transaction) => {
    const ref = adminDb.collection("applications").doc(appRef.id);
    const current = await transaction.get(ref);
    if (!current.exists) {
      return { ok: false, error: "Invalid token", status: 404 };
    }

    const appData = current.data() as ApplicationData;
    if (appData.inviteStatus === "claimed") {
      return { ok: false, error: "Token already used", status: 400 };
    }
    if (appData.inviteStatus === "claiming") {
      return { ok: false, error: "Token is currently being used", status: 409 };
    }
    if (isInviteExpired(appData)) {
      return { ok: false, error: "Invite has expired", status: 400 };
    }

    transaction.update(ref, {
      inviteStatus: "claiming",
      inviteClaimId: claimId,
      inviteClaimedAt: new Date(),
    });
    return { ok: true, claimId, appData };
  });
}

export async function releaseInviteClaim(
  appRef: { id: string },
  claimId: string,
): Promise<void> {
  await adminDb.runTransaction(async (transaction) => {
    const ref = adminDb.collection("applications").doc(appRef.id);
    const current = await transaction.get(ref);
    if (current.exists && current.data()?.["inviteClaimId"] === claimId) {
      transaction.update(ref, {
        inviteStatus: "pending",
        inviteClaimId: null,
        inviteClaimedAt: null,
      });
    }
  });
}
