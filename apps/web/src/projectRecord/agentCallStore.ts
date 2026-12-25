import { randomBytes } from "node:crypto";

import {
  agentCallDetail,
  agentCallDetailSchema,
  agentCallDid,
  agentCallWords,
  type AgentCallArgs,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { reachableProjects, splitLabel } from "./agents";
import type { AgentCall, AgentCallsView } from "./agentsContract";
import { RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "./core";

import { HOUR_MS, DAY_MS } from "@/time/duration";

/*
 * Agent calls: one document per record tool an agent called through the
 * builder MCP, under its person (agentCalls/{holderId}/calls). Only
 * the server reads or writes it (Firestore rules deny every client). It keeps
 * which tool, which key, which project or team, a few counts, whether it
 * went through, and when: never the text an agent sent. Kept 30 days, and
 * deleted with the account.
 */

const KEEP_MS = 30 * DAY_MS;
const HOURS = 24;
/** Calls read for the 24-hour strip; past this the strip is a floor. */
const HOURS_READ = 2000;
const SHOWN = 50;

const storedCallSchema = z.object({
  id: z.string(),
  holderId: z.string(),
  keyId: z.string(),
  label: z.string(),
  tool: z.string(),
  projectId: z.string().nullable(),
  teamId: z.string().nullable(),
  detail: agentCallDetailSchema,
  ok: z.boolean(),
  at: z.string(),
});
type StoredCall = z.infer<typeof storedCallSchema>;

/** What the MCP route hands over for each tools/call it answered. */
export interface AgentCallInput {
  readonly tool: string;
  readonly args: AgentCallArgs;
  readonly ok: boolean;
}

function calls(db: Firestore, holderId: string) {
  return db
    .collection(RECORD_COLLECTIONS.agentCalls)
    .doc(holderId)
    .collection("calls");
}

/** One document per call. Never throws: a log must not fail the call it logs. */
export async function recordAgentCalls(
  db: Firestore,
  grant: ActorGrant,
  input: readonly AgentCallInput[],
  now: Date,
): Promise<void> {
  if (grant.actor.kind !== "agent" || input.length === 0) {
    return;
  }
  const { keyId, holderId, label } = grant.actor;
  const at = now.toISOString();
  const batch = db.batch();
  for (const call of input.slice(0, 50)) {
    const id = `${at.replace(/[^0-9]/gu, "")}${randomBytes(4).toString("hex")}`;
    const stored: StoredCall = {
      id,
      holderId,
      keyId,
      label,
      tool: call.tool.slice(0, 80),
      projectId: call.args.projectId ?? null,
      teamId: call.args.teamId ?? null,
      detail: agentCallDetail(call.tool, call.args),
      ok: call.ok,
      at,
    };
    batch.set(calls(db, holderId).doc(id), storedCallSchema.parse(stored));
  }
  await batch.commit().catch(() => undefined);
}

/** The start of the hour an instant falls in. */
function hourOf(ms: number): number {
  return Math.floor(ms / HOUR_MS) * HOUR_MS;
}

/**
 * The calls a reader may see, newest first. A person sees every call their
 * agents made. An agent that reaches all its person's projects sees the same;
 * one limited to some sees its own calls and calls on the projects it
 * reaches, so it never learns another project's name. `since` asks only for
 * what came after an earlier read; without it the 24-hour strip comes too.
 */
export async function readAgentCalls(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
  since: string | null = null,
): Promise<AgentCallsView> {
  if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
    throw new RecordRuleBroken("forbidden", "This key cannot read");
  }
  const dayAgo = hourOf(now.getTime()) - (HOURS - 1) * HOUR_MS;
  const from = since && Date.parse(since) > dayAgo ? since : null;
  const [projects, keySnap, snap] = await Promise.all([
    reachableProjects(db, grant),
    db
      .collection(RECORD_COLLECTIONS.agentKeys)
      .where("holderId", "==", grant.principalId)
      .limit(200)
      .get(),
    calls(db, grant.principalId)
      .where("at", from ? ">" : ">=", from ?? new Date(dayAgo).toISOString())
      .orderBy("at", "desc")
      .limit(from ? SHOWN : HOURS_READ)
      .get(),
  ]);
  let stored = snap.docs.flatMap((doc) => {
    const parsed = storedCallSchema.safeParse(doc.data());
    return parsed.success ? [parsed.data] : [];
  });
  // A quiet day still shows the last calls made, from before it.
  if (!from && stored.length < SHOWN) {
    const older = await calls(db, grant.principalId)
      .where("at", "<", new Date(dayAgo).toISOString())
      .orderBy("at", "desc")
      .limit(SHOWN - stored.length)
      .get();
    stored = [
      ...stored,
      ...older.docs.flatMap((doc) => {
        const parsed = storedCallSchema.safeParse(doc.data());
        return parsed.success ? [parsed.data] : [];
      }),
    ];
  }

  const self = grant.actor.kind === "agent" ? grant.actor.keyId : null;
  const limited = grant.scopes !== "person" && grant.projectIds !== null;
  const visible = stored.filter(
    (call) =>
      !limited ||
      call.keyId === self ||
      (call.projectId !== null && projects.has(call.projectId)),
  );

  // A call reads under its agent's name now; a renamed agent keeps one name.
  const names = new Map(
    keySnap.docs.map((doc) => [
      doc.id,
      splitLabel(String(doc.get("label") ?? "")).name,
    ]),
  );
  const rows: AgentCall[] = visible.slice(0, SHOWN).map((call) => {
    const projectName =
      call.projectId === null ? null : (projects.get(call.projectId) ?? null);
    return {
      id: call.id,
      agentId: call.keyId,
      agentName: names.get(call.keyId) || splitLabel(call.label).name,
      tool: call.tool,
      did: agentCallDid(call.tool),
      words: agentCallWords({
        ...call,
        projectName,
        named: call.projectId !== null || call.teamId !== null,
      }),
      projectId: projectName === null ? null : call.projectId,
      projectName,
      ok: call.ok,
      at: call.at,
    };
  });

  let hours: number[] | null = null;
  if (!from) {
    hours = Array.from({ length: HOURS }, () => 0);
    for (const call of visible) {
      const index = (hourOf(Date.parse(call.at)) - dayAgo) / HOUR_MS;
      if (index >= 0 && index < HOURS) {
        hours[index] = (hours[index] ?? 0) + 1;
      }
    }
    if (grant.scopes === "person") {
      await pruneCalls(db, grant.principalId, now);
    }
  }

  return {
    calls: rows,
    hours,
    hoursCapped: !from && snap.docs.length >= HOURS_READ,
    hourAt: new Date(hourOf(now.getTime())).toISOString(),
    at: now.toISOString(),
  };
}

/** Calls past 30 days go, a few hundred at a time, when their person looks. */
async function pruneCalls(
  db: Firestore,
  holderId: string,
  now: Date,
): Promise<void> {
  try {
    const old = await calls(db, holderId)
      .where("at", "<", new Date(now.getTime() - KEEP_MS).toISOString())
      .limit(300)
      .get();
    if (old.docs.length === 0) {
      return;
    }
    const batch = db.batch();
    for (const doc of old.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  } catch {
    // Pruning is housekeeping; the read already answered.
  }
}

/** Every call an account's agents made, gone with the account. */
export async function deleteAgentCalls(
  db: Firestore,
  holderId: string,
): Promise<void> {
  await db.recursiveDelete(
    db.collection(RECORD_COLLECTIONS.agentCalls).doc(holderId),
  );
}
