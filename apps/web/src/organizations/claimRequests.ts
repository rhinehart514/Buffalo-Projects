import "server-only";

import { createHash } from "node:crypto";

import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { adminDb } from "@/services/firebaseAdmin";

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//iu.test(value), "URL must use HTTP or HTTPS")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return !parsed.username && !parsed.password;
    } catch {
      return false;
    }
  }, "URL credentials are not allowed");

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
    evidenceUrls: z.array(httpUrlSchema).max(10).default([]),
  })
  .strict();

const claimRequestStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "withdrawn",
]);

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
    evidenceUrls: z.array(httpUrlSchema).max(10),
    status: claimRequestStatusSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
    reviewedAt: timestampSchema.nullable(),
    reviewedBy: z.string().trim().min(1).max(200).nullable(),
    revision: z.number().int().positive(),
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
  readonly claimantSubjectId: string;
  readonly claimantEmail: string;
  readonly reason: string;
  readonly evidenceUrls: readonly string[];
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
  getPendingForSubject(
    organizationId: string,
    subjectId: string,
  ): Promise<OrganizationClaimRequest | null>;
}

export type OrganizationClaimRequestErrorCode =
  | "invalid_input"
  | "already_exists"
  | "invalid_record"
  | "repository_error";

export class OrganizationClaimRequestError extends Error {
  constructor(
    readonly code: OrganizationClaimRequestErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "OrganizationClaimRequestError";
  }
}

export const ORGANIZATION_CLAIM_REQUESTS_COLLECTION =
  "organizationClaimRequestsV1" as const;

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
    claimantSubjectId,
    claimantEmail,
    reason: parsed.reason,
    evidenceUrls: parsed.evidenceUrls,
    now: input.now,
  };
}

function requestDocumentData(
  request: OrganizationClaimRequest,
): Record<string, unknown> {
  return { ...organizationClaimRequestSchema.parse(request) };
}

export function createOrganizationClaimRequestStore(
  db: Firestore = adminDb,
): OrganizationClaimRequestStore {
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
      const now = timestampValue(input.now);

      try {
        return await db.runTransaction(async (transaction) => {
          const existing = requestFromSnapshot(await transaction.get(ref));
          if (existing) {
            if (existing.status === "pending") {
              return { request: existing, created: false };
            }
            throw new OrganizationClaimRequestError(
              "already_exists",
              "A prior Organization claim request has already been reviewed",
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
            revision: 1,
          });
          transaction.create(ref, requestDocumentData(request));
          return { request, created: true };
        });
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
      const normalizedOrganizationId = organizationId.trim();
      const normalizedSubjectId = subjectId.trim();
      if (!normalizedOrganizationId || !normalizedSubjectId) {
        return null;
      }
      const request = await this.get(
        claimRequestId(normalizedOrganizationId, normalizedSubjectId),
      );
      return request?.status === "pending" ? request : null;
    },
  };
}

export function organizationClaimRequestId(
  organizationId: string,
  subjectId: string,
): string {
  return claimRequestId(organizationId, subjectId);
}
