import "server-only";

import {
  organizationAuthoredFieldsSchema,
  organizationGrantSchema,
  organizationIdentityResolutionSchema,
  organizationInvitationSchema,
  organizationRecordSchema,
  organizationRevisionSchema,
  organizationSourceConnectionSchema,
} from "@buffalo/schema";
import type {
  CollectionReference,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  Firestore,
} from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import {
  freezeOrganizationRecord,
  type OrganizationAuthoredFieldsV1,
  type OrganizationGrantV1,
  type OrganizationIdentityResolutionV1,
  type OrganizationInvitationV1,
  type OrganizationRecordV1,
  type OrganizationRevisionCommandV1,
  type OrganizationRevisionV1,
  type OrganizationSourceConnectionV1,
} from "./contracts";
import { validateOrganizationPolicy } from "./policy";
import {
  ORGANIZATIONS_COLLECTION,
  ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION,
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATION_INVITATIONS_SUBCOLLECTION,
  ORGANIZATION_SOURCES_SUBCOLLECTION,
  ORGANIZATION_REVISIONS_SUBCOLLECTION,
  ORGANIZATION_SLUG_CLAIMS_COLLECTION,
} from "./storagePaths";

import { adminDb } from "@/services/firebaseAdmin";

export type OrganizationRepositoryErrorCode =
  | "not_found"
  | "already_exists"
  | "revision_conflict"
  | "invalid_record"
  | "invalid_grant"
  | "invalid_invitation"
  | "invalid_source"
  | "invalid_resolution"
  | "duplicate_slug";

type OrganizationRepositoryErrorDetails =
  | Readonly<{ id: string }>
  | Readonly<{ expectedRevision: number; actualRevision: number }>
  | Readonly<{ slug: string }>
  | Readonly<{ cause: string }>
  | Readonly<{ organizationId: string; grantId: string }>;

export class OrganizationRepositoryError extends Error {
  constructor(
    readonly code: OrganizationRepositoryErrorCode,
    message: string,
    readonly details?: OrganizationRepositoryErrorDetails,
  ) {
    super(message);
    this.name = "OrganizationRepositoryError";
  }
}

export class OrganizationNotFoundError extends OrganizationRepositoryError {
  constructor(id: string) {
    super("not_found", `Organization ${id} was not found`, { id });
    this.name = "OrganizationNotFoundError";
  }
}

export class OrganizationAlreadyExistsError extends OrganizationRepositoryError {
  constructor(id: string) {
    super("already_exists", `Organization ${id} already exists`, { id });
    this.name = "OrganizationAlreadyExistsError";
  }
}

export class OrganizationRevisionConflictError extends OrganizationRepositoryError {
  constructor(id: string, expected: number, actual: number) {
    super(
      "revision_conflict",
      `Organization ${id} changed at revision ${actual}; expected ${expected}`,
      { id, expectedRevision: expected, actualRevision: actual },
    );
    this.name = "OrganizationRevisionConflictError";
  }
}

export interface OrganizationCreateOptions {
  readonly actorId: string;
  readonly reason?: string;
  readonly requestId?: string;
  readonly sourceReferences?: readonly string[];
  readonly now?: Date | string;
}

export interface OrganizationRepositoryMutationOptions extends OrganizationRevisionCommandV1 {
  readonly actorId: string;
  readonly now?: Date | string;
}

export interface OrganizationGrantMutationOptions extends Omit<
  OrganizationRevisionCommandV1,
  "changedFields"
> {
  readonly actorId: string;
  readonly changedFields?: readonly string[];
  readonly now?: Date | string;
}

/** Source connections grouped by Organization id. */
export interface OrganizationSourceConnectionIndex {
  readonly sources: Readonly<
    Record<string, readonly OrganizationSourceConnectionV1[]>
  >;
  /** Organizations whose source reads would fail individually. */
  readonly malformedOrganizationIds: readonly string[];
}

export interface OrganizationRepository {
  get(id: string): Promise<OrganizationRecordV1 | null>;
  getBySlug(slug: string): Promise<OrganizationRecordV1 | null>;
  list(): Promise<readonly OrganizationRecordV1[]>;
  create(
    record: OrganizationRecordV1,
    options: OrganizationCreateOptions,
  ): Promise<OrganizationRecordV1>;
  save(
    record: OrganizationRecordV1,
    options: OrganizationRepositoryMutationOptions,
  ): Promise<OrganizationRecordV1>;
  updateAuthoredFields(
    id: string,
    fields: OrganizationAuthoredFieldsV1,
    options: OrganizationRepositoryMutationOptions,
  ): Promise<OrganizationRecordV1>;
  listGrants(organizationId: string): Promise<readonly OrganizationGrantV1[]>;
  getGrant(
    organizationId: string,
    grantId: string,
  ): Promise<OrganizationGrantV1 | null>;
  upsertGrant(
    grant: OrganizationGrantV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly grant: OrganizationGrantV1;
  }>;
  revokeGrant(
    organizationId: string,
    grantId: string,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly grant: OrganizationGrantV1;
  }>;
  listSourceConnections(
    organizationId: string,
  ): Promise<readonly OrganizationSourceConnectionV1[]>;
  /** Optional batched read used by public list projections. */
  listAllSourceConnections?(): Promise<OrganizationSourceConnectionIndex>;
  saveSourceConnection(
    connection: OrganizationSourceConnectionV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly connection: OrganizationSourceConnectionV1;
  }>;
  listInvitations(
    organizationId: string,
  ): Promise<readonly OrganizationInvitationV1[]>;
  saveInvitation(
    invitation: OrganizationInvitationV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<OrganizationInvitationV1>;
  listRevisions(
    organizationId: string,
  ): Promise<readonly OrganizationRevisionV1[]>;
  getIdentityResolution(
    resolutionId: string,
  ): Promise<OrganizationIdentityResolutionV1 | null>;
  listIdentityResolutions(): Promise<
    readonly OrganizationIdentityResolutionV1[]
  >;
  saveIdentityResolution(
    resolution: OrganizationIdentityResolutionV1,
  ): Promise<OrganizationIdentityResolutionV1>;
}

function normalizedId(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      `${label} is required`,
    );
  }
  return normalized;
}

function timestampValue(value: Date | string | undefined): string {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  if (Number.isNaN(date.getTime())) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      "Mutation timestamp must be valid",
    );
  }
  return date.toISOString();
}

function safeDocumentId(value: string): string {
  return value.replaceAll("/", "_").slice(0, 500) || "request";
}

function mutationRevisionId(revision: number, requestId?: string): string {
  return requestId
    ? `revision-${revision}-${safeDocumentId(requestId)}`
    : `revision-${revision}`;
}

function organizationSlugClaim(db: Firestore, slug: string): DocumentReference {
  return db.collection(ORGANIZATION_SLUG_CLAIMS_COLLECTION).doc(slug);
}

function recordDocumentData(record: OrganizationRecordV1): DocumentData {
  const parsed = organizationRecordSchema.parse(record);
  const issues = validateOrganizationPolicy(parsed);
  if (issues.length > 0) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      issues.map(({ field, message }) => `${field}: ${message}`).join("; "),
    );
  }
  return { ...parsed };
}

/** A stored moment as ISO text, whether written as text, a Date or a Timestamp. */
const storedMoment = z
  .union([
    z.string(),
    z.date().transform((date) => date.toISOString()),
    z.instanceof(Timestamp).transform((time) => time.toDate().toISOString()),
  ])
  .nullable()
  .catch(null);
const storedEvidence = z
  .array(z.looseObject({ observedAt: storedMoment }).or(z.unknown()))
  .or(z.unknown());

function dataWithTimestamps(
  data: DocumentData,
  fields: readonly string[],
): DocumentData {
  const copy = { ...data };
  for (const field of fields) {
    if (field in copy) {
      const value = storedMoment.parse(copy[field]);
      if (value !== null) {
        copy[field] = value;
      }
    }
  }
  return copy;
}

export function organizationFromSnapshot(
  snapshot: DocumentSnapshot,
): OrganizationRecordV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    const candidate = dataWithTimestamps(snapshot.data() ?? {}, [
      "createdAt",
      "updatedAt",
    ]);
    candidate["id"] = snapshot.id;
    return freezeOrganizationRecord(organizationRecordSchema.parse(candidate));
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      `Organization ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

export function organizationDocumentData(
  record: OrganizationRecordV1,
): DocumentData {
  return recordDocumentData(record);
}

function grantDocumentData(grant: OrganizationGrantV1): DocumentData {
  try {
    return { ...organizationGrantSchema.parse(grant) };
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_grant",
      "Organization grant is malformed",
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function sourceDocumentData(
  source: OrganizationSourceConnectionV1,
): DocumentData {
  try {
    return { ...organizationSourceConnectionSchema.parse(source) };
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_source",
      "Organization source connection is malformed",
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function invitationDocumentData(
  invitation: OrganizationInvitationV1,
): DocumentData {
  try {
    return { ...organizationInvitationSchema.parse(invitation) };
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_invitation",
      "Organization invitation is malformed",
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function revisionDocumentData(revision: OrganizationRevisionV1): DocumentData {
  return { ...organizationRevisionSchema.parse(revision) };
}

function resolutionDocumentData(
  resolution: OrganizationIdentityResolutionV1,
): DocumentData {
  try {
    return { ...organizationIdentityResolutionSchema.parse(resolution) };
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_resolution",
      "Organization identity resolution is malformed",
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

export function parseGrantSnapshot(
  snapshot: DocumentSnapshot,
  organizationId: string,
): OrganizationGrantV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    return organizationGrantSchema.parse({
      ...snapshot.data(),
      id: snapshot.id,
      organizationId,
      effectiveAt: storedMoment.parse(snapshot.data()?.["effectiveAt"]),
      expiresAt: storedMoment.parse(snapshot.data()?.["expiresAt"]),
      revokedAt: storedMoment.parse(snapshot.data()?.["revokedAt"]),
      createdAt: storedMoment.parse(snapshot.data()?.["createdAt"]),
      updatedAt: storedMoment.parse(snapshot.data()?.["updatedAt"]),
    });
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_grant",
      `Organization grant ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function parseSourceSnapshot(
  snapshot: DocumentSnapshot,
  organizationId: string,
): OrganizationSourceConnectionV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    const data = snapshot.data() ?? {};
    return organizationSourceConnectionSchema.parse({
      ...data,
      id: snapshot.id,
      organizationId,
      checkedAt: storedMoment.parse(data["checkedAt"]),
      createdAt: storedMoment.parse(data["createdAt"]),
      updatedAt: storedMoment.parse(data["updatedAt"]),
    });
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_source",
      `Organization source connection ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

export function parseInvitationSnapshot(
  snapshot: DocumentSnapshot,
  organizationId: string,
): OrganizationInvitationV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    const data = snapshot.data() ?? {};
    return organizationInvitationSchema.parse({
      ...data,
      id: snapshot.id,
      organizationId,
      expiresAt: storedMoment.parse(data["expiresAt"]),
      createdAt: storedMoment.parse(data["createdAt"]),
      updatedAt: storedMoment.parse(data["updatedAt"]),
    });
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_invitation",
      `Organization invitation ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function parseRevisionSnapshot(
  snapshot: DocumentSnapshot,
  organizationId: string,
): OrganizationRevisionV1 {
  try {
    const data = snapshot.data() ?? {};
    return organizationRevisionSchema.parse({
      ...data,
      id: snapshot.id,
      organizationId,
      occurredAt: storedMoment.parse(data["occurredAt"]),
    });
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      `Organization revision ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function parseResolutionSnapshot(
  snapshot: DocumentSnapshot,
): OrganizationIdentityResolutionV1 | null {
  if (!snapshot.exists) {
    return null;
  }
  try {
    const data = snapshot.data() ?? {};
    return organizationIdentityResolutionSchema.parse({
      ...data,
      id: snapshot.id,
      reviewedAt: storedMoment.parse(data["reviewedAt"]),
      reversedAt: storedMoment.parse(data["reversedAt"]),
      evidence: storedEvidence.parse(data["evidence"]),
    });
  } catch (error) {
    throw new OrganizationRepositoryError(
      "invalid_resolution",
      `Organization identity resolution ${snapshot.id} is malformed`,
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
}

function requireRecord(
  snapshot: DocumentSnapshot,
  id: string,
): OrganizationRecordV1 {
  const record = organizationFromSnapshot(snapshot);
  if (!record) {
    throw new OrganizationNotFoundError(id);
  }
  return record;
}

function revisionForMutation(
  organization: OrganizationRecordV1,
  options: OrganizationRepositoryMutationOptions,
  now: string,
  record: OrganizationRecordV1,
): OrganizationRevisionV1 {
  return {
    schemaVersion: 1,
    id: mutationRevisionId(record.revision, options.requestId),
    organizationId: organization.id,
    aggregateRevision: record.revision,
    actorId: normalizedId(options.actorId, "actorId"),
    reason: options.reason.trim(),
    changedFields: [...options.changedFields],
    requestId: options.requestId?.trim() || null,
    sourceReferences: [...(options.sourceReferences ?? [])],
    occurredAt: now,
  };
}

function revisionForCreation(
  record: OrganizationRecordV1,
  options: OrganizationCreateOptions,
  now: string,
): OrganizationRevisionV1 {
  return {
    schemaVersion: 1,
    id: mutationRevisionId(record.revision, options.requestId),
    organizationId: record.id,
    aggregateRevision: record.revision,
    actorId: normalizedId(options.actorId, "actorId"),
    reason: options.reason?.trim() || "Organization created",
    changedFields: ["created"],
    requestId: options.requestId?.trim() || null,
    sourceReferences: [...(options.sourceReferences ?? [])],
    occurredAt: now,
  };
}

function assertRevisionCommand(
  options: OrganizationRepositoryMutationOptions,
): void {
  if (
    !Number.isInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  ) {
    throw new OrganizationRepositoryError(
      "revision_conflict",
      "expectedRevision must be a non-negative integer",
    );
  }
  if (!options.reason.trim()) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      "Mutation reason is required",
    );
  }
  if (options.changedFields.length === 0) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      "At least one changed field is required",
    );
  }
}

function assertGrantCommand(options: OrganizationGrantMutationOptions): void {
  if (
    !Number.isInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  ) {
    throw new OrganizationRepositoryError(
      "revision_conflict",
      "expectedRevision must be a non-negative integer",
    );
  }
  if (!options.reason.trim()) {
    throw new OrganizationRepositoryError(
      "invalid_record",
      "Mutation reason is required",
    );
  }
}

function rootCollection(db: Firestore): CollectionReference<DocumentData> {
  return db.collection(ORGANIZATIONS_COLLECTION);
}

function organizationRef(
  db: Firestore,
  id: string,
): DocumentReference<DocumentData> {
  return rootCollection(db).doc(normalizedId(id, "organizationId"));
}

function childCollection(
  db: Firestore,
  organizationId: string,
  child: string,
): CollectionReference<DocumentData> {
  return organizationRef(db, organizationId).collection(child);
}

/** Server-only Firestore aggregate repository for organizationsV2. */
export class FirestoreOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: Firestore = adminDb) {}

  async get(id: string): Promise<OrganizationRecordV1 | null> {
    const normalized = normalizedId(id, "organizationId");
    return organizationFromSnapshot(
      await organizationRef(this.db, normalized).get(),
    );
  }

  async getBySlug(slug: string): Promise<OrganizationRecordV1 | null> {
    const normalized = normalizedId(slug, "slug");
    const snapshot = await rootCollection(this.db)
      .where("slug", "==", normalized)
      .limit(2)
      .get();
    if (snapshot.empty) {
      return null;
    }
    if (snapshot.docs.length > 1) {
      throw new OrganizationRepositoryError(
        "duplicate_slug",
        `More than one Organization uses slug ${normalized}`,
        { slug: normalized },
      );
    }
    return organizationFromSnapshot(snapshot.docs[0]!);
  }

  async list(): Promise<readonly OrganizationRecordV1[]> {
    const snapshot = await rootCollection(this.db).get();
    return snapshot.docs
      .map((document) => organizationFromSnapshot(document))
      .filter((record): record is OrganizationRecordV1 => record !== null)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));
  }

  async create(
    record: OrganizationRecordV1,
    options: OrganizationCreateOptions,
  ): Promise<OrganizationRecordV1> {
    const parsed = freezeOrganizationRecord(
      organizationRecordSchema.parse(record),
    );
    const issues = validateOrganizationPolicy(parsed);
    if (issues.length > 0) {
      throw new OrganizationRepositoryError(
        "invalid_record",
        issues.map(({ field, message }) => `${field}: ${message}`).join("; "),
      );
    }
    const now = timestampValue(options.now ?? parsed.updatedAt);
    const initialRevision = parsed.revision === 0 ? 1 : parsed.revision;
    const created = freezeOrganizationRecord({
      ...parsed,
      revision: initialRevision,
      createdAt: parsed.createdAt || now,
      updatedAt: now,
    });
    const ref = organizationRef(this.db, created.id);
    const revision = revisionForCreation(created, options, now);

    await this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      const slugRef = organizationSlugClaim(this.db, created.slug);
      const slugClaim = await transaction.get(slugRef);
      const legacySlugMatches = await transaction.get(
        rootCollection(this.db).where("slug", "==", created.slug).limit(1),
      );
      if (existing.exists) {
        throw new OrganizationAlreadyExistsError(created.id);
      }
      if (
        (slugClaim.exists &&
          slugClaim.data()?.["organizationId"] !== created.id) ||
        !legacySlugMatches.empty
      ) {
        throw new OrganizationRepositoryError(
          "duplicate_slug",
          `Organization slug ${created.slug} is already in use`,
          { slug: created.slug },
        );
      }
      transaction.create(ref, organizationDocumentData(created));
      transaction.set(slugRef, { organizationId: created.id, claimedAt: now });
      transaction.set(
        ref.collection(ORGANIZATION_REVISIONS_SUBCOLLECTION).doc(revision.id),
        revisionDocumentData(revision),
      );
    });
    return created;
  }

  async save(
    record: OrganizationRecordV1,
    options: OrganizationRepositoryMutationOptions,
  ): Promise<OrganizationRecordV1> {
    assertRevisionCommand(options);
    const next = freezeOrganizationRecord(
      organizationRecordSchema.parse(record),
    );
    const ref = organizationRef(this.db, next.id);
    const now = timestampValue(options.now ?? next.updatedAt);

    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = requireRecord(snapshot, next.id);
      const requestRevisionId = options.requestId
        ? mutationRevisionId(current.revision, options.requestId)
        : null;
      if (current.revision !== options.expectedRevision) {
        if (requestRevisionId) {
          const prior = await transaction.get(
            ref
              .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
              .doc(requestRevisionId),
          );
          const priorRevision = prior.exists
            ? parseRevisionSnapshot(prior, current.id)
            : null;
          if (priorRevision?.requestId === options.requestId) {
            return current;
          }
        }
        throw new OrganizationRevisionConflictError(
          next.id,
          options.expectedRevision,
          current.revision,
        );
      }
      if (next.revision !== current.revision + 1) {
        throw new OrganizationRevisionConflictError(
          next.id,
          current.revision + 1,
          next.revision,
        );
      }
      const revision = revisionForMutation(current, options, now, next);
      const slugChanged = current.slug !== next.slug;
      if (slugChanged) {
        const nextSlugRef = organizationSlugClaim(this.db, next.slug);
        const nextSlugClaim = await transaction.get(nextSlugRef);
        const legacySlugMatches = await transaction.get(
          rootCollection(this.db).where("slug", "==", next.slug).limit(2),
        );
        if (
          (nextSlugClaim.exists &&
            nextSlugClaim.data()?.["organizationId"] !== next.id) ||
          legacySlugMatches.docs.some((document) => document.id !== next.id)
        ) {
          throw new OrganizationRepositoryError(
            "duplicate_slug",
            `Organization slug ${next.slug} is already in use`,
            { slug: next.slug },
          );
        }
        transaction.set(nextSlugRef, {
          organizationId: next.id,
          claimedAt: now,
        });
        transaction.delete(organizationSlugClaim(this.db, current.slug));
      }
      transaction.update(ref, organizationDocumentData(next));
      transaction.set(
        ref.collection(ORGANIZATION_REVISIONS_SUBCOLLECTION).doc(revision.id),
        revisionDocumentData(revision),
      );
      return next;
    });
  }

  async updateAuthoredFields(
    id: string,
    fields: OrganizationAuthoredFieldsV1,
    options: OrganizationRepositoryMutationOptions,
  ): Promise<OrganizationRecordV1> {
    const parsedFields = organizationAuthoredFieldsSchema.parse(fields);
    const ref = organizationRef(this.db, id);
    const now = timestampValue(options.now);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = requireRecord(snapshot, id);
      if (current.revision !== options.expectedRevision) {
        if (options.requestId) {
          const prior = await transaction.get(
            ref
              .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
              .doc(mutationRevisionId(current.revision, options.requestId)),
          );
          const priorRevision = prior.exists
            ? parseRevisionSnapshot(prior, current.id)
            : null;
          if (priorRevision?.requestId === options.requestId) {
            return current;
          }
        }
        throw new OrganizationRevisionConflictError(
          current.id,
          options.expectedRevision,
          current.revision,
        );
      }
      const next = freezeOrganizationRecord(
        organizationRecordSchema.parse({
          ...current,
          ...parsedFields,
          updatedAt: now,
          revision: current.revision + 1,
        }),
      );
      const revision = revisionForMutation(current, options, now, next);
      transaction.update(ref, organizationDocumentData(next));
      transaction.set(
        ref.collection(ORGANIZATION_REVISIONS_SUBCOLLECTION).doc(revision.id),
        revisionDocumentData(revision),
      );
      return next;
    });
  }

  async listGrants(
    organizationId: string,
  ): Promise<readonly OrganizationGrantV1[]> {
    const normalized = normalizedId(organizationId, "organizationId");
    const snapshot = await childCollection(
      this.db,
      normalized,
      ORGANIZATION_GRANTS_SUBCOLLECTION,
    ).get();
    return snapshot.docs
      .map((document) => parseGrantSnapshot(document, normalized))
      .filter((grant): grant is OrganizationGrantV1 => grant !== null)
      .sort((left, right) => left.subjectId.localeCompare(right.subjectId));
  }

  async getGrant(
    organizationId: string,
    grantId: string,
  ): Promise<OrganizationGrantV1 | null> {
    const normalizedOrganizationId = normalizedId(
      organizationId,
      "organizationId",
    );
    const normalizedGrantId = normalizedId(grantId, "grantId");
    const snapshot = await childCollection(
      this.db,
      normalizedOrganizationId,
      ORGANIZATION_GRANTS_SUBCOLLECTION,
    )
      .doc(normalizedGrantId)
      .get();
    return parseGrantSnapshot(snapshot, normalizedOrganizationId);
  }

  async upsertGrant(
    grant: OrganizationGrantV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly grant: OrganizationGrantV1;
  }> {
    assertGrantCommand(options);
    const parsedGrant = organizationGrantSchema.parse(grant);
    const organizationRefValue = organizationRef(
      this.db,
      parsedGrant.organizationId,
    );
    const grantRef = organizationRefValue
      .collection(ORGANIZATION_GRANTS_SUBCOLLECTION)
      .doc(parsedGrant.id);
    const now = timestampValue(options.now ?? parsedGrant.updatedAt);
    return this.db.runTransaction(async (transaction) => {
      const organizationSnapshot = await transaction.get(organizationRefValue);
      const organization = requireRecord(
        organizationSnapshot,
        parsedGrant.organizationId,
      );
      if (organization.revision !== options.expectedRevision) {
        throw new OrganizationRevisionConflictError(
          organization.id,
          options.expectedRevision,
          organization.revision,
        );
      }
      const nextGrant = organizationGrantSchema.parse({
        ...parsedGrant,
        organizationId: organization.id,
        updatedAt: now,
        revision: parsedGrant.revision === 0 ? 1 : parsedGrant.revision,
      });
      const nextOrganization = freezeOrganizationRecord(
        organizationRecordSchema.parse({
          ...organization,
          updatedAt: now,
          revision: organization.revision + 1,
        }),
      );
      const revision = revisionForMutation(
        organization,
        {
          ...options,
          changedFields: options.changedFields ?? ["grants"],
        },
        now,
        nextOrganization,
      );
      transaction.set(grantRef, grantDocumentData(nextGrant));
      transaction.update(
        organizationRefValue,
        organizationDocumentData(nextOrganization),
      );
      transaction.set(
        organizationRefValue
          .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
          .doc(revision.id),
        revisionDocumentData(revision),
      );
      return { organization: nextOrganization, grant: nextGrant };
    });
  }

  async revokeGrant(
    organizationId: string,
    grantId: string,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly grant: OrganizationGrantV1;
  }> {
    assertGrantCommand(options);
    const normalizedOrganizationId = normalizedId(
      organizationId,
      "organizationId",
    );
    const normalizedGrantId = normalizedId(grantId, "grantId");
    const organizationRefValue = organizationRef(
      this.db,
      normalizedOrganizationId,
    );
    const grantRef = organizationRefValue
      .collection(ORGANIZATION_GRANTS_SUBCOLLECTION)
      .doc(normalizedGrantId);
    const now = timestampValue(options.now);
    return this.db.runTransaction(async (transaction) => {
      const organizationSnapshot = await transaction.get(organizationRefValue);
      const organization = requireRecord(
        organizationSnapshot,
        normalizedOrganizationId,
      );
      if (organization.revision !== options.expectedRevision) {
        throw new OrganizationRevisionConflictError(
          organization.id,
          options.expectedRevision,
          organization.revision,
        );
      }
      const grantSnapshot = await transaction.get(grantRef);
      const currentGrant = parseGrantSnapshot(
        grantSnapshot,
        normalizedOrganizationId,
      );
      if (!currentGrant) {
        throw new OrganizationRepositoryError(
          "not_found",
          `Organization grant ${normalizedGrantId} was not found`,
          {
            organizationId: normalizedOrganizationId,
            grantId: normalizedGrantId,
          },
        );
      }
      const nextGrant = organizationGrantSchema.parse({
        ...currentGrant,
        status: "revoked",
        revokedAt: currentGrant.revokedAt ?? now,
        updatedAt: now,
        revision: currentGrant.revision + 1,
      });
      const nextOrganization = freezeOrganizationRecord(
        organizationRecordSchema.parse({
          ...organization,
          updatedAt: now,
          revision: organization.revision + 1,
        }),
      );
      const revision = revisionForMutation(
        organization,
        {
          ...options,
          changedFields: options.changedFields ?? ["grants"],
        },
        now,
        nextOrganization,
      );
      transaction.update(grantRef, grantDocumentData(nextGrant));
      transaction.update(
        organizationRefValue,
        organizationDocumentData(nextOrganization),
      );
      transaction.set(
        organizationRefValue
          .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
          .doc(revision.id),
        revisionDocumentData(revision),
      );
      return { organization: nextOrganization, grant: nextGrant };
    });
  }

  async listSourceConnections(
    organizationId: string,
  ): Promise<readonly OrganizationSourceConnectionV1[]> {
    const normalized = normalizedId(organizationId, "organizationId");
    const snapshot = await childCollection(
      this.db,
      normalized,
      ORGANIZATION_SOURCES_SUBCOLLECTION,
    ).get();
    return snapshot.docs
      .map((document) => parseSourceSnapshot(document, normalized))
      .filter(
        (source): source is OrganizationSourceConnectionV1 => source !== null,
      )
      .sort((left, right) => left.sourceId.localeCompare(right.sourceId));
  }

  /**
   * Read every Organization's source connections in one collection-group
   * query. A malformed source marks only its Organization, matching the
   * per-Organization read, which throws for that Organization alone.
   */
  async listAllSourceConnections(): Promise<OrganizationSourceConnectionIndex> {
    const snapshot = await this.db
      .collectionGroup(ORGANIZATION_SOURCES_SUBCOLLECTION)
      .get();
    const sources: Record<string, OrganizationSourceConnectionV1[]> = {};
    const malformed = new Set<string>();
    for (const document of snapshot.docs) {
      const parent = document.ref.parent.parent;
      if (!parent || parent.parent.id !== ORGANIZATIONS_COLLECTION) {
        continue;
      }
      try {
        const source = parseSourceSnapshot(document, parent.id);
        if (source) {
          (sources[parent.id] ??= []).push(source);
        }
      } catch {
        malformed.add(parent.id);
      }
    }
    for (const list of Object.values(sources)) {
      list.sort((left, right) => left.sourceId.localeCompare(right.sourceId));
    }
    return { sources, malformedOrganizationIds: [...malformed].sort() };
  }

  async saveSourceConnection(
    connection: OrganizationSourceConnectionV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly connection: OrganizationSourceConnectionV1;
  }> {
    assertGrantCommand(options);
    const parsedConnection =
      organizationSourceConnectionSchema.parse(connection);
    const organizationRefValue = organizationRef(
      this.db,
      parsedConnection.organizationId,
    );
    const sourceRef = organizationRefValue
      .collection(ORGANIZATION_SOURCES_SUBCOLLECTION)
      .doc(parsedConnection.id);
    const now = timestampValue(options.now ?? parsedConnection.updatedAt);
    return this.db.runTransaction(async (transaction) => {
      const organizationSnapshot = await transaction.get(organizationRefValue);
      const organization = requireRecord(
        organizationSnapshot,
        parsedConnection.organizationId,
      );
      if (organization.revision !== options.expectedRevision) {
        throw new OrganizationRevisionConflictError(
          organization.id,
          options.expectedRevision,
          organization.revision,
        );
      }
      const nextConnection = organizationSourceConnectionSchema.parse({
        ...parsedConnection,
        organizationId: organization.id,
        updatedAt: now,
        revision:
          parsedConnection.revision === 0 ? 1 : parsedConnection.revision,
      });
      const nextOrganization = freezeOrganizationRecord(
        organizationRecordSchema.parse({
          ...organization,
          updatedAt: now,
          revision: organization.revision + 1,
        }),
      );
      const revision = revisionForMutation(
        organization,
        {
          ...options,
          changedFields: options.changedFields ?? ["sources"],
        },
        now,
        nextOrganization,
      );
      transaction.set(sourceRef, sourceDocumentData(nextConnection));
      transaction.update(
        organizationRefValue,
        organizationDocumentData(nextOrganization),
      );
      transaction.set(
        organizationRefValue
          .collection(ORGANIZATION_REVISIONS_SUBCOLLECTION)
          .doc(revision.id),
        revisionDocumentData(revision),
      );
      return { organization: nextOrganization, connection: nextConnection };
    });
  }

  async listInvitations(
    organizationId: string,
  ): Promise<readonly OrganizationInvitationV1[]> {
    const normalized = normalizedId(organizationId, "organizationId");
    const snapshot = await childCollection(
      this.db,
      normalized,
      ORGANIZATION_INVITATIONS_SUBCOLLECTION,
    ).get();
    return snapshot.docs
      .map((document) => parseInvitationSnapshot(document, normalized))
      .filter(
        (invitation): invitation is OrganizationInvitationV1 =>
          invitation !== null,
      )
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async saveInvitation(
    invitation: OrganizationInvitationV1,
    options: OrganizationGrantMutationOptions,
  ): Promise<OrganizationInvitationV1> {
    assertGrantCommand(options);
    const parsedInvitation = organizationInvitationSchema.parse(invitation);
    const organizationRefValue = organizationRef(
      this.db,
      parsedInvitation.organizationId,
    );
    const invitationRef = organizationRefValue
      .collection(ORGANIZATION_INVITATIONS_SUBCOLLECTION)
      .doc(parsedInvitation.id);
    const now = timestampValue(options.now ?? parsedInvitation.updatedAt);
    return this.db.runTransaction(async (transaction) => {
      const organizationSnapshot = await transaction.get(organizationRefValue);
      const organization = requireRecord(
        organizationSnapshot,
        parsedInvitation.organizationId,
      );
      if (organization.revision !== options.expectedRevision) {
        throw new OrganizationRevisionConflictError(
          organization.id,
          options.expectedRevision,
          organization.revision,
        );
      }
      const nextInvitation = organizationInvitationSchema.parse({
        ...parsedInvitation,
        organizationId: organization.id,
        updatedAt: now,
        revision:
          parsedInvitation.revision === 0 ? 1 : parsedInvitation.revision,
      });
      transaction.set(invitationRef, invitationDocumentData(nextInvitation));
      return nextInvitation;
    });
  }

  async listRevisions(
    organizationId: string,
  ): Promise<readonly OrganizationRevisionV1[]> {
    const normalized = normalizedId(organizationId, "organizationId");
    const snapshot = await childCollection(
      this.db,
      normalized,
      ORGANIZATION_REVISIONS_SUBCOLLECTION,
    ).get();
    return snapshot.docs
      .map((document) => parseRevisionSnapshot(document, normalized))
      .sort((left, right) => left.aggregateRevision - right.aggregateRevision);
  }

  async getIdentityResolution(
    resolutionId: string,
  ): Promise<OrganizationIdentityResolutionV1 | null> {
    const snapshot = await this.db
      .collection(ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION)
      .doc(normalizedId(resolutionId, "resolutionId"))
      .get();
    return parseResolutionSnapshot(snapshot);
  }

  async listIdentityResolutions(): Promise<
    readonly OrganizationIdentityResolutionV1[]
  > {
    const snapshot = await this.db
      .collection(ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION)
      .get();
    return snapshot.docs
      .map((document) => parseResolutionSnapshot(document))
      .filter(
        (resolution): resolution is OrganizationIdentityResolutionV1 =>
          resolution !== null,
      );
  }

  async saveIdentityResolution(
    resolution: OrganizationIdentityResolutionV1,
  ): Promise<OrganizationIdentityResolutionV1> {
    const parsed = organizationIdentityResolutionSchema.parse(resolution);
    const ref = this.db
      .collection(ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION)
      .doc(parsed.id);
    await ref.set(resolutionDocumentData(parsed));
    return parsed;
  }
}

/** Convenience factory keeps composition roots from importing Admin directly. */
export function createOrganizationRepository(
  db: Firestore = adminDb,
): OrganizationRepository {
  return new FirestoreOrganizationRepository(db);
}
