import { createHash } from "node:crypto";

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { nanoid } from "nanoid";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  ContributionRequest,
  ExternalProjectRef,
  ProjectRole,
} from "@/types/domain";

function externalProjectRefsRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("externalProjectRefs");
}

function contributionRequestsRef() {
  return adminDb.collection("contribution_requests");
}

function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate?: () => Date }).toDate?.();
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function stripUndefined(
  value: Record<string, unknown>,
): Record<string, unknown> {
  for (const key of Object.keys(value)) {
    if (value[key] === undefined) {
      delete value[key];
    }
  }
  return value;
}

function toExternalProjectRef(
  doc: DocumentSnapshot,
  builderId: string,
): ExternalProjectRef {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    title: (data["title"] as string | undefined) ?? "",
    description: data["description"] as string | undefined,
    sourceUrl: data["sourceUrl"] as string | undefined,
    githubRepoUrl: data["githubRepoUrl"] as string | undefined,
    ownerEmail: data["ownerEmail"] as string | undefined,
    ownerName: data["ownerName"] as string | undefined,
    canonicalOwnerId: data["canonicalOwnerId"] as string | undefined,
    canonicalProjectId: data["canonicalProjectId"] as string | undefined,
    ownershipStatus:
      (data["ownershipStatus"] as ExternalProjectRef["ownershipStatus"]) ??
      "unclaimed",
    createdAt: toDate(data["createdAt"]) ?? new Date(),
    updatedAt: toDate(data["updatedAt"]) ?? new Date(),
  };
}

function toContributionRequest(doc: DocumentSnapshot): ContributionRequest {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    requesterId: (data["requesterId"] as string | undefined) ?? "",
    externalProjectRefId:
      (data["externalProjectRefId"] as string | undefined) ?? "",
    workEntryIds: (data["workEntryIds"] as string[] | undefined) ?? [],
    ownerEmail: (data["ownerEmail"] as string | undefined) ?? "",
    ownerName: data["ownerName"] as string | undefined,
    tokenHash: (data["tokenHash"] as string | undefined) ?? "",
    tokenExpiresAt: toDate(data["tokenExpiresAt"]) ?? new Date(),
    status:
      (data["status"] as ContributionRequest["status"] | undefined) ?? "draft",
    canonicalOwnerId: data["canonicalOwnerId"] as string | undefined,
    canonicalProjectId: data["canonicalProjectId"] as string | undefined,
    confirmedRole: data["confirmedRole"] as ProjectRole | undefined,
    declinedReason: data["declinedReason"] as string | undefined,
    createdAt: toDate(data["createdAt"]) ?? new Date(),
    updatedAt: toDate(data["updatedAt"]) ?? new Date(),
    requestedAt: toDate(data["requestedAt"]),
    reviewedAt: toDate(data["reviewedAt"]),
  };
}

export async function createExternalProjectRef(
  builderId: string,
  data: {
    title: string;
    description?: string;
    sourceUrl?: string;
    githubRepoUrl?: string;
    ownerEmail?: string;
    ownerName?: string;
  },
): Promise<ExternalProjectRef> {
  const ref = externalProjectRefsRef(builderId).doc();
  const payload = stripUndefined({
    builderId,
    title: data.title.trim().slice(0, 200),
    description: data.description?.trim().slice(0, 2000),
    sourceUrl: data.sourceUrl?.trim(),
    githubRepoUrl: data.githubRepoUrl?.trim(),
    ownerEmail: data.ownerEmail?.trim().toLowerCase(),
    ownerName: data.ownerName?.trim().slice(0, 120),
    ownershipStatus: data.ownerEmail ? "owner_requested" : "unclaimed",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await ref.set(payload);

  return {
    id: ref.id,
    builderId,
    title: payload["title"] as string,
    description: payload["description"] as string | undefined,
    sourceUrl: payload["sourceUrl"] as string | undefined,
    githubRepoUrl: payload["githubRepoUrl"] as string | undefined,
    ownerEmail: payload["ownerEmail"] as string | undefined,
    ownerName: payload["ownerName"] as string | undefined,
    ownershipStatus: payload[
      "ownershipStatus"
    ] as ExternalProjectRef["ownershipStatus"],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function getExternalProjectRefs(
  builderId: string,
): Promise<ExternalProjectRef[]> {
  const snap = await externalProjectRefsRef(builderId)
    .orderBy("updatedAt", "desc")
    .limit(50)
    .get();
  return snap.docs.map((doc) => toExternalProjectRef(doc, builderId));
}

export async function getExternalProjectRef(
  builderId: string,
  id: string,
): Promise<ExternalProjectRef | null> {
  const doc = await externalProjectRefsRef(builderId).doc(id).get();
  return doc.exists ? toExternalProjectRef(doc, builderId) : null;
}

export async function updateExternalProjectRef(
  builderId: string,
  id: string,
  updates: Partial<
    Pick<
      ExternalProjectRef,
      | "title"
      | "description"
      | "sourceUrl"
      | "githubRepoUrl"
      | "ownerEmail"
      | "ownerName"
      | "ownershipStatus"
    >
  >,
): Promise<void> {
  await externalProjectRefsRef(builderId)
    .doc(id)
    .update(
      stripUndefined({
        ...updates,
        updatedAt: FieldValue.serverTimestamp(),
      }),
    );
}

export async function createContributionRequest(
  requesterId: string,
  data: {
    externalProjectRefId: string;
    workEntryIds?: string[];
    ownerEmail: string;
    ownerName?: string;
  },
): Promise<{ request: ContributionRequest; token: string }> {
  const externalRef = await getExternalProjectRef(
    requesterId,
    data.externalProjectRefId,
  );
  if (!externalRef) {
    throw new Error("External project context not found");
  }

  const token = nanoid(32);
  const now = new Date();
  const tokenExpiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const ref = contributionRequestsRef().doc();
  const payload = stripUndefined({
    requesterId,
    externalProjectRefId: data.externalProjectRefId,
    workEntryIds: data.workEntryIds ?? [],
    ownerEmail: data.ownerEmail.trim().toLowerCase(),
    ownerName: data.ownerName?.trim().slice(0, 120),
    tokenHash: tokenHash(token),
    tokenExpiresAt,
    status: "owner_requested",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    requestedAt: FieldValue.serverTimestamp(),
  });

  await ref.set(payload);
  await updateExternalProjectRef(requesterId, data.externalProjectRefId, {
    ownerEmail: payload["ownerEmail"] as string,
    ownerName: payload["ownerName"] as string | undefined,
    ownershipStatus: "owner_requested",
  });

  return {
    token,
    request: {
      id: ref.id,
      requesterId,
      externalProjectRefId: data.externalProjectRefId,
      workEntryIds: data.workEntryIds ?? [],
      ownerEmail: payload["ownerEmail"] as string,
      ownerName: payload["ownerName"] as string | undefined,
      tokenHash: payload["tokenHash"] as string,
      tokenExpiresAt,
      status: "owner_requested",
      createdAt: now,
      updatedAt: now,
      requestedAt: now,
    },
  };
}

export async function getContributionRequestsForRequester(
  requesterId: string,
): Promise<ContributionRequest[]> {
  const snap = await contributionRequestsRef()
    .where("requesterId", "==", requesterId)
    .orderBy("updatedAt", "desc")
    .limit(50)
    .get();
  return snap.docs.map(toContributionRequest);
}

export async function updateContributionRequest(
  requesterId: string,
  id: string,
  updates: { status?: "revoked"; declinedReason?: string },
): Promise<void> {
  const doc = await contributionRequestsRef().doc(id).get();
  if (!doc.exists) {
    throw new Error("Contribution request not found");
  }
  const request = toContributionRequest(doc);
  if (request.requesterId !== requesterId) {
    throw new Error("Contribution request not found");
  }
  await contributionRequestsRef()
    .doc(id)
    .update(
      stripUndefined({
        status: updates.status,
        declinedReason: updates.declinedReason,
        updatedAt: FieldValue.serverTimestamp(),
      }),
    );
}
