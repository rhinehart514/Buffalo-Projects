import "server-only";

import { randomBytes } from "node:crypto";

import {
  TEAM_LIMITS,
  teamValueSchema,
  type TeamColumn,
  type TeamColumnInput,
  type TeamGrouping,
  type TeamGroupingInput,
  type TeamRole,
  type TeamValue,
  type TeamValueInput,
  type TeamWriter,
} from "@buffalo/schema";
import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  authorizeTeam,
  personOnly,
  teamsReached,
  type TeamAction,
} from "./access";
import {
  teamTableSchema,
  type Team,
  type TeamTableSettings,
} from "./contracts";
import { FormulaError, parseFormula } from "./formula";
import {
  deleteValues,
  membershipOf,
  readTeam,
  teamMembers,
  teamValues,
  teamsOf,
} from "./store";
import {
  applyGrouping,
  teamReadings,
  teamRows,
  type TeamReadings,
  type TeamRow,
} from "./table";

import { getSiteUrl } from "@/lib/siteOrigin";
import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import { readPeople } from "@/projectRecord/people";
import {
  linkProjectToTeam,
  projectInTeam,
  readTeamProjectIds,
  readTeamProjects,
  syncTeamAccess,
  unlinkProjectFromTeam,
} from "@/projectRecord/teamLinksStore";

// A team's table (docs/product.md): its Projects with their readings,
// the columns the team defines and the views it saves. Every function checks
// the caller with authorizeTeam first.

const teams = (db: Firestore) => db.collection("teams");
const valueId = (teamId: string, columnId: string, projectId: string) =>
  `${teamId}_${columnId}_${projectId}`;
const newId = () => randomBytes(8).toString("hex");

async function allowed(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  action: TeamAction,
): Promise<{ team: Team; role: TeamRole }> {
  const [member, team, [reached]] = await Promise.all([
    membershipOf(db, teamId, grant.principalId),
    readTeam(teamId, db),
    teamsReached(db, grant, [teamId]),
  ]);
  authorizeTeam(grant, team && reached ? member : null, action);
  return { team: team!, role: member!.role };
}

async function settingsOf(
  db: Firestore,
  teamId: string,
): Promise<TeamTableSettings> {
  return teamTableSchema.parse(
    (await teams(db).doc(teamId).get()).data() ?? {},
  );
}

/** The teams a person, or their agent with the team scope, can read. */
export async function listTeams(
  db: Firestore,
  grant: ActorGrant,
): Promise<(Team & { role: TeamRole })[]> {
  const all = await teamsOf(grant.principalId, db);
  const reached = await teamsReached(
    db,
    grant,
    all.map((member) => member.teamId),
  );
  const memberships = all.filter((member) => reached.includes(member.teamId));
  const found = await Promise.all(
    memberships.map(async (member) => {
      try {
        authorizeTeam(grant, member, "read");
      } catch {
        return null;
      }
      const team = await readTeam(member.teamId, db);
      return team ? { ...team, role: member.role } : null;
    }),
  );
  return found.filter((team) => team !== null);
}

export interface TeamTable {
  readonly team: Team & { readonly role: TeamRole };
  /** The page a person opens to see the team. */
  readonly link: string;
  /** For a key limited to some projects: the rows it reads; null otherwise. */
  readonly limitedTo: readonly string[] | null;
  /** Who is on the team. Teammates see each other; nobody else does. */
  readonly people: readonly {
    readonly uid: string;
    readonly name: string;
    readonly role: TeamRole;
  }[];
  readonly columns: readonly TeamColumn[];
  readonly groupings: readonly TeamGrouping[];
  readonly rows: readonly TeamRow[];
  readonly readings: TeamReadings;
  /** The saved view asked for: its groups, each a list of project ids in order. */
  readonly view: {
    readonly groupingId: string;
    readonly groups: readonly {
      readonly group: string | null;
      readonly projectIds: readonly string[];
    }[];
  } | null;
}

export async function readTeamTable(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  now: Date,
  options: { groupingId?: string | undefined } = {},
): Promise<TeamTable> {
  const { team, role } = await allowed(db, grant, teamId, "read");
  const [people, settings, valueSnap] = await Promise.all([
    teamMembers(teamId, db),
    settingsOf(db, teamId),
    teamValues(db).where("teamId", "==", teamId).get(),
  ]);
  const grouping = options.groupingId
    ? settings.groupings.find((g) => g.id === options.groupingId)
    : undefined;
  if (options.groupingId && !grouping) {
    throw new RecordRuleBroken("not-found", "That saved view is gone");
  }
  const { rows: all } = await readTeamProjects(
    db,
    teamId,
    new Set(people.map((person) => person.uid)),
    now,
  );
  // A key limited to some projects reads only their rows.
  const reach = grant.scopes === "person" ? null : grant.projectIds;
  const projects = reach
    ? all.filter((row) => reach.includes(row.project.id))
    : all;
  const inTeam = new Set(all.map((row) => row.project.id));
  const readable = new Set(projects.map((row) => row.project.id));
  const columnIds = new Set(settings.columns.map((column) => column.id));
  const values: TeamValue[] = [];
  const stale: DocumentReference[] = [];
  for (const doc of valueSnap.docs) {
    const value = teamValueSchema.safeParse(doc.data()).data;
    // A project that left the team, or a column since removed: drop what was written.
    // One this key doesn't reach is still the team's, so it is only left out.
    if (!value) {
      continue;
    }
    if (!inTeam.has(value.projectId) || !columnIds.has(value.columnId)) {
      stale.push(doc.ref);
    } else if (readable.has(value.projectId)) {
      values.push(value);
    }
  }
  await Promise.all(stale.map((ref) => ref.delete().catch(() => undefined)));
  const names = await readPeople([
    ...people.map((person) => person.uid),
    ...values.map((value) => value.by.uid),
  ]);
  const rows = teamRows(
    projects,
    settings.columns,
    values,
    Object.fromEntries(
      Object.entries(names).map(([uid, person]) => [uid, person.name]),
    ),
  );
  return {
    team: { ...team, role },
    link: teamLink(teamId),
    limitedTo: reach ? projects.map((row) => row.project.id) : null,
    people: people
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
      .map((person) => ({
        uid: person.uid,
        name: names[person.uid]?.name ?? "Someone",
        role: person.role,
      })),
    columns: settings.columns,
    groupings: settings.groupings,
    rows,
    readings: teamReadings(projects),
    view: grouping
      ? {
          groupingId: grouping.id,
          groups: applyGrouping(rows, grouping).map((group) => ({
            group: group.group,
            projectIds: group.rows.map((row) => row.project.id),
          })),
        }
      : null,
  };
}

/** The part of the table the Projects board filters by: who, and which projects. */
export interface TeamNames {
  readonly people: readonly Pick<TeamTable["people"][number], "uid" | "name">[];
  readonly rows: readonly { readonly project: { readonly id: string } }[];
}

/**
 * readTeamTable's people and projects alone, under the same rule, without
 * reading what any project recorded. A project whose owners all left the team
 * goes back to them here too.
 */
export async function readTeamNames(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  now: Date,
): Promise<TeamNames> {
  await allowed(db, grant, teamId, "read");
  const people = await teamMembers(teamId, db);
  const uids = people.map((person) => person.uid);
  const [names, projectIds] = await Promise.all([
    readPeople(uids),
    readTeamProjectIds(db, teamId, new Set(uids), now),
  ]);
  const reach = grant.scopes === "person" ? null : grant.projectIds;
  return {
    people: people
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
      .map(({ uid }) => ({ uid, name: names[uid]?.name ?? "Someone" })),
    rows: projectIds
      .filter((id) => !reach || reach.includes(id))
      .map((id) => ({ project: { id } })),
  };
}

/* Columns and saved views live on the team document, changed in a transaction. */

async function changeSettings(
  db: Firestore,
  teamId: string,
  change: (settings: TeamTableSettings) => TeamTableSettings,
): Promise<TeamTableSettings> {
  const ref = teams(db).doc(teamId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new RecordRuleBroken("not-found", "Team is unavailable");
    }
    const next = teamTableSchema.parse(
      change(teamTableSchema.parse(snap.data())),
    );
    tx.update(ref, { columns: next.columns, groupings: next.groupings });
    return next;
  });
}

function checkFormula(source: string, field: string): void {
  try {
    parseFormula(source);
  } catch (error) {
    if (error instanceof FormulaError) {
      throw new RecordRuleBroken("invalid", `${field}: ${error.message}`);
    }
    throw error;
  }
}

/** An owner adds a column: a value column people and agents write, or a formula. */
export async function defineColumn(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  input: TeamColumnInput,
): Promise<TeamColumn> {
  personOnly(grant);
  await allowed(db, grant, teamId, "define");
  if (input.kind === "formula") {
    checkFormula(input.formula, "formula");
  }
  const column = { ...input, id: newId() } as TeamColumn;
  await changeSettings(db, teamId, (settings) => {
    if (settings.columns.length >= TEAM_LIMITS.columns) {
      throw new RecordRuleBroken(
        "invalid",
        `A team has up to ${TEAM_LIMITS.columns} columns`,
      );
    }
    return { ...settings, columns: [...settings.columns, column] };
  });
  return column;
}

/** An owner removes a column, and what was written in it. Saved views that sorted or grouped by it drop that part. */
export async function removeColumn(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  columnId: string,
): Promise<void> {
  personOnly(grant);
  await allowed(db, grant, teamId, "define");
  const key = `column:${columnId}`;
  await changeSettings(db, teamId, (settings) => ({
    columns: settings.columns.filter((column) => column.id !== columnId),
    groupings: settings.groupings.map((grouping) => ({
      ...grouping,
      sort: grouping.sort.filter((sort) => sort.key !== key),
      groupBy: grouping.groupBy === key ? null : grouping.groupBy,
    })),
  }));
  await deleteValues(db, teamId, (doc) => doc.get("columnId") === columnId);
}

/** A member saves a named view of the table. */
export async function saveGrouping(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  input: TeamGroupingInput,
): Promise<TeamGrouping> {
  personOnly(grant);
  await allowed(db, grant, teamId, "group");
  if (input.filter) {
    checkFormula(input.filter, "filter");
  }
  const grouping: TeamGrouping = { ...input, id: newId() };
  await changeSettings(db, teamId, (settings) => {
    const ids = new Set(
      settings.columns.map((column) => `column:${column.id}`),
    );
    for (const key of [
      ...grouping.sort.map((sort) => sort.key),
      grouping.groupBy,
    ]) {
      if (key?.startsWith("column:") && !ids.has(key)) {
        throw new RecordRuleBroken("invalid", `No column ${key.slice(7)}`);
      }
    }
    if (settings.groupings.length >= TEAM_LIMITS.groupings) {
      throw new RecordRuleBroken(
        "invalid",
        `A team saves up to ${TEAM_LIMITS.groupings} views`,
      );
    }
    return { ...settings, groupings: [...settings.groupings, grouping] };
  });
  return grouping;
}

export async function removeGrouping(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  groupingId: string,
): Promise<void> {
  personOnly(grant);
  await allowed(db, grant, teamId, "group");
  await changeSettings(db, teamId, (settings) => ({
    ...settings,
    groupings: settings.groupings.filter((g) => g.id !== groupingId),
  }));
}

function writerOf(grant: ActorGrant): TeamWriter {
  if (grant.actor.kind === "agent") {
    return {
      kind: "agent",
      uid: grant.principalId,
      keyId: grant.actor.keyId,
      label: grant.actor.label,
    };
  }
  return { kind: "person", uid: grant.principalId };
}

const VALUE_TYPES = {
  number: z.number(),
  text: z.string(),
  "yes-no": z.boolean(),
} as const;

/**
 * A member, or their agent with the team scope, writes one value in a value
 * column for a project in the team; null clears it. The value is theirs:
 * shown with their name, never charted and never read by a formula.
 */
export async function writeValue(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  input: TeamValueInput,
  now: Date,
): Promise<TeamValue | null> {
  await allowed(db, grant, teamId, "write");
  const [settings, inTeam] = await Promise.all([
    settingsOf(db, teamId),
    projectInTeam(db, input.projectId, teamId),
  ]);
  const column = settings.columns.find((c) => c.id === input.columnId);
  if (!column) {
    throw new RecordRuleBroken("not-found", "That column is gone");
  }
  if (column.kind !== "value") {
    throw new RecordRuleBroken(
      "invalid",
      "A formula column computes itself; write in a value column",
    );
  }
  if (
    !inTeam ||
    (grant.scopes !== "person" &&
      grant.projectIds !== null &&
      !grant.projectIds.includes(input.projectId))
  ) {
    throw new RecordRuleBroken("not-found", "That project isn't in this team");
  }
  const ref = teamValues(db).doc(
    valueId(teamId, input.columnId, input.projectId),
  );
  if (input.value === null) {
    await ref.delete();
    return null;
  }
  if (!VALUE_TYPES[column.valueType].safeParse(input.value).success) {
    throw new RecordRuleBroken(
      "invalid",
      `${column.name} takes ${column.valueType === "yes-no" ? "true or false" : `a ${column.valueType}`}`,
    );
  }
  const value = teamValueSchema.parse({
    teamId,
    columnId: input.columnId,
    projectId: input.projectId,
    value: input.value,
    by: writerOf(grant),
    byUid: grant.principalId,
    at: now.toISOString(),
  });
  await ref.set(value);
  return value;
}

/** The page a person opens to see a team: its section on Projects. */
export function teamLink(teamId: string): string {
  return `${getSiteUrl().replace(/\/+$/u, "")}/projects?team=${encodeURIComponent(teamId)}`;
}

/** A project's owner, on the team, puts it in. */
export async function moveProjectIn(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  projectId: string,
  now: Date,
): Promise<void> {
  personOnly(grant);
  await allowed(db, grant, teamId, "read");
  await linkProjectToTeam(db, grant, projectId, teamId, now);
  // In the team is shared with the team: everyone on it works on it.
  const people = new Set((await teamMembers(teamId, db)).map((m) => m.uid));
  await syncTeamAccess(db, projectId, people, now);
}

/**
 * A project's owner takes it out, or a team owner hands it back. What the
 * team wrote about it goes; nothing of the project's own changes.
 */
export async function takeProjectOut(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  projectId: string,
): Promise<void> {
  personOnly(grant);
  const member = await membershipOf(db, teamId, grant.principalId);
  const removed = await unlinkProjectFromTeam(db, grant, projectId, teamId, {
    teamOwner: member?.role === "owner",
  });
  if (removed) {
    await deleteValues(db, teamId, (doc) => doc.get("projectId") === projectId);
  }
}
