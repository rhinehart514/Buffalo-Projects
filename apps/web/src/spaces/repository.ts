import "server-only";

import {
  type CollectionReference,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  Timestamp,
} from "firebase-admin/firestore";

import {
  defineSpaceRecord,
  parseSpaceGrant,
  parseSpaceUseRequest,
  parseSpaceRecord,
  type SpaceAuthor,
  type SpaceCreateContext,
  type SpaceGrantV1,
  type SpaceMutationContext,
  type SpaceRecordV1,
  type SpaceRevisionV1,
  type SpaceUseRequestV1,
} from "./contracts";

import { adminDb } from "@/services/firebaseAdmin";

/** Versioned aggregate locations. Legacy `orgs` and Builder trees are never read. */
export const SPACES_COLLECTION = "spacesV2" as const;
export const SPACE_GRANTS_SUBCOLLECTION = "grants" as const;
export const SPACE_INVITATIONS_SUBCOLLECTION = "invitations" as const;
export const SPACE_REQUESTS_SUBCOLLECTION = "useRequests" as const;
export const SPACE_REVISIONS_SUBCOLLECTION = "revisions" as const;
export const SPACE_SLUG_CLAIMS_COLLECTION = "spaceSlugClaims" as const;

export class SpaceRepositoryError extends Error {
  readonly code:
    | "not-found"
    | "already-exists"
    | "revision-conflict"
    | "invalid-record"
    | "invalid-child";

  constructor(code: SpaceRepositoryError["code"], message: string) {
    super(message);
    this.name = "SpaceRepositoryError";
    this.code = code;
  }
}

export class SpaceRevisionConflictError extends SpaceRepositoryError {
  readonly expectedRevision: number;
  readonly actualRevision: number;

  constructor(expectedRevision: number, actualRevision: number) {
    super(
      "revision-conflict",
      `Space revision conflict: expected ${expectedRevision}, found ${actualRevision}`,
    );
    this.name = "SpaceRevisionConflictError";
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
  }
}

export class SpaceRequestConflictError extends SpaceRepositoryError {
  constructor() {
    super("revision-conflict", "Space request changed during review");
    this.name = "SpaceRequestConflictError";
  }
}

export interface SpaceRepositoryOptions {
  readonly db?: Firestore;
  readonly now?: () => string;
  readonly idFactory?: () => string;
}

export type SpacePatch = Partial<
  Omit<
    SpaceRecordV1,
    "schemaVersion" | "id" | "createdAt" | "updatedAt" | "revision"
  >
>;

export function spacesCollection(db: Firestore = adminDb): CollectionReference {
  return db.collection(SPACES_COLLECTION);
}

/** Alias retained for callers that use the singular domain name. */
export const spaceCollection = spacesCollection;

export function spaceDocument(
  spaceId: string,
  db: Firestore = adminDb,
): DocumentReference {
  const id = spaceId.trim();
  if (!id) {
    throw new SpaceRepositoryError("not-found", "Space id is required");
  }
  return db.collection(SPACES_COLLECTION).doc(id);
}

function spaceSlugClaim(slug: string, db: Firestore): DocumentReference {
  return db.collection(SPACE_SLUG_CLAIMS_COLLECTION).doc(slug);
}

function childCollection(
  spaceId: string,
  collection: string,
  db: Firestore,
): CollectionReference {
  return spaceDocument(spaceId, db).collection(collection);
}

export function spaceGrantCollection(
  spaceId: string,
  db: Firestore = adminDb,
): CollectionReference {
  return childCollection(spaceId, SPACE_GRANTS_SUBCOLLECTION, db);
}

export function spaceRequestCollection(
  spaceId: string,
  db: Firestore = adminDb,
): CollectionReference {
  return childCollection(spaceId, SPACE_REQUESTS_SUBCOLLECTION, db);
}

export function spaceRevisionCollection(
  spaceId: string,
  db: Firestore = adminDb,
): CollectionReference {
  return childCollection(spaceId, SPACE_REVISIONS_SUBCOLLECTION, db);
}

function isoNow(): string {
  return new Date().toISOString();
}

function defaultId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters, anti-slop/no-unknown-returns -- Firestore values remain untrusted until the owning schema parses the normalized result.
function normalizeFirestoreValue(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(normalizeFirestoreValue);
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        normalizeFirestoreValue(nested),
      ]),
    );
  }
  return value;
}

function spaceFromSnapshot(snapshot: DocumentSnapshot): SpaceRecordV1 {
  if (!snapshot.exists) {
    throw new SpaceRepositoryError(
      "not-found",
      `Space ${snapshot.id} was not found`,
    );
  }
  const data = normalizeFirestoreValue(snapshot.data() ?? {});
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new SpaceRepositoryError(
      "invalid-record",
      `Space ${snapshot.id} is not an object`,
    );
  }
  if ((data as Record<string, unknown>)["id"] !== snapshot.id) {
    throw new SpaceRepositoryError(
      "invalid-record",
      `Space ${snapshot.id} has a mismatched path identity`,
    );
  }
  try {
    return parseSpaceRecord(data);
  } catch (error) {
    throw new SpaceRepositoryError(
      "invalid-record",
      error instanceof Error
        ? error.message
        : `Space ${snapshot.id} is invalid`,
    );
  }
}

function revisionFromSnapshot(snapshot: DocumentSnapshot): SpaceRevisionV1 {
  const data = normalizeFirestoreValue(snapshot.data() ?? {});
  try {
    const revision = data as SpaceRevisionV1;
    if (revision.spaceId !== snapshot.ref.parent.parent?.id) {
      throw new Error("mismatched path identity");
    }
    return revision;
  } catch (error) {
    throw new SpaceRepositoryError(
      "invalid-child",
      error instanceof Error
        ? error.message
        : `Revision ${snapshot.id} is invalid`,
    );
  }
}

function changedFields(patch: SpacePatch): readonly string[] {
  return Object.keys(patch).sort();
}

function makeRevision(
  space: SpaceRecordV1,
  actor: SpaceAuthor,
  changed: readonly string[],
  context: SpaceMutationContext | SpaceCreateContext,
  revision: number,
  idFactory: (prefix: string) => string,
): SpaceRevisionV1 {
  return {
    schemaVersion: 1,
    id: idFactory("revision"),
    spaceId: space.id,
    revision,
    actor,
    reason: context.reason?.trim() || "Space record changed",
    changedFields: [...changed],
    requestId: context.requestId?.trim() || null,
    sourceIds: [],
    createdAt: context.now ?? isoNow(),
  };
}

/** Server-owned persistence boundary for one Space aggregate. */
export class SpaceRepository {
  private readonly db: Firestore;
  private readonly now: () => string;
  private readonly idFactory: (prefix: string) => string;

  constructor(options: SpaceRepositoryOptions = {}) {
    this.db = options.db ?? adminDb;
    this.now = options.now ?? isoNow;
    this.idFactory = options.idFactory ?? defaultId;
  }

  async get(spaceId: string): Promise<SpaceRecordV1 | null> {
    const snapshot = await spaceDocument(spaceId, this.db).get();
    return snapshot.exists ? spaceFromSnapshot(snapshot) : null;
  }

  async getBySlug(slug: string): Promise<SpaceRecordV1 | null> {
    const normalized = slug.trim();
    if (!normalized) {
      return null;
    }
    const snapshot = await spacesCollection(this.db)
      .where("slug", "==", normalized)
      .limit(1)
      .get();
    const first = snapshot.docs[0];
    return first ? spaceFromSnapshot(first) : null;
  }

  async list(
    options: {
      readonly includeClosed?: boolean;
      readonly limit?: number;
    } = {},
  ): Promise<readonly SpaceRecordV1[]> {
    let query = spacesCollection(this.db).orderBy("updatedAt", "desc");
    if (options.limit !== undefined) {
      if (!Number.isInteger(options.limit) || options.limit < 0) {
        throw new RangeError("Space list limit must be a non-negative integer");
      }
      query = query.limit(options.limit);
    }
    const snapshot = await query.get();
    return snapshot.docs
      .map(spaceFromSnapshot)
      .filter(
        (space) =>
          options.includeClosed === true || space.lifecycle !== "closed",
      );
  }

  async create(
    record: SpaceRecordV1,
    context: SpaceCreateContext,
  ): Promise<SpaceRecordV1> {
    const trusted = defineSpaceRecord(record);
    if (trusted.revision !== 1) {
      throw new SpaceRepositoryError(
        "invalid-record",
        "A new Space must start at revision 1",
      );
    }
    const reference = spaceDocument(trusted.id, this.db);
    const revision = makeRevision(
      trusted,
      context.actor,
      Object.keys(trusted),
      context,
      trusted.revision,
      this.idFactory,
    );
    await this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(reference);
      const slugRef = spaceSlugClaim(trusted.slug, this.db);
      const slugClaim = await transaction.get(slugRef);
      const legacySlugMatches = await transaction.get(
        spacesCollection(this.db).where("slug", "==", trusted.slug).limit(1),
      );
      if (existing.exists) {
        throw new SpaceRepositoryError(
          "already-exists",
          `Space ${trusted.id} already exists`,
        );
      }
      if (
        (slugClaim.exists && slugClaim.data()?.["spaceId"] !== trusted.id) ||
        !legacySlugMatches.empty
      ) {
        throw new SpaceRepositoryError(
          "already-exists",
          `Space slug ${trusted.slug} is already in use`,
        );
      }
      transaction.create(reference, trusted);
      transaction.set(slugRef, {
        spaceId: trusted.id,
        claimedAt: context.now ?? this.now(),
      });
      transaction.create(
        reference.collection(SPACE_REVISIONS_SUBCOLLECTION).doc(revision.id),
        revision,
      );
    });
    return trusted;
  }

  /**
   * Update authored Space fields under an optimistic revision precondition.
   * Immutable identity and creation fields cannot be supplied by a patch.
   */
  async update(
    spaceId: string,
    patch: SpacePatch,
    context: SpaceMutationContext,
  ): Promise<SpaceRecordV1> {
    const reference = spaceDocument(spaceId, this.db);
    const fields = changedFields(patch);
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference);
      const current = spaceFromSnapshot(snapshot);
      if (current.revision !== context.expectedRevision) {
        throw new SpaceRevisionConflictError(
          context.expectedRevision,
          current.revision,
        );
      }
      const next = defineSpaceRecord({
        ...current,
        ...patch,
        id: current.id,
        schemaVersion: current.schemaVersion,
        createdAt: current.createdAt,
        updatedAt: context.now ?? this.now(),
        revision: current.revision + 1,
      });
      if (next.slug !== current.slug) {
        const nextSlugRef = spaceSlugClaim(next.slug, this.db);
        const nextSlugClaim = await transaction.get(nextSlugRef);
        const legacySlugMatches = await transaction.get(
          spacesCollection(this.db).where("slug", "==", next.slug).limit(2),
        );
        if (
          (nextSlugClaim.exists &&
            nextSlugClaim.data()?.["spaceId"] !== next.id) ||
          legacySlugMatches.docs.some((document) => document.id !== next.id)
        ) {
          throw new SpaceRepositoryError(
            "already-exists",
            `Space slug ${next.slug} is already in use`,
          );
        }
        transaction.set(nextSlugRef, {
          spaceId: next.id,
          claimedAt: context.now ?? this.now(),
        });
        transaction.delete(spaceSlugClaim(current.slug, this.db));
      }
      const revision = makeRevision(
        next,
        context.actor,
        fields,
        context,
        next.revision,
        this.idFactory,
      );
      transaction.set(reference, next);
      transaction.create(
        reference.collection(SPACE_REVISIONS_SUBCOLLECTION).doc(revision.id),
        revision,
      );
    });
    const saved = await this.get(spaceId);
    if (!saved) {
      throw new SpaceRepositoryError(
        "not-found",
        `Space ${spaceId} disappeared after update`,
      );
    }
    return saved;
  }

  async transition(
    spaceId: string,
    lifecycle: SpaceRecordV1["lifecycle"],
    context: SpaceMutationContext,
    transition: (
      record: SpaceRecordV1,
      lifecycle: SpaceRecordV1["lifecycle"],
    ) => SpaceRecordV1,
  ): Promise<SpaceRecordV1> {
    const current = await this.get(spaceId);
    if (!current) {
      throw new SpaceRepositoryError(
        "not-found",
        `Space ${spaceId} was not found`,
      );
    }
    const next = transition(current, lifecycle);
    return this.update(spaceId, { lifecycle: next.lifecycle }, context);
  }

  async listGrants(spaceId: string): Promise<readonly SpaceGrantV1[]> {
    const snapshot = await spaceGrantCollection(spaceId, this.db).get();
    return snapshot.docs.map((doc) => {
      try {
        return parseSpaceGrant(normalizeFirestoreValue(doc.data()));
      } catch (error) {
        throw new SpaceRepositoryError(
          "invalid-child",
          error instanceof Error ? error.message : `Grant ${doc.id} is invalid`,
        );
      }
    });
  }

  async saveGrant(grant: SpaceGrantV1): Promise<SpaceGrantV1> {
    const trusted = parseSpaceGrant(grant);
    await spaceGrantCollection(trusted.spaceId, this.db)
      .doc(trusted.id)
      .set(trusted);
    return trusted;
  }

  async listRequests(spaceId: string): Promise<readonly SpaceUseRequestV1[]> {
    const snapshot = await spaceRequestCollection(spaceId, this.db).get();
    return snapshot.docs.map((doc) => {
      try {
        return parseSpaceUseRequest(normalizeFirestoreValue(doc.data()));
      } catch (error) {
        throw new SpaceRepositoryError(
          "invalid-child",
          error instanceof Error
            ? error.message
            : `Request ${doc.id} is invalid`,
        );
      }
    });
  }

  /** Query the single Space-owned queue across Spaces for a requesting Cohort. */
  async listRequestsForRequester(
    requesterKind: SpaceUseRequestV1["requesterKind"],
    requesterId: string,
  ): Promise<readonly SpaceUseRequestV1[]> {
    const snapshot = await this.db
      .collectionGroup(SPACE_REQUESTS_SUBCOLLECTION)
      .where("requesterId", "==", requesterId.trim())
      .get();
    return snapshot.docs.flatMap((doc) => {
      try {
        const request = parseSpaceUseRequest(
          normalizeFirestoreValue(doc.data()),
        );
        return request.requesterKind === requesterKind ? [request] : [];
      } catch (error) {
        throw new SpaceRepositoryError(
          "invalid-child",
          error instanceof Error
            ? error.message
            : `Request ${doc.id} is invalid`,
        );
      }
    });
  }

  async getRequest(
    spaceId: string,
    requestId: string,
  ): Promise<SpaceUseRequestV1 | null> {
    const snapshot = await spaceRequestCollection(spaceId, this.db)
      .doc(requestId.trim())
      .get();
    if (!snapshot.exists) {
      return null;
    }
    try {
      return parseSpaceUseRequest(normalizeFirestoreValue(snapshot.data()));
    } catch (error) {
      throw new SpaceRepositoryError(
        "invalid-child",
        error instanceof Error
          ? error.message
          : `Request ${requestId} is invalid`,
      );
    }
  }

  async saveRequest(request: SpaceUseRequestV1): Promise<SpaceUseRequestV1> {
    const trusted = parseSpaceUseRequest(request);
    await spaceRequestCollection(trusted.spaceId, this.db)
      .doc(trusted.id)
      .set(trusted);
    return trusted;
  }

  /** Create once by stable id. Retries return the original request and never overwrite a decision. */
  async createRequest(request: SpaceUseRequestV1): Promise<SpaceUseRequestV1> {
    const trusted = parseSpaceUseRequest(request);
    const reference = spaceRequestCollection(trusted.spaceId, this.db).doc(
      trusted.id,
    );
    let result = trusted;
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) {
        transaction.create(reference, trusted);
        return;
      }
      const existing = parseSpaceUseRequest(
        normalizeFirestoreValue(snapshot.data()),
      );
      const sameOriginalCommand =
        existing.id === trusted.id &&
        existing.spaceId === trusted.spaceId &&
        existing.requesterId === trusted.requesterId &&
        existing.requesterKind === trusted.requesterKind &&
        existing.requestedStartsAt === trusted.requestedStartsAt &&
        existing.requestedEndsAt === trusted.requestedEndsAt &&
        existing.approximateGroupSize === trusted.approximateGroupSize &&
        existing.purposeSummary === trusted.purposeSummary &&
        existing.accessNeeds === trusted.accessNeeds &&
        existing.equipmentNeeds === trusted.equipmentNeeds &&
        existing.contact === trusted.contact &&
        existing.expiresAt === trusted.expiresAt;
      if (!sameOriginalCommand) {
        throw new SpaceRequestConflictError();
      }
      result = existing;
    });
    return result;
  }

  /** Compare and decide a request in one transaction so only one reviewer wins. */
  async decideRequest(
    spaceId: string,
    requestId: string,
    expectedUpdatedAt: string,
    decide: (request: SpaceUseRequestV1) => SpaceUseRequestV1,
  ): Promise<SpaceUseRequestV1> {
    const reference = spaceRequestCollection(spaceId, this.db).doc(
      requestId.trim(),
    );
    let decided: SpaceUseRequestV1 | null = null;
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) {
        throw new SpaceRepositoryError(
          "not-found",
          `Space request ${requestId} was not found`,
        );
      }
      const current = parseSpaceUseRequest(
        normalizeFirestoreValue(snapshot.data()),
      );
      if (current.spaceId !== spaceId) {
        throw new SpaceRepositoryError(
          "invalid-child",
          `Space request ${requestId} has a mismatched path identity`,
        );
      }
      if (current.updatedAt !== expectedUpdatedAt) {
        throw new SpaceRequestConflictError();
      }
      const next = parseSpaceUseRequest(decide(current));
      if (next.id !== current.id || next.spaceId !== current.spaceId) {
        throw new SpaceRepositoryError(
          "invalid-child",
          "A request decision cannot change request identity",
        );
      }
      transaction.set(reference, next);
      decided = next;
    });
    if (!decided) {
      throw new SpaceRepositoryError(
        "not-found",
        `Space request ${requestId} was not decided`,
      );
    }
    return decided;
  }

  async listRevisions(spaceId: string): Promise<readonly SpaceRevisionV1[]> {
    const snapshot = await spaceRevisionCollection(spaceId, this.db)
      .orderBy("revision", "asc")
      .get();
    return snapshot.docs.map(revisionFromSnapshot);
  }
}

export function createSpaceRepository(
  options: SpaceRepositoryOptions = {},
): SpaceRepository {
  return new SpaceRepository(options);
}

export async function getSpace(spaceId: string): Promise<SpaceRecordV1 | null> {
  return new SpaceRepository().get(spaceId);
}

export async function getSpaceBySlug(
  slug: string,
): Promise<SpaceRecordV1 | null> {
  return new SpaceRepository().getBySlug(slug);
}

export async function getSpaces(
  options: { readonly includeClosed?: boolean; readonly limit?: number } = {},
): Promise<readonly SpaceRecordV1[]> {
  return new SpaceRepository().list(options);
}
