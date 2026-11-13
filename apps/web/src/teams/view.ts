import "server-only";

import type { Handoff, StoredCheck } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import {
  ownerOf,
  sharedWithTeam,
  type TeamPerson,
  type TeamView,
} from "./contracts";
import { readInvite, readTeam, requireMember } from "./store";

import { listHandoffs } from "@/agentDelegation/repositoryTasks";
import { getBuilder } from "@/builders/service";
import type { ImportedProject } from "@/projectImport/github";
import {
  choiceFor,
  sharingOf,
  type ProjectChoice,
} from "@/projectImport/model";
import { listChecks, readImportState } from "@/projectImport/store";
import { adminDb } from "@/services/firebaseAdmin";

/** One member's part of the team's view: what they've let the team see. */
export interface MemberProjects {
  person: TeamPerson;
  projects: ImportedProject[];
  choices: Record<string, ProjectChoice>;
  checks: StoredCheck[];
  handoffs: Handoff[];
}

/** What the view reads, so it can be tested without the whole account store. */
export interface TeamReaders {
  name: (uid: string) => Promise<string>;
  state: typeof readImportState;
  checks: typeof listChecks;
  handoffs: (uid: string) => Promise<Handoff[]>;
}

const defaultReaders: TeamReaders = {
  name: async (uid) => (await getBuilder(uid))?.name?.trim() || "A teammate",
  state: readImportState,
  checks: listChecks,
  handoffs: (uid) => listHandoffs(uid),
};

/** What a link someone sent says before it is spent: whose team, and who asked. */
export interface InviteFrom {
  readonly team: string;
  readonly invitedBy: string;
}

/**
 * The team and the person behind an invite link, for the page that opens it.
 * Null when the link has been spent or has run out. Holding the link is the
 * only authority needed: it says no more than the invite already says.
 */
export async function describeInvite(
  token: string,
  {
    db = adminDb,
    now = new Date(),
    name = defaultReaders.name,
  }: {
    db?: Firestore;
    now?: Date;
    name?: TeamReaders["name"];
  } = {},
): Promise<InviteFrom | null> {
  const invite = await readInvite(token, db);
  if (!invite || invite.expiresAt < now.toISOString()) {
    return null;
  }
  const team = await readTeam(invite.teamId, db);
  return team
    ? { team: team.name, invitedBy: await name(invite.invitedBy) }
    : null;
}

export async function teamView(
  teamId: string,
  viewer: string,
  readers: TeamReaders = defaultReaders,
  db: Firestore = adminDb,
): Promise<TeamView> {
  const { team, members, you } = await requireMember(teamId, viewer, db);
  const people = await Promise.all(
    members.map(async (member): Promise<TeamPerson> => {
      const [name, state] = await Promise.all([
        readers.name(member.uid),
        readers.state(member.uid, db),
      ]);
      return {
        uid: member.uid,
        role: ownerOf(members) === member.uid ? "owner" : "member",
        joinedAt: member.joinedAt,
        name,
        login: state?.login ?? null,
      };
    }),
  );
  return { team, members: people, you: you.role };
}

/**
 * The team's projects: the viewer's own shown projects, and every teammate's
 * shown projects that aren't private, each with its results and hand-offs.
 */
export async function teamProjects(
  teamId: string,
  viewer: string,
  readers: TeamReaders = defaultReaders,
  db: Firestore = adminDb,
): Promise<{ view: TeamView; members: MemberProjects[] }> {
  const view = await teamView(teamId, viewer, readers, db);
  const parts = await Promise.all(
    view.members.map(async (person): Promise<MemberProjects> => {
      const [state, checks, handoffs] = await Promise.all([
        readers.state(person.uid, db),
        readers.checks(person.uid, db),
        readers.handoffs(person.uid),
      ]);
      if (!state) {
        return { person, projects: [], choices: {}, checks: [], handoffs: [] };
      }
      const checked = new Set(checks.map((check) => check.repo));
      const projects = [...state.projects, ...(state.linked ?? [])].filter(
        (project) => {
          const choice = choiceFor(state, project, checked);
          return (
            choice.show &&
            (person.uid === viewer || sharedWithTeam(sharingOf(choice)))
          );
        },
      );
      const repos = new Set(projects.map((project) => project.fullName));
      return {
        person,
        projects,
        choices: Object.fromEntries(
          projects.map((project) => [
            project.fullName,
            choiceFor(state, project, checked),
          ]),
        ),
        checks: checks.filter((check) => repos.has(check.repo)),
        handoffs: handoffs.filter((handoff) => repos.has(handoff.repo)),
      };
    }),
  );
  return { view, members: parts };
}
