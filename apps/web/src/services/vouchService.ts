// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — VOUCH SERVICE
// Firestore CRUD for vouches collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  FieldValue,
  type DocumentData,
  type UpdateData,
} from "firebase-admin/firestore";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Vouch } from "@/types/domain";

type VouchFieldValue =
  | Date
  | TimestampLike
  | string
  | number
  | boolean
  | null
  | undefined;
interface VouchFields {
  [key: string]: VouchFieldValue;
  authorName?: VouchFieldValue;
  authorRole?: VouchFieldValue;
  completedAt?: VouchFieldValue;
  contribution?: VouchFieldValue;
  createdAt?: VouchFieldValue;
  expiresAt?: VouchFieldValue;
  note?: VouchFieldValue;
  outcome?: VouchFieldValue;
  projectId?: VouchFieldValue;
  redeemed?: VouchFieldValue;
  redeemedVouchId?: VouchFieldValue;
  relationship?: VouchFieldValue;
  revokedAt?: VouchFieldValue;
  text?: VouchFieldValue;
  vouchId?: VouchFieldValue;
}
type VouchUpdates = UpdateData<DocumentData>;
type VouchSnapshot = { exists: boolean; data: () => VouchFields };
type VouchDocument = { id: string; data: () => VouchFields };
type VouchSubmission = {
  authorName: string;
  authorRole: string;
  text: string;
  relationship?: string;
  contribution?: string;
  outcome?: string;
};
type RedemptionResult =
  | { ok: true }
  | { ok: false; reason: "already_redeemed" | "invalid_token" };

type TimestampLike = { toDate: () => Date };

function isTimestampLike(value: VouchFieldValue): value is TimestampLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  );
}

interface VouchTransaction {
  getStates: (
    vouchId: string,
    token: string,
  ) => Promise<{
    vouch: VouchSnapshot;
    token: VouchSnapshot;
  }>;
  updateVouch: (vouchId: string, updates: VouchUpdates) => void;
  updateToken: (token: string, updates: VouchUpdates) => void;
}

export interface VouchServiceDependencies {
  randomUUID: () => string;
  addVouch: (vouch: Omit<Vouch, "id">) => Promise<string>;
  findByToken: (token: string) => Promise<Vouch | null>;
  updateVouch: (vouchId: string, updates: VouchUpdates) => Promise<void>;
  runTransaction: <T>(
    callback: (transaction: VouchTransaction) => Promise<T>,
  ) => Promise<T>;
  getCompletedForBuilder: (builderId: string) => Promise<Vouch[]>;
  getBuilderVouches: (builderId: string) => Promise<VouchDocument[]>;
  getBuilderTokenNotes: (builderId: string) => Promise<VouchDocument[]>;
  recordDiscoveryEvent: typeof recordDiscoveryEvent;
}

const defaultVouchDependencies: VouchServiceDependencies = {
  randomUUID: () => globalThis.crypto.randomUUID(),
  addVouch: async (vouch) => {
    const ref = await adminDb.collection("vouches").add({
      ...vouch,
      createdAt: FieldValue.serverTimestamp(),
    });
    return ref.id;
  },
  findByToken: async (token) => {
    const snap = await adminDb
      .collection("vouches")
      .where("token", "==", token)
      .limit(1)
      .get();
    if (snap.empty) {
      return null;
    }
    const d = snap.docs[0]!;
    return { id: d.id, ...d.data() } as Vouch;
  },
  updateVouch: async (vouchId, updates) => {
    await adminDb.collection("vouches").doc(vouchId).update(updates);
  },
  runTransaction: async (callback) =>
    adminDb.runTransaction(async (txn) => {
      const transaction: VouchTransaction = {
        getStates: async (vouchId, token) => {
          const [vouch, tokenDoc] = await txn.getAll(
            adminDb.collection("vouches").doc(vouchId),
            adminDb.collection("vouchTokens").doc(token),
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
        updateVouch: (vouchId, updates) => {
          txn.update(adminDb.collection("vouches").doc(vouchId), updates);
        },
        updateToken: (token, updates) => {
          txn.update(adminDb.collection("vouchTokens").doc(token), updates);
        },
      };
      return callback(transaction);
    }),
  getCompletedForBuilder: async (builderId) => {
    const snap = await adminDb
      .collection("vouches")
      .where("builderId", "==", builderId)
      .where("completedAt", "!=", null)
      .orderBy("completedAt", "desc")
      .get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vouch);
  },
  getBuilderVouches: async (builderId) => {
    const snap = await adminDb
      .collection("vouches")
      .where("builderId", "==", builderId)
      .get();
    return snap.docs.map((d) => ({ id: d.id, data: () => d.data() }));
  },
  getBuilderTokenNotes: async (builderId) => {
    const snap = await adminDb
      .collection("vouchTokens")
      .where("builderId", "==", builderId)
      .get();
    return snap.docs.map((d) => ({ id: d.id, data: () => d.data() }));
  },
  recordDiscoveryEvent,
};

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

export function createVouchService(
  overrides: Partial<VouchServiceDependencies> = {},
) {
  const dependencies: VouchServiceDependencies = {
    ...defaultVouchDependencies,
    ...overrides,
  };

  async function createVouch(
    builderId: string,
    projectId?: string,
  ): Promise<Vouch> {
    const vouch: Omit<Vouch, "id"> = {
      builderId,
      ...(projectId ? { projectId } : {}),
      token: dependencies.randomUUID(),
      authorName: null,
      authorRole: null,
      text: null,
      createdAt: new Date(),
      completedAt: null,
    };
    const id = await dependencies.addVouch(vouch);
    await dependencies.recordDiscoveryEvent("vouch_requested", {
      builderId,
      vouchId: id,
      ...(projectId ? { projectId } : {}),
    });
    return { id, ...vouch };
  }

  async function getVouchByToken(token: string): Promise<Vouch | null> {
    return dependencies.findByToken(token);
  }

  async function completeVouch(
    token: string,
    data: VouchSubmission,
  ): Promise<void> {
    const vouch = await getVouchByToken(token);
    if (!vouch) {
      throw new Error("Vouch not found");
    }
    await dependencies.updateVouch(vouch.id, {
      ...submissionUpdates(data),
      completedAt: FieldValue.serverTimestamp(),
    });
  }

  async function redeemVouch(
    token: string,
    vouchId: string,
    data: VouchSubmission,
  ): Promise<RedemptionResult> {
    return dependencies.runTransaction(async (transaction) => {
      const { vouch, token: tokenSnapshot } = await transaction.getStates(
        vouchId,
        token,
      );
      if (!vouch.exists || !tokenSnapshot.exists) {
        return { ok: false, reason: "invalid_token" };
      }
      const tokenData = tokenSnapshot.data();
      const { expiresAt } = tokenData;
      const expiresAtDate =
        expiresAt instanceof Date
          ? expiresAt
          : isTimestampLike(expiresAt)
            ? expiresAt.toDate()
            : undefined;
      const invalidToken =
        tokenData["vouchId"] !== vouchId ||
        Boolean(tokenData["revokedAt"]) ||
        Boolean(expiresAtDate && expiresAtDate.getTime() <= Date.now());
      if (invalidToken) {
        return { ok: false, reason: "invalid_token" };
      }
      const alreadyRedeemed =
        Boolean(vouch.data()["completedAt"]) ||
        tokenData["redeemed"] === true ||
        Boolean(tokenData["redeemedVouchId"]);
      if (alreadyRedeemed) {
        return { ok: false, reason: "already_redeemed" };
      }
      transaction.updateVouch(vouchId, {
        ...submissionUpdates(data),
        completedAt: FieldValue.serverTimestamp(),
      });
      transaction.updateToken(token, {
        redeemed: true,
        redeemedAt: FieldValue.serverTimestamp(),
        redeemedVouchId: vouchId,
      });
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
      const noteByVouchId = new Map<string, string>();
      try {
        for (const token of await dependencies.getBuilderTokenNotes(
          builderId,
        )) {
          const data = token.data();
          const vouchId = asString(data["vouchId"]);
          const note = asString(data["note"]);
          if (vouchId && note) {
            noteByVouchId.set(vouchId, note);
          }
        }
      } catch {
        // Notes are optional; a token read failure must not hide owner vouches.
      }
      const summaries = documents.map((document) => {
        const data = document.data();
        const completedAt = toIso(data["completedAt"]);
        return {
          id: document.id,
          projectId: asString(data["projectId"]),
          status: completedAt ? "completed" : "pending",
          requestedAt: toIso(data["createdAt"]),
          completedAt,
          note: noteByVouchId.get(document.id) ?? null,
          authorName: asString(data["authorName"]),
          authorRole: asString(data["authorRole"]),
          relationship: asString(data["relationship"]),
          contribution: asString(data["contribution"]),
          outcome: asString(data["outcome"]),
          text: asString(data["text"]),
        } satisfies BuilderVouchSummary;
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

  return {
    createVouch,
    getVouchByToken,
    completeVouch,
    redeemVouch,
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
}

function toIso(value: VouchFieldValue): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (isTimestampLike(value)) {
    try {
      return value.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function asString(value: VouchFieldValue): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

const defaultVouchService = createVouchService();

export const createVouch = defaultVouchService.createVouch;
export const getVouchByToken = defaultVouchService.getVouchByToken;
export const completeVouch = defaultVouchService.completeVouch;
export const redeemVouch = defaultVouchService.redeemVouch;
export const getVouchesForBuilder = defaultVouchService.getVouchesForBuilder;
export const listVouchesForBuilder = defaultVouchService.listVouchesForBuilder;
