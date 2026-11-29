// Firestore CRUD for vouches collection

import { createHash, randomBytes } from "node:crypto";

import {
  vouchSchema,
  vouchSubmissionSchema,
  type VouchSubmission,
} from "@buffalo/schema";
import type { Vouch } from "@buffalo/schema";
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type UpdateData,
} from "firebase-admin/firestore";
import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { storedDateSchema } from "@/domain/storedDate";
import { parseVouchTokenExpiry } from "@/lib/vouchTokenExpiry";
import {
  PersistedRecordError,
  requirePersistedDate,
} from "@/projects/persistence";
import { projectCollection, projectFromSnapshot } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

type VouchFields = Record<string, unknown>;
type VouchUpdates = UpdateData<DocumentData>;
type VouchSnapshot = { exists: boolean; data: () => VouchFields };
type VouchTokenDocument = { id: string; data: () => VouchFields };
const optionalOwnerTokenFields = z.object({
  token: z.string().optional(),
  projectId: z.string().optional(),
  note: z.string().optional(),
  redeemed: z.boolean().optional(),
  redeemedVouchId: z.string().optional(),
});
type RedemptionResult =
  | { ok: true; takeBackSecret: string }
  | {
      ok: false;
      reason: "already_redeemed" | "invalid_submission" | "invalid_token";
    };
type RevocationResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "not_authorized" };
type WithdrawalResult = { ok: true } | { ok: false; reason: "not_found" };
type OwnerVisibilityResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "held_by_moderation" };

/**
 * What a witness who took part sees when they come back to withdraw: their
 * own words and whose page they are on. Nothing the owner or a visitor could
 * not already read.
 */
export interface TakeBackPreview {
  readonly builderId: string;
  readonly projectId: string | null;
  readonly authorName: string | null;
  readonly text: string | null;
}

/** The secret is shown to the witness once; only its hash is stored. */
function hashTakeBackSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export type VouchTokenState =
  | { state: "missing" }
  | { state: "active"; note?: string }
  | { state: "expired"; note?: string }
  | { state: "revoked"; note?: string }
  | { state: "redeemed"; note?: string; redeemedVouchId?: string };

export interface OwnerVouchToken {
  readonly id: string;
  readonly token: string | null;
  readonly projectId: string | null;
  readonly note: string | null;
  readonly createdAt: string | null;
  readonly expiresAt: string | null;
  readonly redeemed: boolean;
  readonly redeemedAt: string | null;
  /** The witness took their vouch back; the link stays used. */
  readonly withdrawn: boolean;
  readonly revoked: boolean;
  readonly revokedAt: string | null;
}

export interface ModeratedVouch {
  readonly id: string;
  readonly builderId: string | null;
  readonly authorName: string | null;
  readonly authorRole: string | null;
  readonly text: string | null;
  readonly relationship: string | null;
  readonly contribution: string | null;
  readonly outcome: string | null;
  readonly visible: boolean;
  readonly createdAt: string | null;
  readonly completedAt: string | null;
}

interface VouchTransaction {
  getStates: (
    vouchId: string,
    token: string,
  ) => Promise<{
    vouch: VouchSnapshot;
    token: VouchSnapshot;
  }>;
  getBuilder: (builderId: string) => Promise<VouchSnapshot>;
  getToken: (token: string) => Promise<VouchSnapshot>;
  getVouch: (vouchId: string) => Promise<VouchSnapshot>;
  updateVouch: (vouchId: string, updates: VouchUpdates) => void;
  updateToken: (token: string, updates: VouchUpdates) => void;
  deleteVouch: (vouchId: string) => void;
}

export interface VouchServiceDependencies {
  findByToken: (token: string) => Promise<Vouch | null>;
  findByTakeBackHash: (hash: string) => Promise<Vouch | null>;
  runTransaction: <T>(
    callback: (transaction: VouchTransaction) => Promise<T>,
  ) => Promise<T>;
  getCompletedForBuilder: (builderId: string) => Promise<Vouch[]>;
  getBuilderVouches: (builderId: string) => Promise<Vouch[]>;
  getBuilderTokenNotes: (builderId: string) => Promise<VouchTokenDocument[]>;
}

/** Hydrate one Firestore Vouch through an allowlisted, strict domain shape. */
export function hydrateVouch(id: string, raw: Record<string, unknown>): Vouch {
  const record = `Vouch ${id}`;
  const completedAt =
    raw["completedAt"] === undefined || raw["completedAt"] === null
      ? null
      : requirePersistedDate(raw["completedAt"], record, "completedAt");
  const parsed = vouchSchema.safeParse({
    id,
    builderId: raw["builderId"],
    projectId: raw["projectId"],
    token: raw["token"],
    // Missing witness fields are canonical null on legacy pending records.
    authorName: raw["authorName"] ?? null,
    authorRole: raw["authorRole"] ?? null,
    text: raw["text"] ?? null,
    relationship: raw["relationship"],
    contribution: raw["contribution"],
    outcome: raw["outcome"],
    createdAt: requirePersistedDate(raw["createdAt"], record, "createdAt"),
    completedAt,
    visible: raw["visible"],
    hiddenBy: raw["hiddenBy"],
  });
  if (!parsed.success) {
    throw new PersistedRecordError(
      record,
      parsed.error.issues[0]?.path.join(".") || "record",
      parsed.error.issues[0]?.message ?? "failed canonical Vouch validation",
    );
  }
  return parsed.data;
}

function safeHydrateVouch(
  id: string,
  raw: Record<string, unknown>,
): Vouch | null {
  try {
    return hydrateVouch(id, raw);
  } catch (error) {
    if (error instanceof PersistedRecordError) {
      return null;
    }
    throw error;
  }
}

function createFirestoreVouchDependencies(
  database: Firestore,
): VouchServiceDependencies {
  return {
    findByToken: async (token) => {
      const snap = await database
        .collection("vouches")
        .where("token", "==", token)
        .limit(1)
        .get();
      if (snap.empty) {
        return null;
      }
      const d = snap.docs[0]!;
      return safeHydrateVouch(d.id, d.data());
    },
    findByTakeBackHash: async (hash) => {
      const snap = await database
        .collection("vouches")
        .where("takeBackHash", "==", hash)
        .limit(1)
        .get();
      if (snap.empty) {
        return null;
      }
      const d = snap.docs[0]!;
      return safeHydrateVouch(d.id, d.data());
    },
    runTransaction: async (callback) =>
      database.runTransaction(async (txn) => {
        const transaction: VouchTransaction = {
          getStates: async (vouchId, token) => {
            const [vouch, tokenDoc] = await txn.getAll(
              database.collection("vouches").doc(vouchId),
              database.collection("vouchTokens").doc(token),
            );
            if (!vouch || !tokenDoc) {
              return {
                vouch: { exists: false, data: () => ({}) },
                token: { exists: false, data: () => ({}) },
              };
            }
            return {
              vouch: { exists: vouch.exists, data: () => vouch.data() ?? {} },
              token: {
                exists: tokenDoc.exists,
                data: () => tokenDoc.data() ?? {},
              },
            };
          },
          getBuilder: async (builderId) => {
            const builder = await txn.get(
              database.collection("builders").doc(builderId),
            );
            return {
              exists: builder.exists,
              data: () => builder.data() ?? {},
            };
          },
          getToken: async (token) => {
            const tokenDoc = await txn.get(
              database.collection("vouchTokens").doc(token),
            );
            return {
              exists: tokenDoc.exists,
              data: () => tokenDoc.data() ?? {},
            };
          },
          getVouch: async (vouchId) => {
            const vouch = await txn.get(
              database.collection("vouches").doc(vouchId),
            );
            return {
              exists: vouch.exists,
              data: () => vouch.data() ?? {},
            };
          },
          updateVouch: (vouchId, updates) => {
            txn.update(database.collection("vouches").doc(vouchId), updates);
          },
          updateToken: (token, updates) => {
            txn.update(database.collection("vouchTokens").doc(token), updates);
          },
          deleteVouch: (vouchId) => {
            txn.delete(database.collection("vouches").doc(vouchId));
          },
        };
        return callback(transaction);
      }),
    getCompletedForBuilder: async (builderId) => {
      const snap = await database
        .collection("vouches")
        .where("builderId", "==", builderId)
        .where("completedAt", "!=", null)
        .orderBy("completedAt", "desc")
        .get();
      return snap.docs.flatMap((d) => {
        const vouch = safeHydrateVouch(d.id, d.data());
        return vouch ? [vouch] : [];
      });
    },
    getBuilderVouches: async (builderId) => {
      const snap = await database
        .collection("vouches")
        .where("builderId", "==", builderId)
        .get();
      return snap.docs.flatMap((d) => {
        const vouch = safeHydrateVouch(d.id, d.data());
        return vouch ? [vouch] : [];
      });
    },
    getBuilderTokenNotes: async (builderId) => {
      const snap = await database
        .collection("vouchTokens")
        .where("builderId", "==", builderId)
        .get();
      return snap.docs.map((d) => ({ id: d.id, data: () => d.data() }));
    },
  };
}

function submissionUpdates(data: VouchSubmission): VouchUpdates {
  return {
    authorName: data.authorName,
    authorRole: data.authorRole,
    text: data.text,
    ...(data.relationship !== undefined && { relationship: data.relationship }),
    ...(data.contribution !== undefined && { contribution: data.contribution }),
    ...(data.outcome !== undefined && { outcome: data.outcome }),
  };
}

/** `visible` is opt-out: missing is public for legacy records. */
export function isPublicVouch(vouch: Vouch): boolean {
  return vouch.visible !== false;
}

/** One reciprocal identity check shared by preview and transactional writes. */
export function isCanonicalVouchTokenPair(
  token: string,
  vouch: {
    id: string;
    builderId: string;
    projectId?: unknown;
    token: unknown;
  },
  tokenData: Record<string, unknown>,
): boolean {
  return (
    vouch.token === token &&
    tokenData["vouchId"] === vouch.id &&
    tokenData["builderId"] === vouch.builderId &&
    (tokenData["token"] === undefined || tokenData["token"] === token) &&
    optionalPairIdsAgree(vouch.projectId, tokenData["projectId"])
  );
}

export interface VouchTokenIssuance {
  builderId: string;
  token: string;
  expiresAt: Date;
  project?: { id: string; storageOwnerId: string };
  note?: string;
}

export function createVouchService(
  overrides: Partial<VouchServiceDependencies> = {},
  database: Firestore = adminDb,
) {
  const dependencies: VouchServiceDependencies = {
    ...createFirestoreVouchDependencies(database),
    ...overrides,
  };

  async function getVouchByToken(token: string): Promise<Vouch | null> {
    return dependencies.findByToken(token);
  }

  async function redeemVouch(
    token: string,
    vouchId: string,
    data: VouchSubmission,
  ): Promise<RedemptionResult> {
    const submission = vouchSubmissionSchema.safeParse(data);
    if (!submission.success) {
      return { ok: false, reason: "invalid_submission" };
    }
    return dependencies.runTransaction(async (transaction) => {
      const { vouch, token: tokenSnapshot } = await transaction.getStates(
        vouchId,
        token,
      );
      if (!vouch.exists || !tokenSnapshot.exists) {
        return { ok: false, reason: "invalid_token" };
      }
      const vouchData = vouch.data();
      const builderId = vouchData["builderId"];
      if (typeof builderId !== "string" || !builderId) {
        return { ok: false, reason: "invalid_token" };
      }
      const tokenData = tokenSnapshot.data();
      if (
        !isCanonicalVouchTokenPair(
          token,
          {
            id: vouchId,
            builderId,
            token: vouchData["token"],
            projectId: vouchData["projectId"],
          },
          tokenData,
        )
      ) {
        return { ok: false, reason: "invalid_token" };
      }
      const builder = await transaction.getBuilder(builderId);
      const builderData = builder.data();
      if (
        !builder.exists ||
        isBuilderAccountDisabled({
          status: builderData["status"],
          disabled: builderData["disabled"],
        })
      ) {
        return { ok: false, reason: "invalid_token" };
      }
      if (tokenData["revokedAt"]) {
        return { ok: false, reason: "invalid_token" };
      }
      const alreadyRedeemed =
        Boolean(vouchData["completedAt"]) ||
        tokenData["redeemed"] === true ||
        Boolean(tokenData["redeemedVouchId"]);
      if (alreadyRedeemed) {
        return { ok: false, reason: "already_redeemed" };
      }
      const expiresAtDate = parseVouchTokenExpiry(tokenData["expiresAt"]);
      if (!expiresAtDate || expiresAtDate.getTime() <= Date.now()) {
        return { ok: false, reason: "invalid_token" };
      }
      const takeBackSecret = randomBytes(24).toString("base64url");
      transaction.updateVouch(vouchId, {
        ...submissionUpdates(submission.data),
        takeBackHash: hashTakeBackSecret(takeBackSecret),
        completedAt: FieldValue.serverTimestamp(),
      });
      transaction.updateToken(token, {
        redeemed: true,
        redeemedAt: FieldValue.serverTimestamp(),
        redeemedVouchId: vouchId,
      });
      return { ok: true, takeBackSecret };
    });
  }

  /** What the witness's take-back link would remove, or null if it no longer matches. */
  async function previewTakeBack(
    secret: string,
  ): Promise<TakeBackPreview | null> {
    const vouch = await dependencies.findByTakeBackHash(
      hashTakeBackSecret(secret),
    );
    if (!vouch?.completedAt) {
      return null;
    }
    return {
      builderId: vouch.builderId,
      projectId: vouch.projectId ?? null,
      authorName: vouch.authorName,
      text: vouch.text,
    };
  }

  /**
   * The witness withdraws what they said. The words are deleted, not hidden,
   * so no page, export or agent read can bring them back. The link's token
   * stays redeemed, so it can't be used to vouch again.
   */
  async function withdrawVouch(secret: string): Promise<WithdrawalResult> {
    const hash = hashTakeBackSecret(secret);
    const found = await dependencies.findByTakeBackHash(hash);
    if (!found) {
      return { ok: false, reason: "not_found" };
    }
    return dependencies.runTransaction(async (transaction) => {
      const snapshot = await transaction.getVouch(found.id);
      // Reread inside the transaction so a vouch that changed since the
      // lookup is judged by what is stored now.
      if (!snapshot.exists || snapshot.data()["takeBackHash"] !== hash) {
        return { ok: false, reason: "not_found" };
      }
      transaction.deleteVouch(found.id);
      if (found.token) {
        transaction.updateToken(found.token, {
          withdrawnAt: FieldValue.serverTimestamp(),
        });
      }
      return { ok: true };
    });
  }

  /**
   * The owner hides or shows one received vouch on their own page. What
   * moderation hid stays hidden until moderation shows it.
   */
  async function setOwnVouchVisibility(input: {
    readonly builderId: string;
    readonly id: string;
    readonly visible: boolean;
  }): Promise<OwnerVisibilityResult> {
    return dependencies.runTransaction(async (transaction) => {
      const snapshot = await transaction.getVouch(input.id);
      const data = snapshot.data();
      if (
        !snapshot.exists ||
        data["builderId"] !== input.builderId ||
        !data["completedAt"]
      ) {
        return { ok: false, reason: "not_found" };
      }
      if (data["visible"] === false && data["hiddenBy"] !== "owner") {
        return { ok: false, reason: "held_by_moderation" };
      }
      transaction.updateVouch(
        input.id,
        input.visible
          ? { visible: true, hiddenBy: FieldValue.delete() }
          : { visible: false, hiddenBy: "owner" },
      );
      return { ok: true };
    });
  }

  /**
   * Revoke one owned bearer token and cancel its pending Vouch atomically.
   * A completed attestation is historical evidence and is never deleted.
   */
  async function revokeVouchToken(
    builderId: string,
    token: string,
  ): Promise<RevocationResult> {
    return dependencies.runTransaction(async (transaction) => {
      const tokenSnapshot = await transaction.getToken(token);
      if (!tokenSnapshot.exists) {
        return { ok: false, reason: "not_found" };
      }

      const tokenData = tokenSnapshot.data();
      if (tokenData["builderId"] !== builderId) {
        return { ok: false, reason: "not_authorized" };
      }

      const vouchId = asString(tokenData["vouchId"]);
      if (!vouchId) {
        return { ok: false, reason: "not_authorized" };
      }

      const vouchSnapshot = await transaction.getVouch(vouchId);
      if (!vouchSnapshot.exists) {
        if (!tokenData["revokedAt"] && tokenData["redeemed"] !== true) {
          transaction.updateToken(token, {
            revokedAt: FieldValue.serverTimestamp(),
          });
        }
        return { ok: true };
      }

      const vouchData = vouchSnapshot.data();
      const vouchBuilderId = asString(vouchData["builderId"]);
      if (
        vouchBuilderId !== builderId ||
        !isCanonicalVouchTokenPair(
          token,
          {
            id: vouchId,
            builderId: vouchBuilderId,
            projectId: vouchData["projectId"],
            token: vouchData["token"],
          },
          tokenData,
        )
      ) {
        return { ok: false, reason: "not_authorized" };
      }

      // Redemption and revocation are competing terminal transitions. If
      // redemption committed first, preserve it without adding a contradictory
      // revocation marker. Firestore retries this transaction on either
      // document changing, so the race always converges to one terminal state.
      if (
        vouchData["completedAt"] ||
        (!tokenData["revokedAt"] &&
          (tokenData["redeemed"] === true || tokenData["redeemedVouchId"]))
      ) {
        return { ok: true };
      }

      transaction.deleteVouch(vouchId);
      // Repeated revocation still removes pending shells left by the legacy
      // token-only route, but never changes the first revocation timestamp.
      if (!tokenData["revokedAt"]) {
        transaction.updateToken(token, {
          revokedAt: FieldValue.serverTimestamp(),
        });
      }
      return { ok: true };
    });
  }

  async function getVouchesForBuilder(
    builderId: string,
    options?: { includeHidden?: boolean },
  ): Promise<Vouch[]> {
    const vouches = await dependencies.getCompletedForBuilder(builderId);
    return options?.includeHidden ? vouches : vouches.filter(isPublicVouch);
  }

  async function listVouchesForBuilder(
    builderId: string,
  ): Promise<BuilderVouchSummary[]> {
    try {
      const documents = await dependencies.getBuilderVouches(builderId);
      if (documents.length === 0) {
        return [];
      }
      const tokenByVouchId = new Map<
        string,
        { token: string; note: string | null; active: boolean }
      >();
      try {
        for (const token of await dependencies.getBuilderTokenNotes(
          builderId,
        )) {
          const data = token.data();
          if (data["builderId"] !== builderId) {
            continue;
          }
          const vouchId = asString(data["vouchId"]);
          const note = asString(data["note"]);
          const storedToken = asString(data["token"]);
          if (vouchId && (!storedToken || storedToken === token.id)) {
            const expiresAt = parseVouchTokenExpiry(data["expiresAt"]);
            tokenByVouchId.set(vouchId, {
              token: token.id,
              note,
              active:
                !data["revokedAt"] &&
                data["redeemed"] !== true &&
                !data["redeemedVouchId"] &&
                Boolean(expiresAt && expiresAt.getTime() > Date.now()),
            });
          }
        }
      } catch {
        // Completed attestations remain available. Pending requests fail
        // closed unless their live bearer token can be verified below.
      }
      const summaries = documents.flatMap((vouch): BuilderVouchSummary[] => {
        const completedAt = vouch.completedAt?.toISOString() ?? null;
        const tokenState = tokenByVouchId.get(vouch.id);
        if (
          !completedAt &&
          (!tokenState?.active || tokenState.token !== vouch.token)
        ) {
          return [];
        }
        return [
          {
            id: vouch.id,
            projectId: vouch.projectId ?? null,
            status: completedAt ? "completed" : "pending",
            requestedAt: vouch.createdAt.toISOString(),
            completedAt,
            note: tokenState?.note ?? null,
            authorName: vouch.authorName,
            authorRole: vouch.authorRole,
            relationship: vouch.relationship ?? null,
            contribution: vouch.contribution ?? null,
            outcome: vouch.outcome ?? null,
            text: vouch.text,
            visible: isPublicVouch(vouch),
            hiddenBy:
              vouch.hiddenBy ?? (isPublicVouch(vouch) ? null : "moderation"),
          },
        ];
      });
      return summaries.sort((a, b) => {
        if (a.status !== b.status) {
          return a.status === "completed" ? -1 : 1;
        }
        const aKey = a.completedAt ?? a.requestedAt ?? "";
        const bKey = b.completedAt ?? b.requestedAt ?? "";
        return bKey.localeCompare(aKey);
      });
    } catch {
      return [];
    }
  }

  /** Create the pending Vouch and bearer token atomically in the injected database. */
  async function issueVouchToken(
    issuance: VouchTokenIssuance,
  ): Promise<{ vouchId: string } | null> {
    const vouchRef = database.collection("vouches").doc();
    const tokenRef = database.collection("vouchTokens").doc(issuance.token);
    const createdAt = FieldValue.serverTimestamp();
    const vouchData = {
      builderId: issuance.builderId,
      ...(issuance.project ? { projectId: issuance.project.id } : {}),
      token: issuance.token,
      authorName: null,
      authorRole: null,
      text: null,
      createdAt,
      completedAt: null,
    };
    const tokenData = {
      token: issuance.token,
      builderId: issuance.builderId,
      ...(issuance.project ? { projectId: issuance.project.id } : {}),
      vouchId: vouchRef.id,
      createdAt,
      expiresAt: issuance.expiresAt,
      redeemed: false,
      ...(issuance.note ? { note: issuance.note } : {}),
    };

    const projectScope = issuance.project;
    return database.runTransaction(async (transaction) => {
      const builderSnapshot = await transaction.get(
        database.collection("builders").doc(issuance.builderId),
      );
      const builderData = builderSnapshot.data() ?? {};
      if (
        !builderSnapshot.exists ||
        isBuilderAccountDisabled({
          status: builderData["status"],
          disabled: builderData["disabled"],
        })
      ) {
        return null;
      }

      if (projectScope) {
        const projectSnapshot = await transaction.get(
          projectCollection(projectScope.storageOwnerId, database).doc(
            projectScope.id,
          ),
        );
        if (!projectSnapshot.exists) {
          return null;
        }
        let project;
        try {
          project = projectFromSnapshot(
            projectSnapshot,
            projectScope.storageOwnerId,
          );
        } catch (error) {
          if (error instanceof PersistedRecordError) {
            return null;
          }
          throw error;
        }
        const isCurrentOwner =
          issuance.builderId === projectScope.storageOwnerId ||
          (project.coOwnerIds ?? []).includes(issuance.builderId);
        if (!isCurrentOwner) {
          return null;
        }
      }

      transaction.create(vouchRef, vouchData);
      transaction.create(tokenRef, tokenData);
      return { vouchId: vouchRef.id };
    });
  }

  async function getVouchTokenState(
    token: string,
    vouch: Pick<Vouch, "id" | "builderId" | "projectId" | "token">,
  ): Promise<VouchTokenState> {
    const snapshot = await database.collection("vouchTokens").doc(token).get();
    if (!snapshot.exists) {
      return { state: "missing" };
    }
    const data = snapshot.data() ?? {};
    if (!isCanonicalVouchTokenPair(token, vouch, data)) {
      return { state: "missing" };
    }
    const note = asString(data["note"]) ?? undefined;
    const redeemedVouchId = asString(data["redeemedVouchId"]);
    if (data["revokedAt"]) {
      return { state: "revoked", ...(note ? { note } : {}) };
    }
    if (data["redeemed"] === true || redeemedVouchId) {
      return {
        state: "redeemed",
        ...(note ? { note } : {}),
        ...(redeemedVouchId ? { redeemedVouchId } : {}),
      };
    }
    const expiresAt = parseVouchTokenExpiry(data["expiresAt"]);
    if (!expiresAt || expiresAt.getTime() <= Date.now()) {
      return { state: "expired", ...(note ? { note } : {}) };
    }
    return { state: "active", ...(note ? { note } : {}) };
  }

  /** Owner-safe token history. Malformed or cross-owner documents fail closed. */
  async function listOwnerVouchTokens(
    builderId: string,
    limit = 50,
  ): Promise<readonly OwnerVouchToken[]> {
    const snapshot = await database
      .collection("vouchTokens")
      .where("builderId", "==", builderId)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    return snapshot.docs.flatMap((document): OwnerVouchToken[] => {
      const data = document.data();
      if (data["builderId"] !== builderId) {
        return [];
      }
      if (
        !optionalOwnerTokenFields.safeParse(data).success ||
        [
          "createdAt",
          "expiresAt",
          "redeemedAt",
          "revokedAt",
          "withdrawnAt",
        ].some(
          (field) =>
            data[field] !== undefined &&
            data[field] !== null &&
            timestampToIso(data[field]) === null,
        )
      ) {
        return [];
      }
      const revokedAt = timestampToIso(data["revokedAt"]);
      const redeemedAt = timestampToIso(data["redeemedAt"]);
      const withdrawnAt = timestampToIso(data["withdrawnAt"]);
      return [
        {
          id: document.id,
          token: asString(data["token"]),
          projectId: asString(data["projectId"]),
          note: asString(data["note"]),
          createdAt: timestampToIso(data["createdAt"]),
          expiresAt: timestampToIso(data["expiresAt"]),
          // A link whose witness took their words back was used, but it
          // stands for no vouch now: it reads as withdrawn, not redeemed.
          redeemed:
            !revokedAt &&
            !withdrawnAt &&
            (data["redeemed"] === true || Boolean(data["redeemedVouchId"])),
          redeemedAt,
          withdrawn: Boolean(withdrawnAt),
          revoked: Boolean(revokedAt),
          revokedAt,
        },
      ];
    });
  }

  /** Admin read model; routes may join public Builder labels but never read Vouch storage. */
  async function listVouchesForModeration(
    input: {
      readonly cursor?: string;
      readonly limit?: number;
    } = {},
  ): Promise<{
    readonly vouches: readonly ModeratedVouch[];
    readonly nextCursor: string | null;
  }> {
    const limit = input.limit ?? 50;
    let query = database
      .collection("vouches")
      .orderBy("createdAt", "desc")
      .limit(limit + 1);
    if (input.cursor) {
      const cursor = new Date(input.cursor);
      if (!Number.isNaN(cursor.getTime())) {
        query = query.startAfter(cursor);
      }
    }
    const snapshot = await query.get();
    const page = snapshot.docs.slice(0, limit);
    const hasMore = snapshot.docs.length > limit;
    const vouches = page.map((document): ModeratedVouch => {
      const data = document.data();
      return {
        id: document.id,
        builderId: asString(data["builderId"]),
        authorName: asString(data["authorName"]),
        authorRole: asString(data["authorRole"]),
        text: asString(data["text"]),
        relationship: asString(data["relationship"]),
        contribution: asString(data["contribution"]),
        outcome: asString(data["outcome"]),
        visible: data["visible"] !== false,
        createdAt: timestampToIso(data["createdAt"]),
        completedAt: timestampToIso(data["completedAt"]),
      };
    });
    return {
      vouches,
      nextCursor: hasMore ? (vouches.at(-1)?.createdAt ?? null) : null,
    };
  }

  async function setVouchVisibility(input: {
    readonly id: string;
    readonly visible: boolean;
    readonly moderatorId: string;
  }): Promise<boolean> {
    const reference = database.collection("vouches").doc(input.id);
    const snapshot = await reference.get();
    if (!snapshot.exists) {
      return false;
    }
    await reference.update({
      visible: input.visible,
      hiddenBy: input.visible ? FieldValue.delete() : "moderation",
      visibilityUpdatedAt: FieldValue.serverTimestamp(),
      visibilityUpdatedBy: input.moderatorId,
    });
    return true;
  }

  return {
    issueVouchToken,
    getVouchTokenState,
    listOwnerVouchTokens,
    listVouchesForModeration,
    setVouchVisibility,
    getVouchByToken,
    redeemVouch,
    previewTakeBack,
    withdrawVouch,
    setOwnVouchVisibility,
    revokeVouchToken,
    getVouchesForBuilder,
    listVouchesForBuilder,
  };
}

export interface BuilderVouchSummary {
  id: string;
  projectId: string | null;
  status: "pending" | "completed";
  requestedAt: string | null;
  completedAt: string | null;
  note: string | null;
  authorName: string | null;
  authorRole: string | null;
  relationship: string | null;
  contribution: string | null;
  outcome: string | null;
  text: string | null;
  /** False when hidden; project privacy still applies. */
  visible: boolean;
  /** Who hid it: the owner can show their own, never moderation's. */
  hiddenBy: "owner" | "moderation" | null;
}

function timestampToIso(value: unknown): string | null {
  // This moderation projection historically accepts strings or SDK timestamps.
  if (z.union([z.date(), z.number()]).safeParse(value).success) {
    return null;
  }
  const parsed = storedDateSchema.safeParse(value);
  return parsed.success && parsed.data ? parsed.data.toISOString() : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function optionalPairIdsAgree(left: unknown, right: unknown): boolean {
  const leftPresent = left !== undefined && left !== null;
  const rightPresent = right !== undefined && right !== null;
  if (!leftPresent && !rightPresent) {
    return true;
  }
  const leftId = asString(left);
  const rightId = asString(right);
  return leftPresent && rightPresent && leftId !== null && leftId === rightId;
}

const defaultVouchService = createVouchService();

export const getVouchByToken = defaultVouchService.getVouchByToken;
export const redeemVouch = defaultVouchService.redeemVouch;
export const previewTakeBack = defaultVouchService.previewTakeBack;
export const withdrawVouch = defaultVouchService.withdrawVouch;
export const setOwnVouchVisibility = defaultVouchService.setOwnVouchVisibility;
export const revokeVouchToken = defaultVouchService.revokeVouchToken;
export const getVouchesForBuilder = defaultVouchService.getVouchesForBuilder;
export const listVouchesForBuilder = defaultVouchService.listVouchesForBuilder;

export const issueVouchToken = defaultVouchService.issueVouchToken;
export const getVouchTokenState = defaultVouchService.getVouchTokenState;
export const listOwnerVouchTokens = defaultVouchService.listOwnerVouchTokens;
export const listVouchesForModeration =
  defaultVouchService.listVouchesForModeration;
export const setVouchVisibility = defaultVouchService.setVouchVisibility;
