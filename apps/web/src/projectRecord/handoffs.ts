import {
  HANDOFF_LIMITS,
  HANDOFF_STATE_WORDS,
  HANDOFF_TERMINAL,
  handoffSchema,
  type Actor,
  type Handoff,
  type HandoffArtifact,
  type HandoffCreate,
  type HandoffMove,
  type HandoffParty,
  type HandoffState,
  type HandoffUpdate,
  type RecordProject,
} from "@buffalo/schema";

import { RecordRuleBroken, sha256, type ActorGrant } from "./core";

/**
 * Pure rules for handoffs: work handed between people and agents on one
 * Project, in the A2A task shape. Storage is handoffStore.ts. Only the asker
 * or the assignee moves one, and only a person finishes what needs consent.
 */

/** The job named on moves the record makes itself, when access changes. */
export const HANDOFF_ACCESS_JOB = "access-change";

export function partyKey(party: HandoffParty): string {
  return party.kind === "person" ? `p:${party.id}` : `a:${party.keyId}`;
}

/** The person standing behind a party: themselves, or a key's holder. */
export function partyHolder(party: HandoffParty): string {
  return party.kind === "person" ? party.id : party.holderId;
}

/** The party a caller acts as when it hands off: a person or its own key. */
export function actorParty(actor: Actor): HandoffParty {
  if (actor.kind === "person") {
    return { kind: "person", id: actor.id };
  }
  if (actor.kind === "agent") {
    return {
      kind: "agent",
      keyId: actor.keyId,
      holderId: actor.holderId,
      label: actor.label,
    };
  }
  throw new RecordRuleBroken(
    "forbidden",
    "Only a person or an agent hands off work",
  );
}

/**
 * Whether a caller acts for a party: a person for themselves, a key for
 * itself, and the person holding a key for that key's work.
 */
export function actsFor(actor: Actor, party: HandoffParty): boolean {
  if (party.kind === "person") {
    return actor.kind === "person" && actor.id === party.id;
  }
  return (
    (actor.kind === "agent" && actor.keyId === party.keyId) ||
    (actor.kind === "person" && actor.id === party.holderId)
  );
}

/** Sending the same clientId again from the same caller lands on one id. */
export function handoffId(
  projectId: string,
  from: HandoffParty,
  clientId: string,
): string {
  return `h${sha256(`handoff\n${projectId}\n${partyKey(from)}\n${clientId}`).slice(0, 39)}`;
}

/**
 * Who it waits on now. Submitted or working waits on a person assignee (an
 * agent assignee is its own worker). Needs a person waits on the people
 * behind both sides, except a person who just asked for it.
 */
export function waitingOnOf(
  handoff: Pick<Handoff, "from" | "to" | "state">,
  movedBy: Actor,
): string[] {
  if (HANDOFF_TERMINAL.has(handoff.state)) {
    return [];
  }
  if (handoff.state !== "input-required") {
    return handoff.to.kind === "person" ? [handoff.to.id] : [];
  }
  const people = new Set([partyHolder(handoff.from), partyHolder(handoff.to)]);
  if (movedBy.kind === "person" && people.size > 1) {
    people.delete(movedBy.id);
  }
  return [...people];
}

function involvedIn(
  from: HandoffParty,
  to: HandoffParty,
  history: readonly HandoffMove[],
): string[] {
  const people = new Set([partyHolder(from), partyHolder(to)]);
  for (const move of history) {
    if (move.by.kind === "person") {
      people.add(move.by.id);
    } else if (move.by.kind === "agent") {
      people.add(move.by.holderId);
    }
  }
  return [...people];
}

/** Every stored field that follows from the others, computed in one place. */
function withQueryFields(
  handoff: Omit<
    Handoff,
    "open" | "asker" | "assignee" | "holders" | "waitingOn" | "involved"
  >,
  movedBy: Actor,
): Handoff {
  return handoffSchema.parse({
    ...handoff,
    open: !HANDOFF_TERMINAL.has(handoff.state),
    asker: partyKey(handoff.from),
    assignee: partyKey(handoff.to),
    holders: [...new Set([partyHolder(handoff.from), partyHolder(handoff.to)])],
    waitingOn: waitingOnOf(handoff, movedBy),
    involved: involvedIn(handoff.from, handoff.to, handoff.history),
  });
}

export function planHandoff(input: {
  readonly projectId: string;
  readonly grant: ActorGrant;
  readonly create: HandoffCreate;
  /** The assignee, already checked to have access to the Project. */
  readonly to: HandoffParty;
  readonly now: Date;
}): Handoff {
  const { grant, create, now } = input;
  const from = actorParty(grant.actor);
  if (partyKey(from) === partyKey(input.to)) {
    throw new RecordRuleBroken("invalid", "Hand it to someone else");
  }
  const at = now.toISOString();
  return withQueryFields(
    {
      id: handoffId(input.projectId, from, create.clientId),
      projectId: input.projectId,
      ask: create.ask,
      detail: create.detail || null,
      url: create.url ?? null,
      needsPerson: create.needsPerson,
      from,
      to: input.to,
      state: "submitted",
      history: [{ state: "submitted", at, by: grant.actor, message: null }],
      artifacts: [],
      createdAt: at,
      updatedAt: at,
    },
    grant.actor,
  );
}

function mergeArtifacts(
  kept: readonly HandoffArtifact[],
  added: readonly HandoffArtifact[],
): HandoffArtifact[] {
  const byUrl = new Map(kept.map((artifact) => [artifact.url, artifact]));
  for (const artifact of added) {
    byUrl.set(artifact.url, artifact);
  }
  if (byUrl.size > HANDOFF_LIMITS.artifacts) {
    throw new RecordRuleBroken(
      "invalid",
      `A handoff keeps at most ${HANDOFF_LIMITS.artifacts} links`,
    );
  }
  return [...byUrl.values()];
}

function stripQueryFields(handoff: Handoff) {
  const {
    open: _open,
    asker: _asker,
    assignee: _assignee,
    holders: _holders,
    waitingOn: _waitingOn,
    involved: _involved,
    ...base
  } = handoff;
  return base;
}

/** Which states each side may move to. Submitted is only where one starts. */
const ASKER_MOVES: ReadonlySet<HandoffState> = new Set([
  "working",
  "input-required",
  "completed",
  "canceled",
]);
const ASSIGNEE_MOVES: ReadonlySet<HandoffState> = new Set([
  "working",
  "input-required",
  "completed",
  "failed",
]);

/**
 * Move a handoff, as A2A moves a task. The assignee works, asks for a
 * person, finishes or fails it; the asker answers, accepts or cancels it.
 * A finished one stays finished: hand off again for more.
 */
export function moveHandoff(
  handoff: Handoff,
  actor: Actor,
  update: HandoffUpdate,
  now: Date,
): Handoff {
  const asker = actsFor(actor, handoff.from);
  const assignee = actsFor(actor, handoff.to);
  if (!asker && !assignee) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only who asked or who it is handed to moves a handoff",
    );
  }
  if (!handoff.open) {
    throw new RecordRuleBroken(
      "conflict",
      `This handoff is ${HANDOFF_STATE_WORDS[handoff.state].toLowerCase()}; hand off again for more work`,
    );
  }
  const allowed =
    (asker && ASKER_MOVES.has(update.state)) ||
    (assignee && ASSIGNEE_MOVES.has(update.state));
  if (!allowed) {
    throw new RecordRuleBroken(
      "forbidden",
      update.state === "canceled"
        ? "Only who asked cancels a handoff; mark it failed with a message instead"
        : "Only who it is handed to marks it failed; cancel it instead",
    );
  }
  if (
    update.state === "completed" &&
    handoff.needsPerson &&
    actor.kind !== "person"
  ) {
    throw new RecordRuleBroken(
      "forbidden",
      "This needs a person's consent, so only a person marks it done. Move it to input-required (needs a person) with what is ready",
    );
  }
  const unchanged =
    update.state === handoff.state && !update.message && !update.artifacts;
  if (unchanged) {
    return handoff;
  }
  if (handoff.history.length >= HANDOFF_LIMITS.history) {
    throw new RecordRuleBroken(
      "conflict",
      "This handoff has moved too many times; finish it and hand off again",
    );
  }
  const at = now.toISOString();
  return withQueryFields(
    {
      ...stripQueryFields(handoff),
      state: update.state,
      history: [
        ...handoff.history,
        { state: update.state, at, by: actor, message: update.message ?? null },
      ],
      artifacts: mergeArtifacts(handoff.artifacts, update.artifacts ?? []),
      updatedAt: at,
    },
    actor,
  );
}

/**
 * When someone loses access to a Project, its open handoffs never wait on
 * them. Work handed to them (or to their agent) goes to an owner other than
 * who asked; with no such owner, or when they asked for it, it is canceled.
 * Null: unchanged.
 */
export function afterLeaving(
  handoff: Handoff,
  uid: string,
  members: RecordProject["members"],
  now: Date,
): Handoff | null {
  if (!handoff.open || !handoff.holders.includes(uid)) {
    return null;
  }
  const by: Actor = { kind: "system", job: HANDOFF_ACCESS_JOB };
  const at = now.toISOString();
  const base = stripQueryFields(handoff);
  const asker = partyHolder(handoff.from);
  const owner =
    asker === uid
      ? undefined
      : Object.keys(members)
          .filter((id) => members[id] === "owner" && id !== uid && id !== asker)
          .sort()[0];
  const move = (state: HandoffState, message: string): HandoffMove[] =>
    [...handoff.history, { state, at, by, message }].slice(
      -HANDOFF_LIMITS.history,
    );
  if (!owner) {
    return withQueryFields(
      {
        ...base,
        state: "canceled",
        history: move(
          "canceled",
          asker === uid
            ? "Who asked left the project"
            : "Who it was handed to left the project",
        ),
        updatedAt: at,
      },
      by,
    );
  }
  return withQueryFields(
    {
      ...base,
      to: { kind: "person", id: owner },
      state: "submitted",
      history: move(
        "submitted",
        "Who it was handed to left the project; handed to an owner",
      ),
      updatedAt: at,
    },
    by,
  );
}

/** A revoked key's open work goes to the person who held it. Null: unchanged. */
export function afterKeyRevoked(
  handoff: Handoff,
  keyId: string,
  now: Date,
): Handoff | null {
  if (
    !handoff.open ||
    handoff.to.kind !== "agent" ||
    handoff.to.keyId !== keyId
  ) {
    return null;
  }
  const holder: HandoffParty = { kind: "person", id: handoff.to.holderId };
  const by: Actor = { kind: "system", job: HANDOFF_ACCESS_JOB };
  const at = now.toISOString();
  // Handed by its own holder: it comes back to them as needing a person.
  const back = partyKey(holder) === partyKey(handoff.from);
  const state: HandoffState = back ? "input-required" : "submitted";
  const move: HandoffMove = {
    state,
    at,
    by,
    message: back
      ? "The agent's key was revoked"
      : "The agent's key was revoked; handed to the person who held it",
  };
  return withQueryFields(
    {
      ...stripQueryFields(handoff),
      to: back ? handoff.to : holder,
      state,
      history: [...handoff.history, move].slice(-HANDOFF_LIMITS.history),
      updatedAt: at,
    },
    by,
  );
}

/**
 * After an account is deleted, a handoff that only mentions it in its
 * history keeps its moves without the person: their moves become the
 * record's own, without their words.
 */
export function withoutMover(handoff: Handoff, uid: string): Handoff {
  const by: Actor = { kind: "system", job: "account-deletion" };
  const history = handoff.history.map((move) =>
    (move.by.kind === "person" && move.by.id === uid) ||
    (move.by.kind === "agent" && move.by.holderId === uid)
      ? { ...move, by, message: null }
      : move,
  );
  return handoffSchema.parse({
    ...handoff,
    history,
    involved: handoff.involved.filter((id) => id !== uid),
  });
}
