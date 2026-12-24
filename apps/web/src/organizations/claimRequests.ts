import "server-only";

import { createHash } from "node:crypto";

import {
  organizationGrantSchema,
  organizationRecordSchema,
  organizationRevisionSchema,
} from "@buffalo/schema";
import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { isClaimable } from "./claimRules";
import { invalidateOrganizationPublicReads } from "./invalidation";
import { createOrganizationOfferings } from "./offerings";
import { ORGANIZATION_CLAIM_REQUESTS_COLLECTION } from "./personalData";
import { credentialFreeHttpUrlSchema } from "./urls";

import {
  freezeOrganizationRecord,
  type OrganizationGrantV1,
  type OrganizationRecordV1,
  type OrganizationRevisionV1,
} from "@/organizationRecord/contracts";
import {
  jobPostingSchema,
  type JobPosting,
} from "@/organizationRecord/offeringContracts";
import { isOrganizationGrantActive } from "@/organizationRecord/policy";
import {
  organizationDocumentData,
  organizationFromSnapshot,
} from "@/organizationRecord/repository";
import {
  ORGANIZATIONS_COLLECTION,
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATION_REVISIONS_SUBCOLLECTION,
  ORGANIZATION_SLUG_CLAIMS_COLLECTION,
} from "@/organizationRecord/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** Claims change public stewardship; refresh the public read model on commit. */
async function afterOrganizationWrite<T>(write: Promise<T>): Promise<T> {
  const result = await write;
  invalidateOrganizationPublicReads();
  return result;
}

const timestampSchema = z
  .string()
  .trim()
  .refine(
    (value) => Number.isFinite(Date.parse(value)),
    "Expected a valid timestamp",
  );

/** Wire input for a review request. Identity and email are server supplied. */
export const organizationClaimRequestInputSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(2_000),
    evidenceUrls: z.array(credentialFreeHttpUrlSchema).max(10).default([]),
  })
  .strict();

const claimRequestStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "withdrawn",
]);

const reviewClaimRequestInputSchema = z
  .object({
    requestId: z.string().trim().min(1).max(200),
    reviewerId: z.string().trim().min(1).max(200),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().min(1).max(1_000),
    now: z.union([z.date(), z.string()]).optional(),
  })
  .strict();

const organizationSlugReservationSchema = z
  .object({ organizationId: z.string().trim().min(1).max(200) })
  .passthrough();

/** Jobs one request may hold while it waits. */
export const MAX_CLAIM_POSTINGS = 10;

/** Persisted review record. It can never itself grant Organization access. */
export const organizationClaimRequestSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().trim().min(1).max(200),
    organizationId: z.string().trim().min(1).max(200),
    organizationSlug: z.string().trim().min(1).max(160),
    organizationRevision: z.number().int().nonnegative(),
    claimantSubjectId: z.string().trim().min(1).max(200),
    claimantEmail: z.string().email().nullable(),
    claimantEmailVerified: z.literal(true),
    reason: z.string().trim().min(1).max(2_000),
    evidenceUrls: z.array(credentialFreeHttpUrlSchema).max(10),
    status: claimRequestStatusSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
    reviewedAt: timestampSchema.nullable(),
    reviewedBy: z.string().trim().min(1).max(200).nullable(),
    reviewReason: z.string().trim().min(1).max(1_000).nullable().default(null),
    revision: z.number().int().positive(),
    /** Jobs written with the request. They go live when it is approved. */
    postings: z.array(jobPostingSchema).max(MAX_CLAIM_POSTINGS).default([]),
  })
  .strict();

export type OrganizationClaimRequestInput = z.infer<
  typeof organizationClaimRequestInputSchema
>;
export type OrganizationClaimRequest = z.infer<
  typeof organizationClaimRequestSchema
>;

export interface CreatePendingOrganizationClaimRequestInput {
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationRevision: number;
  readonly organization: OrganizationRecordV1;
  readonly claimantSubjectId: string;
  readonly claimantEmail: string;
  readonly reason: string;
  readonly evidenceUrls: readonly string[];
  /** A job to publish once the request is approved. */
  readonly posting?: JobPosting | undefined;
  readonly now?: Date | string;
}

export interface CreatePendingOrganizationClaimRequestResult {
  readonly request: OrganizationClaimRequest;
  readonly created: boolean;
}

export interface OrganizationClaimRequestStore {
  createPending(
    input: CreatePendingOrganizationClaimRequestInput,
  ): Promise<CreatePendingOrganizationClaimRequestResult>;
  get(id: string): Promise<OrganizationClaimRequest | null>;
  getForSubject(
    organizationId: string,
    subjectId: string,
  ): Promise<OrganizationClaimRequest | null>;
  listPending(limit?: number): Promise<readonly OrganizationClaimRequest[]>;
  /** Every request one person made, newest first, so they always learn the outcome. */
  listForSubject(
    subjectId: string,
  ): Promise<readonly OrganizationClaimRequest[]>;
  review(input: ReviewOrganizationClaimRequestInput): Promise<{
    readonly request: OrganizationClaimRequest;
    readonly organization: OrganizationRecordV1;
    readonly grant: OrganizationGrantV1 | null;
    readonly changed: boolean;
  }>;
  getPendingForSubject(
    organizationId: string,
    subjectId: string,
  ): Promise<OrganizationClaimRequest | null>;
  /**
   * The person takes back their own pending request: it is deleted, and the
   * page's change log keeps that a request was made and withdrawn, by nobody
   * named. Only the request's own claimant reaches it (its id is theirs).
   */
  withdraw(input: {
    readonly organizationId: string;
    readonly subjectId: string;
    readonly now?: Date | string;
  }): Promise<OrganizationClaimRequest>;
  /** Account deletion: every request the person made goes, pending ones withdrawn first. */
  forgetSubject(
    subjectId: string,
    now?: Date | string,
  ): Promise<{ readonly requestsDeleted: number }>;
}

export type OrganizationClaimRequestErrorCode =
  | "invalid_input"
  | "already_exists"
  | "invalid_record"
  | "conflict"
  | "unavailable"
  | "repository_error";

export interface ReviewOrganizationClaimRequestInput {
  readonly requestId: string;
  readonly reviewerId: string;
  readonly decision: "approve" | "reject";
  readonly reason: string;
  readonly now?: Date | string;
}

export class OrganizationClaimRequestError extends Error {
  constructor(
    readonly code: OrganizationClaimRequestErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "OrganizationClaimRequestError";
  }

  /** Someone already keeps the page, or this request was already decided. */
  get pageTaken(): boolean {
    return this.code === "unavailable" || this.code === "already_exists";
  }
}

/** Who a change-log entry names once its claimant withdrew or left: nobody. */
export const FORMER_CLAIMANT_ACTOR = "former-claimant" as const;

function claimRequestId(organizationId: string, subjectId: string): string {
  const digest = createHash("sha256")
    .update(`${organizationId.trim()}:${subjectId.trim()}`)
    .digest("hex")
    .slice(0, 32);
  return `claim-${digest}`;
}

function timestampValue(value: Date | string | undefined): string {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  if (Number.isNaN(date.getTime())) {
    throw new OrganizationClaimRequestError(
      "invalid_input",
      "Claim request timestamp is invalid",
    );
  }
  return date.toISOString();
}

function requestFromSnapshot(
  snapshot: DocumentSnapshot,
): OrganizationClaimRequest | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    return organizationClaimRequestSchema.parse({
      ...(snapshot.data() ?? {}),
      id: snapshot.id,
    });
  } catch (error) {
    throw new OrganizationClaimRequestError(
      "invalid_record",
      `Claim request ${snapshot.id} is malformed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

function normalizedInput(
  input: CreatePendingOrganizationClaimRequestInput,
): CreatePendingOrganizationClaimRequestInput {
  const parsed = organizationClaimRequestInputSchema.parse({
    schemaVersion: 1,
    expectedRevision: input.organizationRevision,
    reason: input.reason,
    evidenceUrls: input.evidenceUrls,
  });
  const claimantSubjectId = input.claimantSubjectId.trim();
  const claimantEmail = input.claimantEmail.trim().toLowerCase();
  const organizationId = input.organizationId.trim();
  const organizationSlug = input.organizationSlug.trim();
  if (
    !claimantSubjectId ||
    !claimantEmail ||
    !organizationId ||
    !organizationSlug
  ) {
    throw new OrganizationClaimRequestError(
      "invalid_input",
      "Claim request identity is incomplete",
    );
  }
  return {
    organizationId,
    organizationSlug,
    organizationRevision: parsed.expectedRevision,
    organization: freezeOrganizationRecord(
      organizationRecordSchema.parse(input.organization),
    ),
    claimantSubjectId,
    claimantEmail,
    reason: parsed.reason,
    evidenceUrls: parsed.evidenceUrls,
    posting: input.posting && jobPostingSchema.parse(input.posting),
    now: input.now,
  };
}

/** The waiting request with one more job on it; itself when it holds it. */
function withPosting(
  request: OrganizationClaimRequest,
  posting: JobPosting | undefined,
  now: string,
): OrganizationClaimRequest {
  if (!posting || request.postings.some(({ id }) => id === posting.id)) {
    return request;
  }
  if (request.postings.length >= MAX_CLAIM_POSTINGS) {
    throw new OrganizationClaimRequestError(
      "conflict",
      "This request already holds as many jobs as it can",
    );
  }
  return {
    ...request,
    postings: [...request.postings, posting],
    updatedAt: now,
    revision: request.revision + 1,
  };
}

function requestDocumentData(
  request: OrganizationClaimRequest,
): OrganizationClaimRequest {
  return organizationClaimRequestSchema.parse(request);
}

function revisionDocumentData(
  organization: OrganizationRecordV1,
  actorId: string,
  reason: string,
  changedFields: readonly string[],
  requestId: string,
  occurredAt: string,
): OrganizationRevisionV1 {
  return organizationRevisionSchema.parse({
    schemaVersion: 1,
    id: `revision-${organization.revision}-${requestId}`,
    organizationId: organization.id,
    aggregateRevision: organization.revision,
    actorId,
    reason,
    changedFields,
    requestId,
    sourceReferences: [],
    occurredAt,
  });
}

/** Asked for through Add an organization and never public since. */
function neverPublished(organization: OrganizationRecordV1): boolean {
  return (
    organization.lifecycle === "inactive" &&
    organization.identityState === "provisional" &&
    organization.stewardship !== "stewarded" &&
    organization.stewardship !== "disputed" &&
    organization.revision <= 1
  );
}

function grantDocumentData(grant: OrganizationGrantV1): OrganizationGrantV1 {
  return organizationGrantSchema.parse(grant);
}

function grantFromSnapshot(
  snapshot: DocumentSnapshot,
): OrganizationGrantV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  return organizationGrantSchema.parse({
    ...(snapshot.data() ?? {}),
    id: snapshot.id,
  });
}

/**
 * Delete one request inside a transaction. A pending one is withdrawn first:
 * an Organization left with no other pending request is open again, and one
 * that only existed because of this request (asked for through Add an
 * organization, never live) goes with it. Entries the claimant wrote in the
 * page's change log stay, naming nobody. Returns the Organization to delete
 * the rest of, if any.
 */
async function forgetRequest(
  transaction: Transaction,
  db: Firestore,
  request: OrganizationClaimRequest,
  now: string,
): Promise<DocumentReference | null> {
  const requestRef = db
    .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
    .doc(request.id);
  const organizationRef = db
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(request.organizationId);
  const [organizationSnapshot, claimSnapshots, entrySnapshots, grantSnapshots] =
    await Promise.all([
      transaction.get(organizationRef),
      transaction.get(
        db
          .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
          .where("organizationId", "==", request.organizationId),
      ),
      transaction.get(
        organizationRef
          .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
          .where("requestId", "==", request.id),
      ),
      transaction.get(
        organizationRef.collection(ORGANIZATION_GRANTS_SUBCOLLECTION),
      ),
    ]);
  const organization = organizationFromSnapshot(organizationSnapshot);
  const slugRef = organization
    ? db.collection(ORGANIZATION_SLUG_CLAIMS_COLLECTION).doc(organization.slug)
    : null;
  const slugSnapshot = slugRef ? await transaction.get(slugRef) : null;

  transaction.delete(requestRef);
  if (!organization) {
    return null;
  }
  const otherPending = claimSnapshots.docs.some(
    (snapshot) =>
      snapshot.id !== request.id && snapshot.data()["status"] === "pending",
  );
  const pendingOnlyForThis =
    request.status === "pending" &&
    !otherPending &&
    organization.stewardship === "pending";
  if (
    pendingOnlyForThis &&
    neverPublished(organization) &&
    grantSnapshots.docs.length === 0
  ) {
    transaction.delete(organizationRef);
    if (
      slugRef &&
      slugSnapshot?.data()?.["organizationId"] === organization.id
    ) {
      transaction.delete(slugRef);
    }
    return organizationRef;
  }
  for (const entry of entrySnapshots.docs) {
    if (entry.data()["actorId"] === request.claimantSubjectId) {
      transaction.update(entry.ref, { actorId: FORMER_CLAIMANT_ACTOR });
    }
  }
  if (pendingOnlyForThis) {
    const reopened = freezeOrganizationRecord(
      organizationRecordSchema.parse({
        ...organization,
        stewardship: "unclaimed",
        updatedAt: now,
        revision: organization.revision + 1,
      }),
    );
    transaction.update(organizationRef, organizationDocumentData(reopened));
    transaction.set(
      organizationRef
        .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
        .doc(`revision-${reopened.revision}-${request.id}`),
      revisionDocumentData(
        reopened,
        FORMER_CLAIMANT_ACTOR,
        "Stewardship request withdrawn",
        ["stewardship"],
        request.id,
        now,
      ),
    );
  }
  return null;
}

export function createOrganizationClaimRequestStore(
  db: Firestore = adminDb,
): OrganizationClaimRequestStore {
  /**
   * Whoever approves a request, the jobs written with it go live as the
   * claimant's. One that can't be published stays on the request and never
   * takes the approval back.
   */
  async function publishPostings(
    request: OrganizationClaimRequest,
  ): Promise<void> {
    const offerings = createOrganizationOfferings(db);
    for (const posting of request.postings) {
      await offerings
        .post(
          request.organizationId,
          {
            uid: request.claimantSubjectId,
            email: request.claimantEmail,
            emailVerified: true,
            isAdmin: false,
          },
          posting,
        )
        .catch(() =>
          logger.error("A job on an approved claim could not be published", {
            organizationId: request.organizationId,
            postingId: posting.id,
          }),
        );
    }
  }

  return {
    async createPending(
      rawInput: CreatePendingOrganizationClaimRequestInput,
    ): Promise<CreatePendingOrganizationClaimRequestResult> {
      let input: CreatePendingOrganizationClaimRequestInput;
      try {
        input = normalizedInput(rawInput);
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "invalid_input",
          error instanceof Error ? error.message : "Claim request is invalid",
        );
      }

      const id = claimRequestId(input.organizationId, input.claimantSubjectId);
      const ref = db.collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION).doc(id);
      const organizationRef = db
        .collection(ORGANIZATIONS_COLLECTION)
        .doc(input.organizationId);
      const slugReservationRef = db
        .collection(ORGANIZATION_SLUG_CLAIMS_COLLECTION)
        .doc(input.organizationSlug);
      const now = timestampValue(input.now);

      try {
        return await afterOrganizationWrite(
          db.runTransaction(async (transaction) => {
            const [claimSnapshot, organizationSnapshot, slugSnapshot] =
              await Promise.all([
                transaction.get(ref),
                transaction.get(organizationRef),
                transaction.get(slugReservationRef),
              ]);
            const existing = requestFromSnapshot(claimSnapshot);
            if (existing) {
              if (existing.status === "pending") {
                const request = withPosting(existing, input.posting, now);
                if (request !== existing) {
                  transaction.set(ref, requestDocumentData(request));
                }
                return { request, created: false };
              }
              throw new OrganizationClaimRequestError(
                "already_exists",
                "A prior Organization claim request has already been reviewed",
              );
            }

            const persistedOrganization =
              organizationFromSnapshot(organizationSnapshot);
            const slugReservation = slugSnapshot.exists
              ? organizationSlugReservationSchema.safeParse(slugSnapshot.data())
              : null;
            if (
              slugReservation &&
              (!slugReservation.success ||
                slugReservation.data.organizationId !== input.organizationId)
            ) {
              throw new OrganizationClaimRequestError(
                "conflict",
                "Organization slug is reserved by another record",
              );
            }
            const organization = persistedOrganization ?? input.organization;
            if (
              organization.id !== input.organizationId ||
              organization.slug !== input.organizationSlug ||
              organization.revision !== input.organizationRevision
            ) {
              throw new OrganizationClaimRequestError(
                "conflict",
                "Organization changed; reload before retrying",
              );
            }
            if (!isClaimable(organization)) {
              throw new OrganizationClaimRequestError(
                "unavailable",
                "Organization stewardship is not available",
              );
            }

            const request = organizationClaimRequestSchema.parse({
              schemaVersion: 1,
              id,
              organizationId: input.organizationId,
              organizationSlug: input.organizationSlug,
              organizationRevision: input.organizationRevision,
              claimantSubjectId: input.claimantSubjectId,
              claimantEmail: input.claimantEmail,
              claimantEmailVerified: true,
              reason: input.reason,
              evidenceUrls: input.evidenceUrls,
              status: "pending",
              createdAt: now,
              updatedAt: now,
              reviewedAt: null,
              reviewedBy: null,
              reviewReason: null,
              revision: 1,
              postings: input.posting ? [input.posting] : [],
            });
            const pendingOrganization = freezeOrganizationRecord(
              organizationRecordSchema.parse({
                ...organization,
                stewardship: "pending",
                updatedAt: now,
                revision: organization.revision + 1,
              }),
            );
            transaction.create(ref, requestDocumentData(request));
            if (organization.stewardship === "pending") {
              // Other claimants can enter the same review queue without changing
              // the organization's revision or disturbing earlier requests.
            } else if (persistedOrganization) {
              transaction.update(
                organizationRef,
                organizationDocumentData(pendingOrganization),
              );
            } else {
              transaction.create(
                organizationRef,
                organizationDocumentData(pendingOrganization),
              );
            }
            if (!slugReservation) {
              transaction.create(slugReservationRef, {
                organizationId: pendingOrganization.id,
                claimedAt: now,
              });
            }
            if (organization.stewardship !== "pending") {
              transaction.set(
                organizationRef
                  .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
                  .doc(`revision-${pendingOrganization.revision}-${id}`),
                revisionDocumentData(
                  pendingOrganization,
                  input.claimantSubjectId,
                  "Stewardship request submitted for review",
                  ["stewardship"],
                  id,
                  now,
                ),
              );
            }
            return { request, created: true };
          }),
        );
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "repository_error",
          "Claim request could not be saved",
        );
      }
    },

    async get(id: string): Promise<OrganizationClaimRequest | null> {
      const normalized = id.trim();
      if (!normalized || normalized.length > 200 || normalized.includes("/")) {
        return null;
      }
      try {
        return requestFromSnapshot(
          await db
            .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
            .doc(normalized)
            .get(),
        );
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "repository_error",
          "Claim request could not be read",
        );
      }
    },

    async getPendingForSubject(
      organizationId: string,
      subjectId: string,
    ): Promise<OrganizationClaimRequest | null> {
      const request = await this.getForSubject(organizationId, subjectId);
      return request?.status === "pending" ? request : null;
    },

    async withdraw(input) {
      const subjectId = input.subjectId.trim();
      const organizationId = input.organizationId.trim();
      if (!subjectId || !organizationId) {
        throw new OrganizationClaimRequestError(
          "invalid_input",
          "Claim request identity is incomplete",
        );
      }
      const now = timestampValue(input.now);
      const requestRef = db
        .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
        .doc(claimRequestId(organizationId, subjectId));
      let withdrawn: {
        request: OrganizationClaimRequest;
        leftover: DocumentReference | null;
      };
      try {
        withdrawn = await afterOrganizationWrite(
          db.runTransaction(async (transaction) => {
            const request = requestFromSnapshot(
              await transaction.get(requestRef),
            );
            if (!request || request.claimantSubjectId !== subjectId) {
              throw new OrganizationClaimRequestError(
                "unavailable",
                "There is no request of yours to withdraw",
              );
            }
            if (request.status !== "pending") {
              throw new OrganizationClaimRequestError(
                "conflict",
                "Claim request has already been reviewed",
              );
            }
            return {
              request,
              leftover: await forgetRequest(transaction, db, request, now),
            };
          }),
        );
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "repository_error",
          "Claim request could not be withdrawn",
        );
      }
      if (withdrawn.leftover) {
        await db.recursiveDelete(withdrawn.leftover);
      }
      return withdrawn.request;
    },

    async forgetSubject(subjectId, rawNow) {
      const normalized = subjectId.trim();
      if (!normalized) {
        return { requestsDeleted: 0 };
      }
      const now = timestampValue(rawNow);
      const snapshot = await db
        .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
        .where("claimantSubjectId", "==", normalized)
        .get();
      let requestsDeleted = 0;
      for (const document of snapshot.docs) {
        const leftover = await afterOrganizationWrite(
          db.runTransaction(async (transaction) => {
            const current = await transaction.get(document.ref);
            if (!current.exists) {
              return null;
            }
            const parsed = organizationClaimRequestSchema.safeParse({
              ...(current.data() ?? {}),
              id: current.id,
            });
            if (!parsed.success) {
              // Unreadable, but still the person's: it goes all the same.
              transaction.delete(document.ref);
              return null;
            }
            return forgetRequest(transaction, db, parsed.data, now);
          }),
        );
        if (leftover) {
          await db.recursiveDelete(leftover);
        }
        requestsDeleted += 1;
      }
      return { requestsDeleted };
    },

    async getForSubject(
      organizationId: string,
      subjectId: string,
    ): Promise<OrganizationClaimRequest | null> {
      const normalizedOrganizationId = organizationId.trim();
      const normalizedSubjectId = subjectId.trim();
      if (!normalizedOrganizationId || !normalizedSubjectId) {
        return null;
      }
      return this.get(
        claimRequestId(normalizedOrganizationId, normalizedSubjectId),
      );
    },

    async listForSubject(
      subjectId: string,
    ): Promise<readonly OrganizationClaimRequest[]> {
      const normalizedSubjectId = subjectId.trim();
      if (!normalizedSubjectId) {
        return [];
      }
      const snapshot = await db
        .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
        .where("claimantSubjectId", "==", normalizedSubjectId)
        .limit(50)
        .get();
      return snapshot.docs
        .map((document) => requestFromSnapshot(document))
        .filter(
          (request): request is OrganizationClaimRequest => request !== null,
        )
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    },

    async listPending(
      limit = 100,
    ): Promise<readonly OrganizationClaimRequest[]> {
      const boundedLimit = Math.min(Math.max(Math.trunc(limit), 1), 200);
      try {
        const snapshot = await db
          .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
          .where("status", "==", "pending")
          .limit(boundedLimit)
          .get();
        return snapshot.docs
          .map((document) => requestFromSnapshot(document))
          .filter(
            (request): request is OrganizationClaimRequest => request !== null,
          )
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "repository_error",
          "Claim requests could not be listed",
        );
      }
    },

    async review(rawInput: ReviewOrganizationClaimRequestInput) {
      const input = reviewClaimRequestInputSchema.parse(rawInput);
      const now = timestampValue(input.now);
      const requestRef = db
        .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
        .doc(input.requestId);
      try {
        const reviewed = await afterOrganizationWrite(
          db.runTransaction(async (transaction) => {
            const requestSnapshot = await transaction.get(requestRef);
            const currentRequest = requestFromSnapshot(requestSnapshot);
            if (!currentRequest) {
              throw new OrganizationClaimRequestError(
                "unavailable",
                "Claim request is unavailable",
              );
            }
            const organizationRef = db
              .collection(ORGANIZATIONS_COLLECTION)
              .doc(currentRequest.organizationId);
            const grantId = `grant:${currentRequest.id}`;
            const grantRef = organizationRef
              .collection(ORGANIZATION_GRANTS_SUBCOLLECTION)
              .doc(grantId);
            const [organizationSnapshot, grantSnapshot, grantSnapshots] =
              await Promise.all([
                transaction.get(organizationRef),
                transaction.get(grantRef),
                transaction.get(
                  organizationRef.collection(ORGANIZATION_GRANTS_SUBCOLLECTION),
                ),
              ]);
            const organization = organizationFromSnapshot(organizationSnapshot);
            if (!organization) {
              throw new OrganizationClaimRequestError(
                "unavailable",
                "Organization is unavailable",
              );
            }
            const currentGrant = grantFromSnapshot(grantSnapshot);
            const grants = grantSnapshots.docs
              .map(grantFromSnapshot)
              .filter((grant) => grant !== null);
            // An invitation may have granted access while this claim awaited review.
            // Reuse that person's grant so approval cannot create competing authority.
            const existingPersonGrant = grants.find(
              (grant) =>
                grant.organizationId === organization.id &&
                grant.subjectKind === "person" &&
                grant.subjectId === currentRequest.claimantSubjectId &&
                isOrganizationGrantActive(grant, now),
            );
            const nextStatus =
              input.decision === "approve" ? "approved" : "rejected";
            if (currentRequest.status === nextStatus) {
              return {
                request: currentRequest,
                organization,
                grant: currentGrant ?? existingPersonGrant ?? null,
                changed: false,
              };
            }
            if (currentRequest.status !== "pending") {
              throw new OrganizationClaimRequestError(
                "conflict",
                "Claim request has already been reviewed",
              );
            }
            if (
              organization.stewardship !== "pending" &&
              organization.stewardship !== "unclaimed" &&
              organization.stewardship !== "stewarded"
            ) {
              throw new OrganizationClaimRequestError(
                "conflict",
                "Organization stewardship changed before review",
              );
            }

            // Read ownership and competing claims before any transaction writes.
            // Approval uses current authority, including grant expiry and revocation.
            const claimSnapshots = await transaction.get(
              db
                .collection(ORGANIZATION_CLAIM_REQUESTS_COLLECTION)
                .where("organizationId", "==", organization.id),
            );
            const hasOwner = grants.some((grant) => {
              return (
                grant?.organizationId === organization.id &&
                grant.role === "owner" &&
                isOrganizationGrantActive(grant, now)
              );
            });
            const hasOtherPendingClaim = claimSnapshots.docs.some(
              (snapshot) =>
                snapshot.id !== currentRequest.id &&
                requestFromSnapshot(snapshot)?.status === "pending",
            );

            const nextRequest = organizationClaimRequestSchema.parse({
              ...currentRequest,
              status: nextStatus,
              reviewedAt: now,
              reviewedBy: input.reviewerId,
              reviewReason: input.reason,
              updatedAt: now,
              revision: currentRequest.revision + 1,
            });
            const nextOrganization = freezeOrganizationRecord(
              organizationRecordSchema.parse({
                ...organization,
                // A requested Organization that was never live goes live when
                // a person approves it: that review is the gate (ADR 0006).
                // A page its owner withdrew stays withdrawn.
                lifecycle:
                  input.decision === "approve" && neverPublished(organization)
                    ? "active"
                    : organization.lifecycle,
                stewardship:
                  input.decision === "approve"
                    ? "stewarded"
                    : organization.stewardship === "stewarded"
                      ? "stewarded"
                      : hasOtherPendingClaim
                        ? "pending"
                        : "unclaimed",
                updatedAt: now,
                revision: organization.revision + 1,
              }),
            );
            let grant: OrganizationGrantV1 | null = null;
            if (input.decision === "approve") {
              const role =
                existingPersonGrant?.role === "owner" || !hasOwner
                  ? "owner"
                  : "steward";
              if (existingPersonGrant) {
                grant = existingPersonGrant;
                if (existingPersonGrant.role !== role) {
                  grant = organizationGrantSchema.parse({
                    ...existingPersonGrant,
                    role,
                    issuerId: input.reviewerId,
                    updatedAt: now,
                    revision: existingPersonGrant.revision + 1,
                  });
                }
              } else {
                grant = organizationGrantSchema.parse({
                  schemaVersion: 1,
                  id: grantId,
                  organizationId: organization.id,
                  subjectId: currentRequest.claimantSubjectId,
                  subjectKind: "person",
                  role,
                  issuerId: input.reviewerId,
                  status: "active",
                  effectiveAt: now,
                  expiresAt: null,
                  revokedAt: null,
                  createdAt: now,
                  updatedAt: now,
                  revision: 1,
                });
              }
            }

            transaction.set(requestRef, requestDocumentData(nextRequest));
            transaction.update(
              organizationRef,
              organizationDocumentData(nextOrganization),
            );
            if (
              grant &&
              (!existingPersonGrant ||
                grant.revision !== existingPersonGrant.revision)
            ) {
              transaction.set(
                organizationRef
                  .collection(ORGANIZATION_GRANTS_SUBCOLLECTION)
                  .doc(grant.id),
                grantDocumentData(grant),
              );
            }
            transaction.set(
              organizationRef
                .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
                .doc(
                  `revision-${nextOrganization.revision}-${currentRequest.id}`,
                ),
              revisionDocumentData(
                nextOrganization,
                input.reviewerId,
                grant
                  ? `${input.reason}\nAssigned ${grant.role} role to approved claimant.`
                  : input.reason,
                ["stewardship", ...(grant ? ["grants"] : [])],
                currentRequest.id,
                now,
              ),
            );
            return {
              request: nextRequest,
              organization: nextOrganization,
              grant,
              changed: true,
            };
          }),
        );
        if (reviewed.request.status === "approved") {
          await publishPostings(reviewed.request);
        }
        return reviewed;
      } catch (error) {
        if (error instanceof OrganizationClaimRequestError) {
          throw error;
        }
        throw new OrganizationClaimRequestError(
          "repository_error",
          "Claim request could not be reviewed",
        );
      }
    },
  };
}

export function organizationClaimRequestId(
  organizationId: string,
  subjectId: string,
): string {
  return claimRequestId(organizationId, subjectId);
}
