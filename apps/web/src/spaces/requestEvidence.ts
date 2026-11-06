import "server-only";

import type { Firestore, Transaction } from "firebase-admin/firestore";

import { parseSpaceUseRequest } from "./contracts";
import { spaceRequestCollection } from "./repository";
import type { SpaceRequestEvidence } from "./requestAdmission";

export type SpaceRequestEvidenceRead =
  | { readonly status: "found"; readonly evidence: SpaceRequestEvidence }
  | { readonly status: "missing" }
  | { readonly status: "invalid"; readonly error: unknown };

export async function readSpaceRequestEvidence(
  spaceId: string,
  requestId: string,
  database: Firestore,
  transaction?: Transaction,
): Promise<SpaceRequestEvidenceRead> {
  const ref = spaceRequestCollection(spaceId, database).doc(requestId);
  const snapshot = await (transaction ? transaction.get(ref) : ref.get());
  if (!snapshot.exists) {
    return { status: "missing" };
  }
  try {
    const request = parseSpaceUseRequest(snapshot.data());
    return {
      status: "found",
      evidence: {
        requesterKind: request.requesterKind,
        requesterId: request.requesterId,
        status: request.status,
        expiresAt: request.expiresAt,
        requestedStartsAt: request.requestedStartsAt,
        requestedEndsAt: request.requestedEndsAt,
      },
    };
  } catch (error) {
    return { status: "invalid", error };
  }
}
