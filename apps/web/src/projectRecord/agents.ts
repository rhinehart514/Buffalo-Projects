import {
  agentKeySchema,
  recordEventSchema,
  recordProjectSchema,
  type AgentKey,
  type agentsAnswerSchema,
  type Answer,
  type RecordEvent,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { AgentsView } from "./agentsContract";
import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "./core";

import { DAY_MS } from "@/time/duration";

/*
 * Agents: every agent a person connected, what each may do and reach, and
 * what agents recorded lately on the person's projects. Activity is read from
 * the record's own events, never from request logs.
 */

export const AGENT_WEEKS = 12;
const WEEK_MS = 7 * DAY_MS;
/** Projects read for activity, and agent events read from each. */
const PROJECTS_READ = 60;
const EVENTS_PER_PROJECT = 5000;
const RECENT_SHOWN = 30;
/** What sign-in appends to the client's name (`keyLabelFor` in oauth.ts). */
export const SIGNED_IN_SUFFIX = " (signed in)";

/** A focus line expires in half an hour: what an agent is doing, not what it did. */
const counts = (event: RecordEvent) =>
  event.actor.kind === "agent" && event.kind !== "focus";

export function splitLabel(label: string): {
  name: string;
  via: "sign-in" | "key";
} {
  return label.endsWith(SIGNED_IN_SUFFIX)
    ? { name: label.slice(0, -SIGNED_IN_SUFFIX.length), via: "sign-in" }
    : { name: label, via: "key" };
}

/** Which week of the window an instant falls in, 0 the oldest; -1 outside. */
export function weekIndex(at: string, now: Date): number {
  const age = now.getTime() - Date.parse(at);
  if (!(age >= 0) || age >= AGENT_WEEKS * WEEK_MS) {
    return -1;
  }
  return AGENT_WEEKS - 1 - Math.floor(age / WEEK_MS);
}

/** The projects a credential reaches, by id, with their names. */
export async function reachableProjects(
  db: Firestore,
  grant: ActorGrant,
): Promise<Map<string, string>> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  const projects = new Map<string, string>();
  for (const doc of snap.docs) {
    const project = recordProjectSchema.safeParse(doc.data());
    if (
      project.success &&
      (grant.projectIds === null || grant.projectIds.includes(project.data.id))
    ) {
      projects.set(project.data.id, project.data.name);
    }
  }
  return projects;
}

async function agentEvents(
  db: Firestore,
  projectIds: readonly string[],
  since: string,
): Promise<RecordEvent[]> {
  const queue = [...projectIds];
  const events: RecordEvent[] = [];
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      // Only what agents wrote: a busy repository's own events (thousands of
      // commits and deploys) would otherwise crowd agents' records out of
      // the window. An equality filter needs no composite index.
      const snap = await projectRef(db, id)
        .collection(RECORD_COLLECTIONS.events)
        .where("actor.kind", "==", "agent")
        .limit(EVENTS_PER_PROJECT)
        .get();
      for (const doc of snap.docs) {
        const event = recordEventSchema.safeParse(doc.data());
        if (
          event.success &&
          counts(event.data) &&
          event.data.recordedAt >= since
        ) {
          events.push(event.data);
        }
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(8, projectIds.length) }, worker),
  );
  return events;
}

/**
 * The Agents page, and what an agent may read of it. A person sees every key
 * they hold. An agent sees only through its own reach: itself, and the
 * holder's other agents that share a project with it, each listed with only
 * the projects they share, so a key limited to one project never learns the
 * names of the others.
 */
export async function readAgents(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<AgentsView> {
  if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
    throw new RecordRuleBroken("forbidden", "This key cannot read");
  }
  const [projects, keySnap] = await Promise.all([
    reachableProjects(db, grant),
    db
      .collection(RECORD_COLLECTIONS.agentKeys)
      .where("holderId", "==", grant.principalId)
      .limit(200)
      .get(),
  ]);
  const since = new Date(now.getTime() - AGENT_WEEKS * WEEK_MS).toISOString();
  const projectIds = [...projects.keys()].slice(0, PROJECTS_READ);
  const events = await agentEvents(db, projectIds, since);

  const weeks = new Map<string, number[]>();
  const lastRecorded = new Map<string, string>();
  for (const event of events) {
    if (event.actor.kind !== "agent") {
      continue;
    }
    const week = weekIndex(event.recordedAt, now);
    if (week < 0) {
      continue;
    }
    const row =
      weeks.get(event.actor.keyId) ??
      Array.from({ length: AGENT_WEEKS }, () => 0);
    row[week] = (row[week] ?? 0) + 1;
    weeks.set(event.actor.keyId, row);
    const last = lastRecorded.get(event.actor.keyId);
    if (!last || event.recordedAt > last) {
      lastRecorded.set(event.actor.keyId, event.recordedAt);
    }
  }

  const self = grant.actor.kind === "agent" ? grant.actor.keyId : null;
  const keys = keySnap.docs
    .map((doc) => agentKeySchema.safeParse(doc.data()))
    .flatMap((parsed) => (parsed.success ? [parsed.data] : []))
    .filter((key) => !key.revokedAt);

  const agents = keys.flatMap((key) => {
    const reach =
      key.projectIds === null
        ? grant.projectIds === null
          ? null
          : [...projects.keys()]
        : key.projectIds.filter((id) => projects.has(id));
    if (
      self !== null &&
      key.id !== self &&
      reach !== null &&
      reach.length === 0
    ) {
      return [];
    }
    const { name, via } = splitLabel(key.label);
    const row =
      weeks.get(key.id) ?? Array.from({ length: AGENT_WEEKS }, () => 0);
    return [
      {
        id: key.id,
        name,
        via,
        scopes: key.scopes.filter((scope) => scope !== "loops"),
        projects:
          reach === null
            ? null
            : reach.map((id) => ({
                id,
                name: projects.get(id) ?? "A project",
              })),
        createdAt: key.createdAt,
        lastUsedAt: key.lastUsedAt,
        lastRecordedAt: lastRecorded.get(key.id) ?? null,
        weeks: row,
        you: key.id === self,
      },
    ];
  });
  agents.sort((a, b) =>
    (b.lastRecordedAt ?? b.createdAt).localeCompare(
      a.lastRecordedAt ?? a.createdAt,
    ),
  );

  // An event keeps the label its key had when it was written; a renamed
  // agent reads under its name now.
  const currentName = new Map(
    keys.map((key) => [key.id, splitLabel(key.label).name]),
  );
  const recent = events
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .slice(0, RECENT_SHOWN)
    .flatMap((event) =>
      event.actor.kind === "agent"
        ? [
            {
              id: event.id,
              projectId: event.projectId,
              projectName: projects.get(event.projectId) ?? "A project",
              agentId: event.actor.keyId,
              agentName:
                currentName.get(event.actor.keyId) ??
                splitLabel(event.actor.label).name,
              yours: event.actor.holderId === grant.principalId,
              kind: event.kind,
              title: event.title,
              at: event.recordedAt,
            },
          ]
        : [],
    );

  return {
    agents: agents satisfies Answer<typeof agentsAnswerSchema>["agents"],
    recent,
    projects: [...projects].map(([id, name]) => ({ id, name })),
    weeksEndAt: now.toISOString(),
  };
}

/**
 * Rename a key or change which projects it reaches. Only its holder, signed
 * in, does this (the route is person-only); a key never changes a key. A
 * project a key may reach must be one the holder is on.
 */
export async function changeAgentKey(
  db: Firestore,
  holderId: string,
  keyId: string,
  patch: {
    name?: string | undefined;
    projectIds?: string[] | null | undefined;
  },
): Promise<void> {
  const allowed =
    patch.projectIds && patch.projectIds.length > 0
      ? await reachableProjects(db, {
          actor: { kind: "person", id: holderId },
          principalId: holderId,
          scopes: "person",
          projectIds: null,
        })
      : null;
  if (patch.projectIds && patch.projectIds.length === 0) {
    throw new RecordRuleBroken(
      "invalid",
      "Pick at least one project, or switch the agent off",
    );
  }
  if (allowed && patch.projectIds?.some((id) => !allowed.has(id))) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  await db.runTransaction(async (tx) => {
    const ref = db.collection(RECORD_COLLECTIONS.agentKeys).doc(keyId);
    const snap = await tx.get(ref);
    const key = agentKeySchema.safeParse(snap.data());
    if (!snap.exists || !key.success || key.data.holderId !== holderId) {
      throw new RecordRuleBroken("not-found", "That key is unavailable");
    }
    if (key.data.revokedAt) {
      throw new RecordRuleBroken("conflict", "This agent is switched off");
    }
    const update: Partial<Pick<AgentKey, "label" | "projectIds">> = {};
    if (patch.name !== undefined) {
      const { via } = splitLabel(key.data.label);
      const suffix = via === "sign-in" ? SIGNED_IN_SUFFIX : "";
      update.label = `${patch.name.trim().slice(0, 60 - suffix.length)}${suffix}`;
    }
    if (patch.projectIds !== undefined) {
      update.projectIds =
        patch.projectIds === null ? null : [...new Set(patch.projectIds)];
    }
    // Parse the whole key so nothing it stores can break the next verify.
    agentKeySchema.parse({ ...key.data, ...update });
    tx.update(ref, update);
  });
}
