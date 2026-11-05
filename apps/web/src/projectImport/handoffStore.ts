import "server-only";

import { randomBytes } from "node:crypto";

import {
  type Handoff,
  type HandoffKind,
  type AnalysisKey,
  type ProjectCheck,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  handoffBrief,
  handoffTitle,
  isSafeWebhookUrl,
  PERSONAL_AGENTS,
  type PersonalAgent,
  type PersonalAgentKey,
} from "./handoffs";
import { putChecks, readImportState } from "./store";

import { BuildConflict, BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

const shareOwnerSchema = z.object({ uid: z.string().min(1) });

// builders/{uid}/handoffs/{id}          work waiting for, or done by, the owner's agent
// builders/{uid}/personalAgents/{id}    agents the owner connected (name + optional webhook)
// projectImportShares/{token}           public read-only view of an owner's grid

const builder = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid);
const handoffs = (uid: string, db: Firestore) =>
  builder(uid, db).collection("handoffs");
const agents = (uid: string, db: Firestore) =>
  builder(uid, db).collection("personalAgents");
const shares = (db: Firestore) => db.collection("projectImportShares");

export function siteUrl(): string {
  return (
    process.env["NEXT_PUBLIC_SITE_URL"] || "https://buffaloprojects.com"
  ).replace(/\/+$/, "");
}

export async function createHandoff(
  uid: string,
  input: {
    repo: string;
    kind: HandoffKind;
    analysis?: AnalysisKey;
    problem?: string;
  },
  options: { db?: Firestore; fetchImpl?: typeof fetch } = {},
): Promise<Handoff> {
  const db = options.db ?? adminDb;
  const state = await readImportState(uid, db);
  const project = state?.projects.find(
    (candidate) => candidate.fullName === input.repo,
  );
  if (!project) {
    throw new BuildInvalid("That project isn't in your import");
  }
  if (input.kind === "check" && !input.analysis) {
    throw new BuildInvalid("Say which check to run");
  }

  const ref = handoffs(uid, db).doc();
  const handoff: Handoff = {
    id: ref.id,
    repo: project.fullName,
    kind: input.kind,
    title: handoffTitle(input.kind, project.name, input.analysis),
    brief: handoffBrief({
      project,
      kind: input.kind,
      analysis: input.analysis,
      problem: input.problem,
      reportUrl: `${siteUrl()}/api/project-import/handoffs/${ref.id}/result`,
    }),
    status: "queued",
    createdAt: new Date().toISOString(),
  };
  // Firestore rejects undefined fields, so the check name is added only when present.
  if (input.analysis) {
    handoff.analysis = input.analysis;
  }
  await ref.set(handoff);
  await notifyWebhooks(uid, handoff, db, options.fetchImpl ?? fetch);
  return handoff;
}

export async function listHandoffs(
  uid: string,
  status?: Handoff["status"],
  db: Firestore = adminDb,
): Promise<Handoff[]> {
  const snapshot = await handoffs(uid, db)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  const all = snapshot.docs.map((doc) => doc.data() as Handoff);
  return status ? all.filter((handoff) => handoff.status === status) : all;
}

/** First come, first served: only a queued handoff can be claimed. */
export async function claimHandoff(
  uid: string,
  id: string,
  agent: string,
  db: Firestore = adminDb,
): Promise<Handoff> {
  const ref = handoffs(uid, db).doc(id);
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) {
      throw new BuildInvalid("No such handoff");
    }
    const handoff = snapshot.data() as Handoff;
    if (handoff.status !== "queued") {
      throw new BuildConflict(`Already ${handoff.status}`);
    }
    const claimed: Handoff = {
      ...handoff,
      status: "claimed",
      claimedBy: agent,
      claimedAt: new Date().toISOString(),
    };
    tx.set(ref, claimed);
    return claimed;
  });
}

export async function finishHandoff(
  uid: string,
  id: string,
  input: {
    status: "done" | "failed";
    summary: string;
    url?: string;
    checks?: ProjectCheck[];
  },
  db: Firestore = adminDb,
): Promise<Handoff> {
  const ref = handoffs(uid, db).doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    throw new BuildInvalid("No such handoff");
  }
  const handoff = snapshot.data() as Handoff;
  if (handoff.status === "done" || handoff.status === "cancelled") {
    throw new BuildConflict(`Already ${handoff.status}`);
  }
  if (input.checks?.some((check) => check.repo !== handoff.repo)) {
    throw new BuildInvalid("Checks must be for this handoff's repository");
  }
  const result: NonNullable<Handoff["result"]> = {
    summary: input.summary,
    finishedAt: new Date().toISOString(),
  };
  if (input.url) {
    result.url = input.url;
  }
  const finished: Handoff = { ...handoff, status: input.status, result };
  await ref.set(finished);
  if (input.checks?.length) {
    await putChecks(uid, input.checks, db);
  }
  return finished;
}

export async function cancelHandoff(
  uid: string,
  id: string,
  db: Firestore = adminDb,
): Promise<void> {
  const ref = handoffs(uid, db).doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return;
  }
  const handoff = snapshot.data() as Handoff;
  if (handoff.status === "queued" || handoff.status === "claimed") {
    await ref.set({ ...handoff, status: "cancelled" });
  }
}

// ── Personal agents ──────────────────────────────────────────────────────

export async function listPersonalAgents(
  uid: string,
  db: Firestore = adminDb,
): Promise<PersonalAgent[]> {
  const snapshot = await agents(uid, db).orderBy("createdAt").get();
  return snapshot.docs.map((doc) => doc.data() as PersonalAgent);
}

export async function connectPersonalAgent(
  uid: string,
  input: { agent: PersonalAgentKey; webhookUrl?: string },
  db: Firestore = adminDb,
): Promise<PersonalAgent> {
  if (input.webhookUrl && !isSafeWebhookUrl(input.webhookUrl)) {
    throw new BuildInvalid("Webhooks must be https on a public host");
  }
  const ref = agents(uid, db).doc();
  const entry: PersonalAgent = {
    id: ref.id,
    agent: input.agent,
    label:
      PERSONAL_AGENTS.find((candidate) => candidate.key === input.agent)
        ?.label ?? input.agent,
    createdAt: new Date().toISOString(),
  };
  if (input.webhookUrl) {
    entry.webhookUrl = input.webhookUrl;
  }
  await ref.set(entry);
  return entry;
}

export async function removePersonalAgent(
  uid: string,
  id: string,
  db: Firestore = adminDb,
): Promise<void> {
  await agents(uid, db).doc(id).delete();
}

/**
 * Tell connected agents there's work. The payload names the handoff and where
 * to read it; the brief itself is fetched with the owner's API key, so a
 * webhook never carries private repository details.
 */
async function notifyWebhooks(
  uid: string,
  handoff: Handoff,
  db: Firestore,
  fetchImpl: typeof fetch,
): Promise<void> {
  const targets = (await listPersonalAgents(uid, db)).filter(
    (agent) => agent.webhookUrl && isSafeWebhookUrl(agent.webhookUrl),
  );
  await Promise.all(
    targets.map((agent) =>
      fetchImpl(agent.webhookUrl!, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "BuffaloProjects-Handoff/1",
        },
        body: JSON.stringify({
          type: "handoff.queued",
          id: handoff.id,
          title: handoff.title,
          claimUrl: `${siteUrl()}/api/project-import/handoffs/${handoff.id}/claim`,
          listUrl: `${siteUrl()}/api/project-import/handoffs?status=queued`,
        }),
        redirect: "manual",
        signal: AbortSignal.timeout(5_000),
      }).catch(() => null),
    ),
  );
}

// ── Share links ──────────────────────────────────────────────────────────

export async function createShare(
  uid: string,
  db: Firestore = adminDb,
): Promise<string> {
  const state = await readImportState(uid, db);
  const previous = state?.shareToken;
  const token = randomBytes(12).toString("base64url");
  const batch = db.batch();
  if (previous) {
    batch.delete(shares(db).doc(previous));
  }
  batch.set(shares(db).doc(token), {
    uid,
    createdAt: new Date().toISOString(),
  });
  batch.set(
    builder(uid, db).collection("projectImport").doc("state"),
    { shareToken: token },
    { merge: true },
  );
  await batch.commit();
  return token;
}

export async function revokeShare(
  uid: string,
  db: Firestore = adminDb,
): Promise<void> {
  const state = await readImportState(uid, db);
  const batch = db.batch();
  if (state?.shareToken) {
    batch.delete(shares(db).doc(state.shareToken));
  }
  batch.set(
    builder(uid, db).collection("projectImport").doc("state"),
    { shareToken: null },
    { merge: true },
  );
  await batch.commit();
}

export async function ownerForShare(
  token: string,
  db: Firestore = adminDb,
): Promise<string | null> {
  if (!/^[\w-]{10,40}$/.test(token)) {
    return null;
  }
  const snapshot = await shares(db).doc(token).get();
  const parsed = shareOwnerSchema.safeParse(snapshot.data());
  return parsed.success ? parsed.data.uid : null;
}
