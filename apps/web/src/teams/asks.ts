import "server-only";

import { createHash } from "node:crypto";

import type { TeamAsk, TeamColumnInput } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { authorizeTeam } from "./access";
import { membershipOf, readTeam } from "./store";
import { defineColumn, moveProjectIn, teamLink } from "./tableStore";

import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import {
  createHandoff,
  updateHandoff,
  type HandoffRead,
} from "@/projectRecord/handoffStore";
import { loadProject } from "@/projectRecord/store";
import { projectInTeam, teamLinks } from "@/projectRecord/teamLinksStore";

// An agent asks its person to change a team (docs/product.md, 12/15): put
// some of the person's projects in it, or add a column. Each ask is a handoff
// the agent hands its person, waiting on their one approval on the
// handoff's page (`/h/:id`); nothing changes until the person says yes there,
// and then the change is the person's own act (`carryOutTeamAsk`). What the
// handoff will do is kept beside it, by its id, never inside it:
//
// teamAsks/{handoffId}   { teamId, projectId, change, holderId, askedAt }

const asks = (db: Firestore) => db.collection("teamAsks");

const storedAskSchema = z.object({
  teamId: z.string().min(1),
  projectId: z.string().min(1),
  change: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("put-in") }),
    z.object({ kind: z.literal("column"), column: z.json() }),
  ]),
  holderId: z.string().min(1),
  askedAt: z.string(),
});

export interface TeamAskResult {
  readonly projectId: string;
  /** asked: waiting on the person's yes at link. already: nothing to ask. */
  readonly status: "asked" | "already";
  readonly link: string | null;
  readonly handoffId: string | null;
  readonly note: string;
}

const short = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16);

function agentOf(grant: ActorGrant) {
  if (grant.actor.kind !== "agent") {
    throw new RecordRuleBroken(
      "invalid",
      "A signed-in person changes the team on its page; this is for an agent asking its person",
    );
  }
  return grant.actor;
}

/** An agent asks its person; returns one approval link per change. */
export async function askTeamChange(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  ask: TeamAsk,
  now: Date,
): Promise<{ asked: TeamAskResult[]; team: string }> {
  agentOf(grant);
  const [team, member] = await Promise.all([
    readTeam(teamId, db),
    membershipOf(db, teamId, grant.principalId),
  ]);
  authorizeTeam(grant, team ? member : null, "read");
  const name = team!.name;
  if (ask.kind === "column") {
    if (member!.role !== "owner") {
      throw new RecordRuleBroken(
        "forbidden",
        `Only an owner of ${name} adds a column; ask them`,
      );
    }
    // The approval sits on one of the team's projects, the first the key reaches.
    const links = await teamLinks(db, teamId);
    const projectId = links
      .map((link) => link.projectId)
      .find(
        (id) =>
          grant.scopes === "person" ||
          grant.projectIds === null ||
          grant.projectIds.includes(id),
      );
    if (!projectId) {
      throw new RecordRuleBroken(
        "invalid",
        `${name} has no project yet: ask to put one in first (kind "put-in")`,
      );
    }
    const asked = await askOne(db, grant, {
      teamId,
      projectId,
      change: { kind: "column", column: ask.column },
      ask: `Add the column "${ask.column.name}" to ${name}`,
      consent: `Add the column "${ask.column.name}" to ${name}'s table`,
      now,
    });
    return { asked: [asked], team: teamLink(teamId) };
  }
  const asked: TeamAskResult[] = [];
  for (const projectId of [...new Set(ask.projectIds)]) {
    const project = await loadProject(db, projectId).catch(() => null);
    if (!project || !project.members[grant.principalId]) {
      throw new RecordRuleBroken(
        "not-found",
        `Project ${projectId} is unavailable`,
      );
    }
    if (project.members[grant.principalId] !== "owner") {
      throw new RecordRuleBroken(
        "forbidden",
        `Only an owner of ${project.name} puts it in a team; ask them`,
      );
    }
    if (await projectInTeam(db, projectId, teamId)) {
      asked.push({
        projectId,
        status: "already",
        link: null,
        handoffId: null,
        note: `${project.name} is already in ${name}`,
      });
      continue;
    }
    asked.push(
      await askOne(db, grant, {
        teamId,
        projectId,
        change: { kind: "put-in" },
        ask: `Put ${project.name} in ${name}`,
        consent: `Put ${project.name} in ${name}: everyone on the team works on it, reading its record and sources, recording on it and taking handoffs`,
        now,
      }),
    );
  }
  return { asked, team: teamLink(teamId) };
}

async function askOne(
  db: Firestore,
  grant: ActorGrant,
  input: {
    teamId: string;
    projectId: string;
    change: { kind: "put-in" } | { kind: "column"; column: TeamColumnInput };
    ask: string;
    consent: string;
    now: Date;
  },
): Promise<TeamAskResult> {
  const { teamId, projectId, change, now } = input;
  const created = await createHandoff(
    db,
    grant,
    projectId,
    {
      clientId: `team-ask:${teamId}:${short(JSON.stringify(change))}`,
      ask: input.ask,
      to: { kind: "person", id: grant.principalId },
      needsPerson: true,
    },
    now,
  );
  const handoff =
    created.state === "submitted"
      ? await updateHandoff(
          db,
          grant,
          projectId,
          created.id,
          { state: "input-required", consent: { ask: input.consent } },
          now,
        )
      : created;
  await asks(db).doc(handoff.id).set({
    teamId,
    projectId,
    change,
    holderId: grant.principalId,
    askedAt: now.toISOString(),
  });
  return {
    projectId,
    status: "asked",
    link: handoff.link,
    handoffId: handoff.id,
    note: "Give your person the link: the change happens when they approve it there",
  };
}

/**
 * After a person answers an approval: if the handoff is a team ask, an
 * approved one is carried out as the person's own act, and the handoff is
 * finished (or failed, saying why). A declined one is let go.
 */
export async function carryOutTeamAsk(
  db: Firestore,
  grant: ActorGrant,
  handoff: HandoffRead,
  now: Date,
): Promise<HandoffRead> {
  const ref = asks(db).doc(handoff.id);
  const stored = storedAskSchema.safeParse((await ref.get()).data()).data;
  if (!stored || !handoff.consent || handoff.consent.status === "pending") {
    return handoff;
  }
  await ref.delete();
  if (handoff.consent.status === "declined") {
    return handoff;
  }
  let message: string;
  try {
    if (stored.change.kind === "put-in") {
      await moveProjectIn(db, grant, stored.teamId, stored.projectId, now);
      message = "Put in the team: everyone on it works on it now";
    } else {
      const column = await defineColumn(
        db,
        grant,
        stored.teamId,
        stored.change.column as TeamColumnInput,
      );
      message = `Added the column "${column.name}"`;
    }
  } catch (error) {
    if (!(error instanceof RecordRuleBroken)) {
      throw error;
    }
    return updateHandoff(
      db,
      grant,
      stored.projectId,
      handoff.id,
      { state: "failed", message: error.message.slice(0, 900) },
      now,
    );
  }
  return updateHandoff(
    db,
    grant,
    stored.projectId,
    handoff.id,
    {
      state: "completed",
      message,
      artifacts: [{ url: teamLink(stored.teamId), name: "The team" }],
    },
    now,
  );
}
