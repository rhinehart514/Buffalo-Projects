import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { getMembershipForBuilder } from "@/services/membershipService";
import type { CohortCheckIn } from "@/types/domain";

const MAX_TEXT = 500;

interface CheckInDoc {
  cohortId: string;
  sessionId: string;
  builderId: string;
  currentBuild: string;
  blocker: string;
  helpRequested: string;
  commitment: string;
  latestWorkTitle?: string;
  latestWorkUrl?: string;
  updatedAt?: Timestamp;
}

function mapCheckIn(id: string, value: CheckInDoc): CohortCheckIn {
  return {
    id,
    cohortId: value.cohortId,
    sessionId: value.sessionId,
    builderId: value.builderId,
    currentBuild: value.currentBuild,
    blocker: value.blocker,
    helpRequested: value.helpRequested,
    commitment: value.commitment,
    ...(value.latestWorkTitle
      ? { latestWorkTitle: value.latestWorkTitle }
      : {}),
    ...(value.latestWorkUrl ? { latestWorkUrl: value.latestWorkUrl } : {}),
    updatedAt: value.updatedAt?.toDate() ?? new Date(0),
  };
}

export interface SaveCohortCheckInInput {
  cohortId: string;
  sessionId: string;
  currentBuild: string;
  blocker: string;
  helpRequested: string;
  commitment: string;
  latestWorkTitle?: string;
  latestWorkUrl?: string;
}

export async function saveCohortCheckIn(
  builderId: string,
  input: SaveCohortCheckInInput,
): Promise<void> {
  const membership = await getMembershipForBuilder(builderId);
  if (
    !membership ||
    membership.cohortId !== input.cohortId ||
    (membership.status !== "matched" && membership.status !== "active")
  ) {
    throw new Error("You are not an active member of this room.");
  }
  const values = {
    currentBuild: input.currentBuild.trim(),
    blocker: input.blocker.trim(),
    helpRequested: input.helpRequested.trim(),
    commitment: input.commitment.trim(),
  };
  if (Object.values(values).some((value) => !value)) {
    throw new Error("Complete the four weekly prompts before saving.");
  }

  const sessionRef = adminDb
    .collection("cohorts")
    .doc(input.cohortId)
    .collection("sessions")
    .doc(input.sessionId);
  const checkInRef = sessionRef.collection("checkIns").doc(builderId);
  await adminDb.runTransaction(async (tx) => {
    const session = await tx.get(sessionRef);
    if (!session.exists || session.data()?.["status"] !== "scheduled") {
      throw new Error("This session is no longer accepting check-ins.");
    }
    tx.set(
      checkInRef,
      {
        cohortId: input.cohortId,
        sessionId: input.sessionId,
        builderId,
        currentBuild: values.currentBuild.slice(0, MAX_TEXT),
        blocker: values.blocker.slice(0, MAX_TEXT),
        helpRequested: values.helpRequested.slice(0, MAX_TEXT),
        commitment: values.commitment.slice(0, MAX_TEXT),
        ...(input.latestWorkTitle?.trim()
          ? { latestWorkTitle: input.latestWorkTitle.trim().slice(0, 200) }
          : {}),
        ...(input.latestWorkUrl?.trim()
          ? { latestWorkUrl: input.latestWorkUrl.trim().slice(0, 1000) }
          : {}),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
}

export async function listCohortCheckIns(
  cohortId: string,
  sessionId: string,
): Promise<CohortCheckIn[]> {
  const snap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .doc(sessionId)
    .collection("checkIns")
    .get();
  return snap.docs.map((doc) => mapCheckIn(doc.id, doc.data() as CheckInDoc));
}
