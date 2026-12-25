import "server-only";

import { createHash } from "node:crypto";

import {
  HANDOFF_LIMITS,
  type Answer,
  type RecordProject,
  type TeamAsk,
  type TeamColumnInput,
  type teamJoinAnswerSchema,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { authorizeTeam } from "./access";
import { joinTokenIn } from "./contracts";
import {
  createTeam,
  joinPreview,
  makeInvite,
  membershipOf,
  pendingInvites,
  readTeam,
} from "./store";
import { defineColumn, moveProjectIn, teamLink } from "./tableStore";

import { PROJECTS_PATH } from "@/lib/pagePaths";
import { getSiteUrl } from "@/lib/siteOrigin";
import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import {
  createHandoff,
  updateHandoff,
  type HandoffRead,
} from "@/projectRecord/handoffStore";
import { loadProject } from "@/projectRecord/store";
import {
  projectInTeam,
  teamLinks,
  teamOfProjects,
} from "@/projectRecord/teamLinksStore";

// An agent asks its person to change a team (docs/product.md): put
// some of the person's projects in it, add a column, or start a team with
// projects they own. Each ask is a handoff the agent hands its person,
// waiting on their one approval on the handoff's page (`/h/:id`); nothing
// changes until the person says yes there, and then the change is the
// person's own act (`carryOutTeamAsk`). What the handoff will do is kept
// beside it, by its id, never inside it:
//
// teamAsks/{handoffId}   { teamId (null to start one), projectId, change, holderId, askedAt }
//
// A join link the person gave their agent is only read (`joinPreview`): the
// agent gets the team's name and the page where the person says yes, and
// never redeems the token.
//
// A team owner's agent may make a one-use invite at once (12/18, Jacob
// picked "agent makes it"): it opens a way in, never a place on the team,
// since the invitee joins only by their own yes. It shows under the team's
// pending invites, where the owner takes it back.

const asks = (db: Firestore) => db.collection("teamAsks");

const storedAskSchema = z.object({
  teamId: z.string().min(1).nullable(),
  projectId: z.string().min(1),
  change: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("put-in") }),
    z.object({ kind: z.literal("column"), column: z.json() }),
    z.object({
      kind: z.literal("start"),
      name: z.string().min(1),
      projectIds: z.array(z.string().min(1)).min(1),
    }),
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

type StoredChange =
  | { kind: "put-in" }
  | { kind: "column"; column: TeamColumnInput }
  | { kind: "start"; name: string; projectIds: string[] };

/** What a join link is for: the team's name and the page where the person says yes. */
type TeamJoinAnswer = Answer<typeof teamJoinAnswerSchema>["join"];

export interface TeamJoinRead extends TeamJoinAnswer {
  readonly name: string;
  readonly on: boolean;
  /** Only when the person is already on it. */
  readonly teamId?: string;
  readonly link: string;
  readonly note: string;
}

/** An invite an owner's agent made: the address to send, good once until expiresAt. */
export interface TeamInviteMade {
  readonly team: string;
  readonly label: string;
  /** Shown this once; only its hash is kept. */
  readonly link: string;
  readonly expiresAt: string;
  readonly note: string;
}

export type TeamAskReply =
  | { asked: TeamAskResult[]; team: string | null }
  | { join: TeamJoinRead }
  | { invite: TeamInviteMade };

/** Invites one team may have waiting at once, so a key can't mint ways in without end. */
export const PENDING_INVITES_MAX = 20;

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

function teamScoped(grant: ActorGrant) {
  if (grant.scopes !== "person" && !grant.scopes.includes("team")) {
    throw new RecordRuleBroken(
      "forbidden",
      "This key has no team scope; its person can add one",
    );
  }
}

/** A project the person owns and this key reaches, or the rule it breaks. */
async function ownedProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  what: string,
): Promise<RecordProject> {
  const project = await loadProject(db, projectId).catch(() => null);
  if (
    !project ||
    !project.members[grant.principalId] ||
    (grant.projectIds !== null && !grant.projectIds.includes(projectId))
  ) {
    throw new RecordRuleBroken(
      "not-found",
      `Project ${projectId} is unavailable`,
    );
  }
  if (project.members[grant.principalId] !== "owner") {
    throw new RecordRuleBroken(
      "forbidden",
      `Only an owner of ${project.name} ${what}; ask them`,
    );
  }
  return project;
}

/** Projects already in a team can't start another (a project is in one team). */
async function refuseTeamed(
  db: Firestore,
  projects: readonly Pick<RecordProject, "id" | "name">[],
) {
  const teamed = await teamOfProjects(
    db,
    projects.map((project) => project.id),
  );
  const taken = projects.find((project) => teamed.has(project.id));
  if (taken) {
    throw new RecordRuleBroken(
      "conflict",
      `${taken.name} is in another team; take it out of that one first`,
    );
  }
}

/** Names that fit in room characters: "A, B" or "A, B and 3 more". */
function listed(names: readonly string[], room: number): string {
  for (let shown = names.length; shown > 0; shown -= 1) {
    const head = names.slice(0, shown).join(", ");
    const text =
      shown === names.length
        ? head
        : `${head} and ${names.length - shown} more`;
    if (text.length <= room) {
      return text;
    }
  }
  return `${names.length} projects`;
}

/** Fills {list} in template with as many names as fit in max characters. */
function fitted(template: string, names: readonly string[], max: number) {
  const room = max - template.replace("{list}", "").length;
  return template.replace("{list}", listed(names, room));
}

/** The token in a join or invite address, or the bare token. */
function joinTokenOf(link: string): string | null {
  return joinTokenIn(link, getSiteUrl());
}

/**
 * An agent asks its person; returns one approval link per change. put-in and
 * column name a team (teamId); start and join don't (teamId null).
 */
export async function askTeamChange(
  db: Firestore,
  grant: ActorGrant,
  teamId: string | null,
  ask: TeamAsk,
  now: Date,
): Promise<TeamAskReply> {
  agentOf(grant);
  if (ask.kind === "start" || ask.kind === "join") {
    if (teamId !== null) {
      throw new RecordRuleBroken(
        "invalid",
        `kind ${ask.kind} doesn't name a team: call buffalo.team_ask without teamId (POST /api/teams/asks)`,
      );
    }
    teamScoped(grant);
    return ask.kind === "start"
      ? askToStart(db, grant, ask, now)
      : readJoinLink(db, grant, ask.link, now);
  }
  if (teamId === null) {
    throw new RecordRuleBroken(
      "invalid",
      `kind ${ask.kind} names a team: pass teamId, teams[].id from buffalo.team (POST /api/teams/:teamId/asks)`,
    );
  }
  const [team, member] = await Promise.all([
    readTeam(teamId, db),
    membershipOf(db, teamId, grant.principalId),
  ]);
  authorizeTeam(grant, team ? member : null, "read");
  const name = team!.name;
  if (ask.kind === "invite") {
    return inviteToTeam(db, grant, teamId, name, member!.role, ask.label, now);
  }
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
    const project = await ownedProject(
      db,
      grant,
      projectId,
      "puts it in a team",
    );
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

/** A team owner's agent makes a one-use invite for its person to send. */
async function inviteToTeam(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  name: string,
  role: string,
  label: string,
  now: Date,
): Promise<TeamAskReply> {
  if (role !== "owner") {
    throw new RecordRuleBroken(
      "forbidden",
      `Only an owner of ${name} invites people; ask them`,
    );
  }
  // An invitee works on every project in the team, so a key limited to some
  // projects can't open the rest to someone new.
  if (grant.projectIds !== null) {
    throw new RecordRuleBroken(
      "forbidden",
      "This key is limited to some projects, and an invite opens every project in the team; your person invites from the team page",
    );
  }
  const waiting = await pendingInvites(db, grant.principalId, teamId, now);
  if (waiting.length >= PENDING_INVITES_MAX) {
    throw new RecordRuleBroken(
      "invalid",
      `${name} has ${waiting.length} invites waiting; your person takes some back on the team page first`,
    );
  }
  const { token, invite } = await makeInvite(
    db,
    grant.principalId,
    teamId,
    label,
    now,
  );
  const back = `${PROJECTS_PATH}?join=${token}`;
  return {
    invite: {
      team: name,
      label: invite.label,
      link: `${getSiteUrl()}/signin?redirect=${encodeURIComponent(back)}`,
      expiresAt: invite.expiresAt!,
      note: `Give your person this link to send to ${invite.label} themselves. It works once, for two weeks; ${invite.label} is on ${name} only after saying yes there. Your person takes it back under pending invites on the team page`,
    },
  };
}

/** One approval to start a team with projects the person owns. */
async function askToStart(
  db: Firestore,
  grant: ActorGrant,
  ask: Extract<TeamAsk, { kind: "start" }>,
  now: Date,
): Promise<TeamAskReply> {
  const projectIds = [...new Set(ask.projectIds)];
  const projects: RecordProject[] = [];
  for (const projectId of projectIds) {
    projects.push(
      await ownedProject(db, grant, projectId, "puts it in a team"),
    );
  }
  await refuseTeamed(db, projects);
  const names = projects.map((project) => project.name);
  const asked = await askOne(db, grant, {
    teamId: null,
    projectId: projectIds[0]!,
    change: { kind: "start", name: ask.name, projectIds },
    ask: fitted(
      `Start the team ${ask.name} with {list}`,
      names,
      HANDOFF_LIMITS.ask,
    ),
    consent: fitted(
      `Start the team ${ask.name} and put {list} in it: everyone you add to the team works on them, reading their record and sources, recording on them and taking handoffs`,
      names,
      HANDOFF_LIMITS.consent,
    ),
    now,
  });
  return {
    asked: [
      {
        ...asked,
        note: "Give your person the link: the team starts when they approve it there; then read buffalo.team",
      },
    ],
    team: null,
  };
}

/** What a join link the person gave is for. Never redeems it: they say yes on its page. */
async function readJoinLink(
  db: Firestore,
  grant: ActorGrant,
  link: string,
  now: Date,
): Promise<TeamAskReply> {
  const token = joinTokenOf(link);
  if (!token) {
    throw new RecordRuleBroken(
      "not-found",
      "That link was turned off or ran out",
    );
  }
  const preview = await joinPreview(db, grant.principalId, token, now);
  const page = `${getSiteUrl()}${PROJECTS_PATH}?join=${token}`;
  return {
    join: preview.on
      ? {
          name: preview.name,
          on: true,
          teamId: preview.teamId,
          link: page,
          note: `Your person is already on ${preview.name}: read it with buffalo.team and this teamId`,
        }
      : {
          name: preview.name,
          on: false,
          link: page,
          note: `Give your person this link: they join ${preview.name} when they say yes there. You never join for them`,
        },
  };
}

async function askOne(
  db: Firestore,
  grant: ActorGrant,
  input: {
    teamId: string | null;
    projectId: string;
    change: StoredChange;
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
      clientId: `team-ask:${teamId ?? "start"}:${short(JSON.stringify(change))}`,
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
  let teamId = stored.teamId;
  /** A team this yes started, kept when a later step fails. */
  let started: string | null = null;
  try {
    const change = stored.change;
    if (change.kind === "start") {
      // Checked again at the yes, so a refusal starts no empty team.
      const projects: RecordProject[] = [];
      for (const projectId of change.projectIds) {
        projects.push(
          await ownedProject(db, grant, projectId, "puts it in a team"),
        );
      }
      await refuseTeamed(db, projects);
      const team = await createTeam(db, grant.principalId, change.name, now);
      teamId = started = team.id;
      for (const projectId of change.projectIds) {
        await moveProjectIn(db, grant, team.id, projectId, now);
      }
      message = `Started ${team.name} with ${listed(
        projects.map((project) => project.name),
        800,
      )}. To bring people in, make a join link on the team page.`;
    } else if (teamId === null) {
      return handoff;
    } else if (change.kind === "put-in") {
      await moveProjectIn(db, grant, teamId, stored.projectId, now);
      message = "Put in the team: everyone on it works on it now";
    } else {
      const column = await defineColumn(
        db,
        grant,
        teamId,
        change.column as TeamColumnInput,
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
      {
        state: "failed",
        message: (started
          ? `${error.message}. The team was started without every project: put the rest in from its page`
          : error.message
        ).slice(0, 900),
        artifacts: started
          ? [{ url: teamLink(started), name: "The team" }]
          : [],
      },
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
      artifacts: [{ url: teamLink(teamId), name: "The team" }],
    },
    now,
  );
}
