import "server-only";

import { createHash, randomUUID } from "node:crypto";

import {
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";

import {
  cohortCreateCommandSchema,
  cohortGrantSchema,
  cohortInvitationSchema,
  cohortMeetingSchema,
  cohortParticipantCreateCommandSchema,
  cohortParticipantSchema,
  cohortParticipantUpdateCommandSchema,
  cohortRecordSchema,
  cohortRevisionSchema,
  cohortSpaceRequestCreateCommandSchema,
  cohortSpaceRequestSchema,
  cohortTimestampSchema,
  cohortUpdateCommandSchema,
  cohortIdSchema,
  type CohortCreateCommandV1,
  type CohortGrantRole,
  type CohortGrantV1,
  type CohortInvitationV1,
  type CohortMeetingV1,
  type CohortParticipantCreateCommandV1,
  type CohortParticipantUpdateCommandV1,
  type CohortParticipantV1,
  type CohortRecordV1,
  type CohortRevisionV1,
  type CohortSpaceRequestCreateCommandV1,
  type CohortSpaceRequestV1,
  type CohortUpdateCommandV1,
} from "./contracts";
import {
  assertCanAcceptInvitation,
  assertCohortLifecycleTransition,
  assertParticipantTransition,
  assertSpaceRequestTransition,
  canActivateCohort,
  canRolePerform,
  cohortScopesForRole,
  hasIntentionalContinuation,
  hasExactCohortScopes,
  isGrantActive,
  normalizeInvitationAddress,
} from "./policy";

import { adminDb } from "@/services/firebaseAdmin";

export const COHORTS_COLLECTION = "cohortsV2" as const;
export const COHORT_PARTICIPANTS_COLLECTION = "participants" as const;
export const COHORT_GRANTS_COLLECTION = "grants" as const;
export const COHORT_INVITATIONS_COLLECTION = "invitations" as const;
export const COHORT_MEETINGS_COLLECTION = "meetings" as const;
export const COHORT_SPACE_REQUESTS_COLLECTION = "spaceRequests" as const;
export const COHORT_REVISIONS_COLLECTION = "revisions" as const;
export const COHORT_SLUG_CLAIMS_COLLECTION = "cohortSlugClaims" as const;

export interface CohortMutationContext {
  readonly actorSubjectId: string;
  readonly expectedRevision: number;
  readonly reason: string;
  readonly requestId?: string | null;
  readonly now?: Date | string;
}

export interface CohortCreateRepositoryInput extends CohortCreateCommandV1 {
  /** A caller-provided id enables retry-safe creation. */
  readonly id: string;
  /** Private access subject; never copied into the Cohort aggregate. */
  readonly convenerSubjectId: string;
}

export interface CohortParticipantCreateRepositoryInput extends CohortParticipantCreateCommandV1 {
  readonly id?: string;
}

export interface CohortInvitationCreateRepositoryInput {
  readonly tokenHash: string;
  readonly invitedAddress: string;
  readonly intendedRole: CohortGrantRole;
  readonly expiresAt: string;
}

export interface CohortMeetingCreateRepositoryInput {
  readonly id?: string;
  readonly schemaVersion: 1;
  readonly title: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly provider: CohortMeetingV1["provider"];
  readonly meetingUrl: string | null;
}

export interface CohortSpaceRequestResponseInput {
  readonly state: "accepted" | "declined";
  readonly message: string | null;
  readonly conditions: readonly string[];
}

export interface CohortInvitationAcceptanceInput {
  readonly tokenHash: string;
  readonly address?: string | null;
  readonly subjectId: string;
}

export interface CohortInvitationAcceptanceResult {
  readonly cohort: CohortRecordV1;
  readonly invitation: CohortInvitationV1;
  readonly participant: CohortParticipantV1;
  readonly grant: CohortGrantV1;
}

export interface CohortRepository {
  getCohort(id: string): Promise<CohortRecordV1 | null>;
  listCohorts(): Promise<readonly CohortRecordV1[]>;
  createCohort(
    input: CohortCreateRepositoryInput,
    context: Omit<CohortMutationContext, "expectedRevision"> & {
      readonly expectedRevision?: 0;
    },
  ): Promise<CohortRecordV1>;
  updateCohort(
    id: string,
    input: CohortUpdateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortRecordV1>;

  getParticipant(
    cohortId: string,
    participantId: string,
  ): Promise<CohortParticipantV1 | null>;
  listParticipants(cohortId: string): Promise<readonly CohortParticipantV1[]>;
  getParticipantForSubject(
    cohortId: string,
    subjectId: string,
  ): Promise<CohortParticipantV1 | null>;
  createParticipant(
    cohortId: string,
    input: CohortParticipantCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1>;
  updateParticipant(
    cohortId: string,
    participantId: string,
    input: CohortParticipantUpdateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1>;
  leaveParticipant(
    cohortId: string,
    participantId: string,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1>;

  getGrant(cohortId: string, grantId: string): Promise<CohortGrantV1 | null>;
  listGrants(cohortId: string): Promise<readonly CohortGrantV1[]>;
  getGrantForSubject(
    cohortId: string,
    subjectId: string,
  ): Promise<CohortGrantV1 | null>;
  revokeGrant(
    cohortId: string,
    grantId: string,
    context: CohortMutationContext,
  ): Promise<CohortGrantV1>;

  getInvitation(
    cohortId: string,
    invitationId: string,
  ): Promise<CohortInvitationV1 | null>;
  listInvitations(cohortId: string): Promise<readonly CohortInvitationV1[]>;
  createInvitation(
    cohortId: string,
    input: CohortInvitationCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortInvitationV1>;
  acceptInvitation(
    cohortId: string,
    invitationId: string,
    input: CohortInvitationAcceptanceInput,
    context: CohortMutationContext,
  ): Promise<CohortInvitationAcceptanceResult>;
  revokeInvitation(
    cohortId: string,
    invitationId: string,
    context: CohortMutationContext,
  ): Promise<CohortInvitationV1>;

  getMeeting(
    cohortId: string,
    meetingId: string,
  ): Promise<CohortMeetingV1 | null>;
  listMeetings(cohortId: string): Promise<readonly CohortMeetingV1[]>;
  createMeeting(
    cohortId: string,
    input: CohortMeetingCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortMeetingV1>;
  updateMeetingStatus(
    cohortId: string,
    meetingId: string,
    status: CohortMeetingV1["status"],
    context: CohortMutationContext,
  ): Promise<CohortMeetingV1>;

  getSpaceRequest(
    cohortId: string,
    requestId: string,
  ): Promise<CohortSpaceRequestV1 | null>;
  listSpaceRequests(cohortId: string): Promise<readonly CohortSpaceRequestV1[]>;
  createSpaceRequest(
    cohortId: string,
    input: CohortSpaceRequestCreateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1>;
  respondToSpaceRequest(
    cohortId: string,
    requestId: string,
    input: CohortSpaceRequestResponseInput,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1>;
  cancelSpaceRequest(
    cohortId: string,
    requestId: string,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1>;

  listRevisions(cohortId: string): Promise<readonly CohortRevisionV1[]>;
}

export type CohortDocumentReference = DocumentReference;

export function cohortDocument(
  id: string,
  db: Firestore = adminDb,
): CohortDocumentReference {
  return db.collection(COHORTS_COLLECTION).doc(id);
}

export function cohortChildCollection(
  cohortId: string,
  child: string,
  db: Firestore = adminDb,
) {
  return cohortDocument(cohortId, db).collection(child);
}

export function cohortParticipants(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_PARTICIPANTS_COLLECTION, db);
}

export function cohortGrants(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_GRANTS_COLLECTION, db);
}

export function cohortInvitations(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_INVITATIONS_COLLECTION, db);
}

export function cohortMeetings(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_MEETINGS_COLLECTION, db);
}

export function cohortSpaceRequests(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_SPACE_REQUESTS_COLLECTION, db);
}

export function cohortRevisions(cohortId: string, db: Firestore = adminDb) {
  return cohortChildCollection(cohortId, COHORT_REVISIONS_COLLECTION, db);
}

function cohortSlugClaim(slug: string, db: Firestore) {
  return db.collection(COHORT_SLUG_CLAIMS_COLLECTION).doc(slug);
}

export class CohortRepositoryError extends Error {
  readonly code:
    | "not-found"
    | "already-exists"
    | "invalid-record"
    | "revision-conflict"
    | "idempotency-conflict"
    | "invariant-violation";
  readonly cohortId: string | null;
  readonly expectedRevision: number | null;
  readonly actualRevision: number | null;

  constructor(
    code: CohortRepositoryError["code"],
    message: string,
    options: {
      readonly cohortId?: string | null;
      readonly expectedRevision?: number | null;
      readonly actualRevision?: number | null;
    } = {},
  ) {
    super(message);
    this.name = "CohortRepositoryError";
    this.code = code;
    this.cohortId = options.cohortId ?? null;
    this.expectedRevision = options.expectedRevision ?? null;
    this.actualRevision = options.actualRevision ?? null;
  }
}

export class CohortRevisionConflictError extends CohortRepositoryError {
  constructor(
    cohortId: string,
    expectedRevision: number,
    actualRevision: number,
  ) {
    super(
      "revision-conflict",
      `Cohort ${cohortId} changed at revision ${actualRevision}; expected ${expectedRevision}`,
      { cohortId, expectedRevision, actualRevision },
    );
    this.name = "CohortRevisionConflictError";
  }
}

export class CohortNotFoundError extends CohortRepositoryError {
  constructor(cohortId: string) {
    super("not-found", "Cohort is unavailable", { cohortId });
    this.name = "CohortNotFoundError";
  }
}

export const RevisionConflictError = CohortRevisionConflictError;

type Clock = () => Date;

function nowFromContext(
  context: { readonly now?: Date | string },
  clock: Clock,
): string {
  if (context.now instanceof Date) {
    return context.now.toISOString();
  }
  if (typeof context.now === "string") {
    const parsed = cohortTimestampSchema.safeParse(context.now);
    if (!parsed.success) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Mutation timestamp is invalid",
      );
    }
    return context.now;
  }
  return clock().toISOString();
}

function hashId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function participantIdForSubject(subjectId: string): string {
  return `participant-${hashId(subjectId)}`;
}

function grantIdForSubject(subjectId: string): string {
  return `grant-${hashId(subjectId)}`;
}

function mutationRevisionId(requestId: string | null | undefined): string {
  return requestId
    ? `request-${hashId(requestId)}`
    : `revision-${randomUUID()}`;
}

function normalizeFirestoreValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object" && value !== null) {
    const candidate = value as {
      toDate?: (() => unknown) | undefined;
      seconds?: unknown;
    };
    if (typeof candidate.toDate === "function") {
      const date = candidate.toDate();
      if (date instanceof Date) {
        return date.toISOString();
      }
    }
    if (typeof candidate.seconds === "number") {
      return new Date(candidate.seconds * 1_000).toISOString();
    }
    if (Array.isArray(value)) {
      return value.map(normalizeFirestoreValue);
    }
    const prototype = Reflect.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      return Object.fromEntries(
        Object.entries(value).map(([key, nested]) => [
          key,
          normalizeFirestoreValue(nested),
        ]),
      );
    }
  }
  return value;
}

function snapshotData(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
): Record<string, unknown> {
  return (normalizeFirestoreValue(snapshot.data() ?? {}) ?? {}) as Record<
    string,
    unknown
  >;
}

function parseOrThrow<T>(
  parser: { parse(value: unknown): T },
  value: unknown,
  label: string,
  cohortId: string,
): T {
  try {
    return parser.parse(value);
  } catch (error) {
    throw new CohortRepositoryError(
      "invalid-record",
      `Malformed ${label} for Cohort ${cohortId}`,
      { cohortId },
    );
  }
}

function parseCohortSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
): CohortRecordV1 {
  return parseOrThrow(
    cohortRecordSchema,
    { ...snapshotData(snapshot), id: snapshot.id },
    "Cohort",
    snapshot.id,
  );
}

function parseParticipantSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortParticipantV1 {
  return parseOrThrow(
    cohortParticipantSchema,
    { ...snapshotData(snapshot), id: snapshot.id, cohortId },
    "participant",
    cohortId,
  );
}

function parseGrantSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortGrantV1 {
  return parseOrThrow(
    cohortGrantSchema,
    { ...snapshotData(snapshot), id: snapshot.id, resourceId: cohortId },
    "grant",
    cohortId,
  );
}

function parseInvitationSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortInvitationV1 {
  return parseOrThrow(
    cohortInvitationSchema,
    { ...snapshotData(snapshot), id: snapshot.id, resourceId: cohortId },
    "invitation",
    cohortId,
  );
}

function parseMeetingSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortMeetingV1 {
  return parseOrThrow(
    cohortMeetingSchema,
    { ...snapshotData(snapshot), id: snapshot.id, cohortId },
    "meeting",
    cohortId,
  );
}

function parseSpaceRequestSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortSpaceRequestV1 {
  return parseOrThrow(
    cohortSpaceRequestSchema,
    { ...snapshotData(snapshot), id: snapshot.id, cohortId },
    "Space request",
    cohortId,
  );
}

function parseRevisionSnapshot(
  snapshot: DocumentSnapshot | QueryDocumentSnapshot,
  cohortId: string,
): CohortRevisionV1 {
  return parseOrThrow(
    cohortRevisionSchema,
    { ...snapshotData(snapshot), id: snapshot.id, aggregateId: cohortId },
    "revision",
    cohortId,
  );
}

function contextRequestId(context: CohortMutationContext): string | null {
  return context.requestId?.trim() || null;
}

function assertExpectedRevision(
  cohort: CohortRecordV1,
  expectedRevision: number,
): void {
  if (cohort.revision !== expectedRevision) {
    throw new CohortRevisionConflictError(
      cohort.id,
      expectedRevision,
      cohort.revision,
    );
  }
}

function activeGrant(
  grant: CohortGrantV1 | null,
  now: string,
): CohortGrantV1 | null {
  return grant && isGrantActive(grant, new Date(now)) ? grant : null;
}

function participantRecord(
  id: string,
  cohortId: string,
  input: CohortParticipantCreateRepositoryInput,
  timestamp: string,
): CohortParticipantV1 {
  return cohortParticipantSchema.parse({
    schemaVersion: 1,
    id,
    cohortId,
    subjectId: input.subjectId,
    role: input.role,
    status: "active",
    notificationPermission: input.notificationPermission,
    publicDisplay: input.publicDisplay,
    joinedAt: timestamp,
    updatedAt: timestamp,
    leftAt: null,
    revision: 1,
  });
}

function grantRecord(
  id: string,
  cohortId: string,
  subjectId: string,
  role: CohortGrantRole,
  issuerSubjectId: string,
  timestamp: string,
): CohortGrantV1 {
  return cohortGrantSchema.parse({
    schemaVersion: 1,
    id,
    resourceType: "cohort",
    resourceId: cohortId,
    subjectType: "person",
    subjectId,
    role,
    scope: cohortScopesForRole(role),
    issuerSubjectId,
    status: "active",
    effectiveAt: timestamp,
    expiresAt: null,
    revokedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    revision: 1,
  });
}

function revisionRecord(
  cohortId: string,
  revision: number,
  id: string,
  context: CohortMutationContext,
  timestamp: string,
  changedFieldNames: readonly string[],
): CohortRevisionV1 {
  return cohortRevisionSchema.parse({
    schemaVersion: 1,
    id,
    aggregateType: "cohort",
    aggregateId: cohortId,
    aggregateRevision: revision,
    actorSubjectId: context.actorSubjectId,
    reason: context.reason,
    changedFieldNames,
    requestId: contextRequestId(context),
    sourceReferences: [],
    createdAt: timestamp,
  });
}

function writeRevision(
  transaction: Transaction,
  cohortId: string,
  revision: number,
  context: CohortMutationContext,
  timestamp: string,
  changedFieldNames: readonly string[],
  db: Firestore,
): CohortRevisionV1 {
  const revisionValue = revisionRecord(
    cohortId,
    revision,
    mutationRevisionId(contextRequestId(context)),
    context,
    timestamp,
    changedFieldNames,
  );
  transaction.create(
    cohortRevisions(cohortId, db).doc(revisionValue.id),
    revisionValue,
  );
  return revisionValue;
}

function bumpCohort(
  cohort: CohortRecordV1,
  patch: Partial<CohortRecordV1>,
  timestamp: string,
): CohortRecordV1 {
  return cohortRecordSchema.parse({
    ...cohort,
    ...patch,
    updatedAt: timestamp,
    revision: cohort.revision + 1,
  });
}

function sortByCreatedAt<T extends { readonly createdAt: string }>(
  values: readonly T[],
): readonly T[] {
  return [...values].sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) ||
      JSON.stringify(left).localeCompare(JSON.stringify(right)),
  );
}

export class FirestoreCohortRepository implements CohortRepository {
  readonly db: Firestore;
  readonly clock: Clock;

  constructor(db: Firestore = adminDb, clock: Clock = () => new Date()) {
    this.db = db;
    this.clock = clock;
  }

  async getCohort(id: string): Promise<CohortRecordV1 | null> {
    const snapshot = await cohortDocument(id, this.db).get();
    return snapshot.exists ? parseCohortSnapshot(snapshot) : null;
  }

  async listCohorts(): Promise<readonly CohortRecordV1[]> {
    const snapshot = await this.db.collection(COHORTS_COLLECTION).get();
    return sortByCreatedAt(snapshot.docs.map(parseCohortSnapshot));
  }

  async createCohort(
    input: CohortCreateRepositoryInput,
    context: Omit<CohortMutationContext, "expectedRevision"> & {
      readonly expectedRevision?: 0;
    },
  ): Promise<CohortRecordV1> {
    const parsed = cohortCreateCommandSchema.parse({
      schemaVersion: input.schemaVersion,
      name: input.name,
      slug: null,
      visibility: "private",
      convenerOrganizationId: null,
      purpose: input.purpose,
      cadence: input.cadence,
    });
    const id = input.id.trim();
    if (!cohortIdSchema.safeParse(id).success) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Cohort creation requires a durable id",
      );
    }
    const createContext: CohortMutationContext = {
      ...context,
      expectedRevision: 0,
    };
    const timestamp = nowFromContext(createContext, this.clock);
    const cohortRef = cohortDocument(id, this.db);
    const participantId = participantIdForSubject(input.convenerSubjectId);
    const grantId = grantIdForSubject(input.convenerSubjectId);
    const participant = participantRecord(
      participantId,
      id,
      {
        schemaVersion: 1,
        subjectId: input.convenerSubjectId,
        role: "convener",
        notificationPermission: "updates",
        publicDisplay: { enabled: false, name: null },
      },
      timestamp,
    );
    const grant = grantRecord(
      grantId,
      id,
      input.convenerSubjectId,
      "convener",
      createContext.actorSubjectId,
      timestamp,
    );
    const cohort = cohortRecordSchema.parse({
      schemaVersion: 1,
      id,
      slug: null,
      name: parsed.name,
      lifecycle: "forming",
      visibility: "private",
      convenerOrganizationId: null,
      purpose: parsed.purpose,
      cadence: parsed.cadence,
      nextMeeting: null,
      acceptedSpaceIds: [],
      createdAt: timestamp,
      updatedAt: timestamp,
      revision: 1,
    });

    await this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(cohortRef);
      const revisionRef = cohortRevisions(id, this.db).doc(
        mutationRevisionId(contextRequestId(createContext)),
      );
      const priorRevision = await transaction.get(revisionRef);
      if (existing.exists) {
        if (priorRevision.exists) {
          return;
        }
        throw new CohortRepositoryError(
          "already-exists",
          "Cohort id is already in use",
          { cohortId: id },
        );
      }
      if (priorRevision.exists) {
        throw new CohortRepositoryError(
          "idempotency-conflict",
          "Cohort mutation request was already used for another aggregate",
          { cohortId: id },
        );
      }
      transaction.create(cohortRef, cohort);
      transaction.create(
        cohortParticipants(id, this.db).doc(participantId),
        participant,
      );
      transaction.create(cohortGrants(id, this.db).doc(grantId), grant);
      writeRevision(
        transaction,
        id,
        cohort.revision,
        createContext,
        timestamp,
        ["cohort", "convenerParticipant", "convenerGrant"],
        this.db,
      );
    });
    return cohort;
  }

  async updateCohort(
    id: string,
    input: CohortUpdateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortRecordV1> {
    const parsed = cohortUpdateCommandSchema.parse(input);
    const timestamp = nowFromContext(context, this.clock);
    const ref = cohortDocument(id, this.db);
    let result: CohortRecordV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortNotFoundError(id);
      }
      const current = parseCohortSnapshot(snapshot);
      assertExpectedRevision(current, parsed.expectedRevision);
      if (parsed.lifecycle) {
        assertCohortLifecycleTransition(current.lifecycle, parsed.lifecycle);
      }
      const nextLifecycle = parsed.lifecycle ?? current.lifecycle;
      const nextVisibility = parsed.visibility ?? current.visibility;
      const nextSlug = parsed.slug === undefined ? current.slug : parsed.slug;
      const needsContinuationCheck =
        (nextLifecycle === "active" && current.lifecycle !== "active") ||
        (nextVisibility === "public-summary" &&
          current.visibility !== "public-summary");
      if (nextVisibility === "public-summary" && nextLifecycle !== "active") {
        throw new CohortRepositoryError(
          "invariant-violation",
          "Only an active Cohort can publish a summary",
          { cohortId: id },
        );
      }
      if (nextVisibility === "public-summary" && !nextSlug) {
        throw new CohortRepositoryError(
          "invariant-violation",
          "A public Cohort summary requires a unique slug",
          { cohortId: id },
        );
      }
      if (needsContinuationCheck) {
        const participants = await transaction.get(
          cohortParticipants(id, this.db),
        );
        const values = participants.docs.map((doc) =>
          parseParticipantSnapshot(doc, id),
        );
        if (!canActivateCohort(current, values)) {
          throw new CohortRepositoryError(
            "invariant-violation",
            "A Cohort needs an active convener and another active participant before activation",
            { cohortId: id },
          );
        }
      }
      const changingSlug = nextSlug !== current.slug;
      const publishingExistingSlug =
        nextVisibility === "public-summary" &&
        current.visibility !== "public-summary";
      const nextSlugRef =
        (changingSlug || publishingExistingSlug) && nextSlug
          ? cohortSlugClaim(nextSlug, this.db)
          : null;
      const oldSlugRef =
        changingSlug && current.slug
          ? cohortSlugClaim(current.slug, this.db)
          : null;
      const [nextSlugSnapshot, oldSlugSnapshot] = await Promise.all([
        nextSlugRef ? transaction.get(nextSlugRef) : Promise.resolve(null),
        oldSlugRef ? transaction.get(oldSlugRef) : Promise.resolve(null),
      ]);
      if (
        nextSlugSnapshot?.exists &&
        nextSlugSnapshot.data()?.["cohortId"] !== id
      ) {
        throw new CohortRepositoryError(
          "already-exists",
          "Cohort slug is already in use",
          { cohortId: id },
        );
      }
      const patch: Partial<CohortRecordV1> = {
        ...(parsed.name === undefined ? {} : { name: parsed.name }),
        ...(parsed.slug === undefined ? {} : { slug: parsed.slug }),
        ...(parsed.lifecycle === undefined
          ? {}
          : { lifecycle: parsed.lifecycle }),
        ...(parsed.visibility === undefined
          ? {}
          : { visibility: parsed.visibility }),
        ...(parsed.convenerOrganizationId === undefined
          ? {}
          : { convenerOrganizationId: parsed.convenerOrganizationId }),
        ...(parsed.purpose === undefined ? {} : { purpose: parsed.purpose }),
        ...(parsed.cadence === undefined ? {} : { cadence: parsed.cadence }),
        ...(parsed.nextMeeting === undefined
          ? {}
          : { nextMeeting: parsed.nextMeeting }),
        ...(parsed.acceptedSpaceIds === undefined
          ? {}
          : { acceptedSpaceIds: parsed.acceptedSpaceIds }),
      };
      const updated = bumpCohort(current, patch, timestamp);
      transaction.set(ref, updated);
      if (nextSlugRef) {
        transaction.set(nextSlugRef, { cohortId: id, claimedAt: timestamp });
      }
      if (oldSlugRef && oldSlugSnapshot?.data()?.["cohortId"] === id) {
        transaction.delete(oldSlugRef);
      }
      writeRevision(
        transaction,
        id,
        updated.revision,
        context,
        timestamp,
        Object.keys(patch),
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Cohort update did not commit",
        { cohortId: id },
      );
    }
    return result;
  }

  async getParticipant(
    cohortId: string,
    participantId: string,
  ): Promise<CohortParticipantV1 | null> {
    const snapshot = await cohortParticipants(cohortId, this.db)
      .doc(participantId)
      .get();
    return snapshot.exists
      ? parseParticipantSnapshot(snapshot, cohortId)
      : null;
  }

  async listParticipants(
    cohortId: string,
  ): Promise<readonly CohortParticipantV1[]> {
    const snapshot = await cohortParticipants(cohortId, this.db).get();
    return snapshot.docs
      .map((doc) => parseParticipantSnapshot(doc, cohortId))
      .sort(
        (left, right) =>
          left.joinedAt.localeCompare(right.joinedAt) ||
          left.id.localeCompare(right.id),
      );
  }

  async getParticipantForSubject(
    cohortId: string,
    subjectId: string,
  ): Promise<CohortParticipantV1 | null> {
    const participants = await this.listParticipants(cohortId);
    return (
      participants.find((participant) => participant.subjectId === subjectId) ??
      null
    );
  }

  async createParticipant(
    cohortId: string,
    input: CohortParticipantCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1> {
    const parsed = cohortParticipantCreateCommandSchema.parse(input);
    const timestamp = nowFromContext(context, this.clock);
    const participantId =
      input.id?.trim() || participantIdForSubject(parsed.subjectId);
    const participantRef = cohortParticipants(cohortId, this.db).doc(
      participantId,
    );
    const grantRef = cohortGrants(cohortId, this.db).doc(
      grantIdForSubject(parsed.subjectId),
    );
    const grant = grantRecord(
      grantIdForSubject(parsed.subjectId),
      cohortId,
      parsed.subjectId,
      parsed.role,
      context.actorSubjectId,
      timestamp,
    );
    const participant = participantRecord(
      participantId,
      cohortId,
      parsed,
      timestamp,
    );
    let result: CohortParticipantV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const existing = await transaction.get(participantRef);
      if (existing.exists) {
        const current = parseParticipantSnapshot(existing, cohortId);
        if (current.subjectId === parsed.subjectId) {
          result = current;
          return;
        }
        throw new CohortRepositoryError(
          "already-exists",
          "Participant id is already in use",
          { cohortId },
        );
      }
      const grantExisting = await transaction.get(grantRef);
      if (grantExisting.exists) {
        throw new CohortRepositoryError(
          "already-exists",
          "Subject already has a Cohort grant",
          { cohortId },
        );
      }
      const updated = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updated);
      transaction.create(participantRef, participant);
      transaction.create(grantRef, grant);
      writeRevision(
        transaction,
        cohortId,
        updated.revision,
        context,
        timestamp,
        ["participant", "grant"],
        this.db,
      );
      result = participant;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Participant creation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async updateParticipant(
    cohortId: string,
    participantId: string,
    input: CohortParticipantUpdateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1> {
    const parsed = cohortParticipantUpdateCommandSchema.parse(input);
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortParticipantV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const participantRef = cohortParticipants(cohortId, this.db).doc(
        participantId,
      );
      const snapshot = await transaction.get(participantRef);
      if (!snapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Participant is unavailable",
          { cohortId },
        );
      }
      const current = parseParticipantSnapshot(snapshot, cohortId);
      if (parsed.status) {
        assertParticipantTransition(current.status, parsed.status);
      }
      const updatedParticipant = cohortParticipantSchema.parse({
        ...current,
        ...(parsed.role === undefined ? {} : { role: parsed.role }),
        ...(parsed.status === undefined ? {} : { status: parsed.status }),
        ...(parsed.notificationPermission === undefined
          ? {}
          : { notificationPermission: parsed.notificationPermission }),
        ...(parsed.publicDisplay === undefined
          ? {}
          : { publicDisplay: parsed.publicDisplay }),
        updatedAt: timestamp,
        leftAt: parsed.status === "left" ? timestamp : current.leftAt,
        revision: current.revision + 1,
      });
      const grantRef = cohortGrants(cohortId, this.db).doc(
        grantIdForSubject(current.subjectId),
      );
      const grantSnapshot = await transaction.get(grantRef);
      const rosterSnapshot = await transaction.get(
        cohortParticipants(cohortId, this.db),
      );
      const continuationParticipants = rosterSnapshot.docs
        .map((doc) => parseParticipantSnapshot(doc, cohortId))
        .map((candidate) =>
          candidate.id === updatedParticipant.id
            ? updatedParticipant
            : candidate,
        );
      const continuationEnded = !hasIntentionalContinuation(
        continuationParticipants,
      );
      const updatedCohort = bumpCohort(
        cohort,
        continuationEnded
          ? {
              ...(cohort.lifecycle === "active" ? { lifecycle: "paused" } : {}),
              ...(cohort.visibility === "public-summary"
                ? { visibility: "private" }
                : {}),
            }
          : {},
        timestamp,
      );
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(participantRef, updatedParticipant);
      if (
        grantSnapshot.exists &&
        (parsed.role || parsed.status === "left" || parsed.status === "removed")
      ) {
        const grant = parseGrantSnapshot(grantSnapshot, cohortId);
        const grantUpdated = cohortGrantSchema.parse({
          ...grant,
          ...(parsed.role === undefined ? {} : { role: parsed.role }),
          ...(parsed.status === "left" || parsed.status === "removed"
            ? { status: "revoked", revokedAt: timestamp }
            : {}),
          updatedAt: timestamp,
          revision: grant.revision + 1,
        });
        transaction.set(grantRef, grantUpdated);
      }
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["participant"],
        this.db,
      );
      result = updatedParticipant;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Participant update did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async leaveParticipant(
    cohortId: string,
    participantId: string,
    context: CohortMutationContext,
  ): Promise<CohortParticipantV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortParticipantV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parentRef = cohortDocument(cohortId, this.db);
      const participantRef = cohortParticipants(cohortId, this.db).doc(
        participantId,
      );
      const [parent, participantSnapshot, rosterSnapshot] = await Promise.all([
        transaction.get(parentRef),
        transaction.get(participantRef),
        transaction.get(cohortParticipants(cohortId, this.db)),
      ]);
      if (!parent.exists || !participantSnapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Participant is unavailable",
          { cohortId },
        );
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const participant = parseParticipantSnapshot(
        participantSnapshot,
        cohortId,
      );
      if (participant.subjectId !== context.actorSubjectId) {
        throw new CohortRepositoryError(
          "not-found",
          "Participant is unavailable",
          { cohortId },
        );
      }
      assertParticipantTransition(participant.status, "left");
      if (participant.role === "convener") {
        const otherActiveConvener = rosterSnapshot.docs
          .map((doc) => parseParticipantSnapshot(doc, cohortId))
          .some(
            (candidate) =>
              candidate.id !== participant.id &&
              candidate.role === "convener" &&
              candidate.status === "active",
          );
        if (!otherActiveConvener) {
          throw new CohortRepositoryError(
            "invariant-violation",
            "The sole active convener must transfer authority or close the Cohort before leaving",
            { cohortId },
          );
        }
      }
      const grantRef = cohortGrants(cohortId, this.db).doc(
        grantIdForSubject(participant.subjectId),
      );
      const grantSnapshot = await transaction.get(grantRef);
      const updatedParticipant = cohortParticipantSchema.parse({
        ...participant,
        status: "left",
        updatedAt: timestamp,
        leftAt: timestamp,
        revision: participant.revision + 1,
      });
      const continuationParticipants = rosterSnapshot.docs
        .map((doc) => parseParticipantSnapshot(doc, cohortId))
        .map((candidate) =>
          candidate.id === updatedParticipant.id
            ? updatedParticipant
            : candidate,
        );
      const continuationEnded = !hasIntentionalContinuation(
        continuationParticipants,
      );
      const updatedCohort = bumpCohort(
        cohort,
        continuationEnded
          ? {
              ...(cohort.lifecycle === "active" ? { lifecycle: "paused" } : {}),
              ...(cohort.visibility === "public-summary"
                ? { visibility: "private" }
                : {}),
            }
          : {},
        timestamp,
      );
      transaction.set(parentRef, updatedCohort);
      transaction.set(participantRef, updatedParticipant);
      if (grantSnapshot.exists) {
        const grant = parseGrantSnapshot(grantSnapshot, cohortId);
        transaction.set(
          grantRef,
          cohortGrantSchema.parse({
            ...grant,
            status: "revoked",
            revokedAt: timestamp,
            updatedAt: timestamp,
            revision: grant.revision + 1,
          }),
        );
      }
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["participant", "grant"],
        this.db,
      );
      result = updatedParticipant;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Participant leave did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async getGrant(
    cohortId: string,
    grantId: string,
  ): Promise<CohortGrantV1 | null> {
    const snapshot = await cohortGrants(cohortId, this.db).doc(grantId).get();
    return snapshot.exists ? parseGrantSnapshot(snapshot, cohortId) : null;
  }

  async listGrants(cohortId: string): Promise<readonly CohortGrantV1[]> {
    const snapshot = await cohortGrants(cohortId, this.db).get();
    return sortByCreatedAt(
      snapshot.docs.map((doc) => parseGrantSnapshot(doc, cohortId)),
    );
  }

  async getGrantForSubject(
    cohortId: string,
    subjectId: string,
  ): Promise<CohortGrantV1 | null> {
    const grants = await this.listGrants(cohortId);
    return activeGrant(
      grants.find((grant) => grant.subjectId === subjectId) ?? null,
      this.clock().toISOString(),
    );
  }

  async revokeGrant(
    cohortId: string,
    grantId: string,
    context: CohortMutationContext,
  ): Promise<CohortGrantV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortGrantV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortGrants(cohortId, this.db).doc(grantId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortRepositoryError("not-found", "Grant is unavailable", {
          cohortId,
        });
      }
      const current = parseGrantSnapshot(snapshot, cohortId);
      const updated = cohortGrantSchema.parse({
        ...current,
        status: "revoked",
        revokedAt: timestamp,
        updatedAt: timestamp,
        revision: current.revision + 1,
      });
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(ref, updated);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["grant"],
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Grant revocation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async getInvitation(
    cohortId: string,
    invitationId: string,
  ): Promise<CohortInvitationV1 | null> {
    const snapshot = await cohortInvitations(cohortId, this.db)
      .doc(invitationId)
      .get();
    return snapshot.exists ? parseInvitationSnapshot(snapshot, cohortId) : null;
  }

  async listInvitations(
    cohortId: string,
  ): Promise<readonly CohortInvitationV1[]> {
    const snapshot = await cohortInvitations(cohortId, this.db).get();
    return sortByCreatedAt(
      snapshot.docs.map((doc) => parseInvitationSnapshot(doc, cohortId)),
    );
  }

  async createInvitation(
    cohortId: string,
    input: CohortInvitationCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortInvitationV1> {
    const id = `invitation-${randomUUID()}`;
    const timestamp = nowFromContext(context, this.clock);
    const invitation = cohortInvitationSchema.parse({
      schemaVersion: 1,
      id,
      resourceType: "cohort",
      resourceId: cohortId,
      tokenHash: input.tokenHash,
      invitedAddress: normalizeInvitationAddress(input.invitedAddress),
      intendedRole: input.intendedRole,
      inviterSubjectId: context.actorSubjectId,
      expiresAt: input.expiresAt,
      status: "pending",
      acceptedSubjectId: null,
      createdAt: timestamp,
      acceptedAt: null,
      revokedAt: null,
      revision: 1,
    });
    let result: CohortInvitationV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortInvitations(cohortId, this.db).doc(id);
      const existing = await transaction.get(ref);
      if (existing.exists) {
        result = parseInvitationSnapshot(existing, cohortId);
        return;
      }
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.create(ref, invitation);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["invitation"],
        this.db,
      );
      result = invitation;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Invitation creation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async acceptInvitation(
    cohortId: string,
    invitationId: string,
    input: CohortInvitationAcceptanceInput,
    context: CohortMutationContext,
  ): Promise<CohortInvitationAcceptanceResult> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortInvitationAcceptanceResult | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const invitationRef = cohortInvitations(cohortId, this.db).doc(
        invitationId,
      );
      const invitationSnapshot = await transaction.get(invitationRef);
      if (!invitationSnapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Invitation is unavailable",
          { cohortId },
        );
      }
      const invitation = parseInvitationSnapshot(invitationSnapshot, cohortId);
      assertCanAcceptInvitation(invitation, input, new Date(timestamp));
      const inviterGrantRef = cohortGrants(cohortId, this.db).doc(
        grantIdForSubject(invitation.inviterSubjectId),
      );
      const inviterGrantSnapshot = await transaction.get(inviterGrantRef);
      if (!inviterGrantSnapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Invitation is unavailable",
          { cohortId },
        );
      }
      const inviterGrant = parseGrantSnapshot(inviterGrantSnapshot, cohortId);
      if (
        inviterGrant.subjectId !== invitation.inviterSubjectId ||
        !isGrantActive(inviterGrant, new Date(timestamp)) ||
        !hasExactCohortScopes(inviterGrant) ||
        !canRolePerform(inviterGrant.role, "manage-invitations")
      ) {
        throw new CohortRepositoryError(
          "not-found",
          "Invitation is unavailable",
          { cohortId },
        );
      }
      const participantId = participantIdForSubject(input.subjectId);
      const grantId = grantIdForSubject(input.subjectId);
      const participantRef = cohortParticipants(cohortId, this.db).doc(
        participantId,
      );
      const grantRef = cohortGrants(cohortId, this.db).doc(grantId);
      const existingParticipant = await transaction.get(participantRef);
      const existingGrant = await transaction.get(grantRef);
      if (existingParticipant.exists || existingGrant.exists) {
        throw new CohortRepositoryError(
          "already-exists",
          "Subject already participates in this Cohort",
          { cohortId },
        );
      }
      const participant = participantRecord(
        participantId,
        cohortId,
        {
          schemaVersion: 1,
          subjectId: input.subjectId,
          role: invitation.intendedRole,
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        timestamp,
      );
      const grant = grantRecord(
        grantId,
        cohortId,
        input.subjectId,
        invitation.intendedRole,
        invitation.inviterSubjectId,
        timestamp,
      );
      const acceptedInvitation = cohortInvitationSchema.parse({
        ...invitation,
        status: "accepted",
        acceptedSubjectId: input.subjectId,
        acceptedAt: timestamp,
        revision: invitation.revision + 1,
      });
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(invitationRef, acceptedInvitation);
      transaction.create(participantRef, participant);
      transaction.create(grantRef, grant);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["invitation", "participant", "grant"],
        this.db,
      );
      result = {
        cohort: updatedCohort,
        invitation: acceptedInvitation,
        participant,
        grant,
      };
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Invitation acceptance did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async revokeInvitation(
    cohortId: string,
    invitationId: string,
    context: CohortMutationContext,
  ): Promise<CohortInvitationV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortInvitationV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortInvitations(cohortId, this.db).doc(invitationId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Invitation is unavailable",
          { cohortId },
        );
      }
      const current = parseInvitationSnapshot(snapshot, cohortId);
      if (current.status !== "pending") {
        result = current;
        return;
      }
      const updated = cohortInvitationSchema.parse({
        ...current,
        status: "revoked",
        revokedAt: timestamp,
        revision: current.revision + 1,
      });
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(ref, updated);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["invitation"],
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Invitation revocation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async getMeeting(
    cohortId: string,
    meetingId: string,
  ): Promise<CohortMeetingV1 | null> {
    const snapshot = await cohortMeetings(cohortId, this.db)
      .doc(meetingId)
      .get();
    return snapshot.exists ? parseMeetingSnapshot(snapshot, cohortId) : null;
  }

  async listMeetings(cohortId: string): Promise<readonly CohortMeetingV1[]> {
    const snapshot = await cohortMeetings(cohortId, this.db).get();
    return sortByCreatedAt(
      snapshot.docs.map((doc) => parseMeetingSnapshot(doc, cohortId)),
    );
  }

  async createMeeting(
    cohortId: string,
    input: CohortMeetingCreateRepositoryInput,
    context: CohortMutationContext,
  ): Promise<CohortMeetingV1> {
    const id = input.id?.trim() || `meeting-${randomUUID()}`;
    const timestamp = nowFromContext(context, this.clock);
    const meeting = cohortMeetingSchema.parse({
      ...input,
      id,
      cohortId,
      createdBySubjectId: context.actorSubjectId,
      createdAt: timestamp,
      updatedAt: timestamp,
      status: "scheduled",
      revision: 1,
    });
    let result: CohortMeetingV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortMeetings(cohortId, this.db).doc(id);
      const existing = await transaction.get(ref);
      if (existing.exists) {
        result = parseMeetingSnapshot(existing, cohortId);
        return;
      }
      const currentNext = cohort.nextMeeting;
      const candidateSummary = {
        startsAt: meeting.startsAt,
        endsAt: meeting.endsAt,
      };
      const nextMeeting =
        !currentNext ||
        Date.parse(candidateSummary.startsAt) < Date.parse(currentNext.startsAt)
          ? candidateSummary
          : currentNext;
      const updatedCohort = bumpCohort(cohort, { nextMeeting }, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.create(ref, meeting);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["meeting", "nextMeeting"],
        this.db,
      );
      result = meeting;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Meeting creation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async updateMeetingStatus(
    cohortId: string,
    meetingId: string,
    status: CohortMeetingV1["status"],
    context: CohortMutationContext,
  ): Promise<CohortMeetingV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortMeetingV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortMeetings(cohortId, this.db).doc(meetingId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortRepositoryError("not-found", "Meeting is unavailable", {
          cohortId,
        });
      }
      const current = parseMeetingSnapshot(snapshot, cohortId);
      const updated = cohortMeetingSchema.parse({
        ...current,
        status,
        updatedAt: timestamp,
        revision: current.revision + 1,
      });
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(ref, updated);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["meeting"],
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Meeting update did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async getSpaceRequest(
    cohortId: string,
    requestId: string,
  ): Promise<CohortSpaceRequestV1 | null> {
    const snapshot = await cohortSpaceRequests(cohortId, this.db)
      .doc(requestId)
      .get();
    return snapshot.exists
      ? parseSpaceRequestSnapshot(snapshot, cohortId)
      : null;
  }

  async listSpaceRequests(
    cohortId: string,
  ): Promise<readonly CohortSpaceRequestV1[]> {
    const snapshot = await cohortSpaceRequests(cohortId, this.db).get();
    return sortByCreatedAt(
      snapshot.docs.map((doc) => parseSpaceRequestSnapshot(doc, cohortId)),
    );
  }

  async createSpaceRequest(
    cohortId: string,
    input: CohortSpaceRequestCreateCommandV1,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1> {
    const parsed = cohortSpaceRequestCreateCommandSchema.parse(input);
    const id = `space-request-${randomUUID()}`;
    const timestamp = nowFromContext(context, this.clock);
    const request = cohortSpaceRequestSchema.parse({
      ...parsed,
      id,
      cohortId,
      state: "pending",
      operatorResponse: null,
      createdBySubjectId: context.actorSubjectId,
      createdAt: timestamp,
      updatedAt: timestamp,
      revision: 1,
    });
    let result: CohortSpaceRequestV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.create(
        cohortSpaceRequests(cohortId, this.db).doc(id),
        request,
      );
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["spaceRequest"],
        this.db,
      );
      result = request;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Space request creation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async respondToSpaceRequest(
    cohortId: string,
    requestId: string,
    input: CohortSpaceRequestResponseInput,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortSpaceRequestV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortSpaceRequests(cohortId, this.db).doc(requestId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Space request is unavailable",
          { cohortId },
        );
      }
      const current = parseSpaceRequestSnapshot(snapshot, cohortId);
      assertSpaceRequestTransition(current.state, input.state);
      const updated = cohortSpaceRequestSchema.parse({
        ...current,
        state: input.state,
        operatorResponse: {
          respondedAt: timestamp,
          respondedBySubjectId: context.actorSubjectId,
          message: input.message,
          conditions: input.conditions,
        },
        updatedAt: timestamp,
        revision: current.revision + 1,
      });
      const updatedCohort = bumpCohort(
        cohort,
        input.state === "accepted" &&
          !cohort.acceptedSpaceIds.includes(current.spaceId)
          ? { acceptedSpaceIds: [...cohort.acceptedSpaceIds, current.spaceId] }
          : {},
        timestamp,
      );
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(ref, updated);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["spaceRequest", "acceptedSpaceIds"],
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Space request response did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async cancelSpaceRequest(
    cohortId: string,
    requestId: string,
    context: CohortMutationContext,
  ): Promise<CohortSpaceRequestV1> {
    const timestamp = nowFromContext(context, this.clock);
    let result: CohortSpaceRequestV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const parent = await transaction.get(cohortDocument(cohortId, this.db));
      if (!parent.exists) {
        throw new CohortNotFoundError(cohortId);
      }
      const cohort = parseCohortSnapshot(parent);
      assertExpectedRevision(cohort, context.expectedRevision);
      const ref = cohortSpaceRequests(cohortId, this.db).doc(requestId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new CohortRepositoryError(
          "not-found",
          "Space request is unavailable",
          { cohortId },
        );
      }
      const current = parseSpaceRequestSnapshot(snapshot, cohortId);
      assertSpaceRequestTransition(current.state, "cancelled");
      const updated = cohortSpaceRequestSchema.parse({
        ...current,
        state: "cancelled",
        updatedAt: timestamp,
        revision: current.revision + 1,
      });
      const updatedCohort = bumpCohort(cohort, {}, timestamp);
      transaction.set(cohortDocument(cohortId, this.db), updatedCohort);
      transaction.set(ref, updated);
      writeRevision(
        transaction,
        cohortId,
        updatedCohort.revision,
        context,
        timestamp,
        ["spaceRequest"],
        this.db,
      );
      result = updated;
    });
    if (!result) {
      throw new CohortRepositoryError(
        "invariant-violation",
        "Space request cancellation did not commit",
        { cohortId },
      );
    }
    return result;
  }

  async listRevisions(cohortId: string): Promise<readonly CohortRevisionV1[]> {
    const snapshot = await cohortRevisions(cohortId, this.db).get();
    return [...snapshot.docs]
      .map((doc) => parseRevisionSnapshot(doc, cohortId))
      .sort((left, right) => left.aggregateRevision - right.aggregateRevision);
  }
}

export function createFirestoreCohortRepository(
  db: Firestore = adminDb,
  clock: Clock = () => new Date(),
): CohortRepository {
  return new FirestoreCohortRepository(db, clock);
}
