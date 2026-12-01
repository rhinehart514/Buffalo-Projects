// What one team can see, what the Team page says happened on it this week,
// and how it names a person's shared work in a row. Pure.

import type { PersonRef } from "./modelShared";
import { composeTable, type ProjectRow } from "./tableModel";

import { NO_PAPERS } from "@/papers/contracts";
import { sharingOf } from "@/projectImport/model";
import type { SharedWork } from "@/teams/client";
import { NO_WANTS } from "@/wants/contracts";

/**
 * The rows one team can see: the viewer's own projects (each row says how far
 * it is let out), and what each teammate on this team shares with it now. The
 * profile's own teammate rows are for its first team, so they are never used
 * here; another person's project shows only while they are on this team.
 */
export function teamRows(
  own: readonly ProjectRow[],
  team: { readonly id: string; readonly name: string },
  work: SharedWork,
  nowMs: number,
): ProjectRow[] {
  const mates = work.members
    .filter((part) => part.person.uid !== work.viewer)
    .map((part) => ({
      uid: part.person.uid,
      name: part.person.name,
      login: part.person.login,
      projects: part.projects,
      checks: part.checks,
      handoffs: part.handoffs,
      levels: new Map(
        Object.entries(part.choices).map(([repo, choice]) => [
          repo,
          sharingOf(choice),
        ]),
      ),
    }));
  const theirs = composeTable({
    name: "",
    state: null,
    checks: [],
    handoffs: [],
    exchanges: [],
    wants: NO_WANTS,
    papers: NO_PAPERS,
    team: { id: team.id, name: team.name, mates },
    nowMs,
  }).rows.filter((row) => row.owner);
  return [...own.filter((row) => !row.owner), ...theirs];
}

/** One day on one project the team can see: what happened, and with whom. */
export interface WeekEntry {
  readonly key: string;
  /** "Sun 15", or "Today". */
  readonly day: string;
  readonly today: boolean;
  /** What happened, as the record says it: "Sent", "Sent · opened". */
  readonly what: string;
  /** How long ago, on today's entry only: "20 min ago". */
  readonly when: string | null;
  readonly project: string;
  readonly projectId: string;
  readonly people: readonly PersonRef[];
}

/** The entries the week can hold before it says how many more. */
export const WEEK_SHOWN = 6;

/** A project the team can see: a teammate's, or yours let out past private. */
/** The part of a project row the team's week reads. */
export type WeekRow = Pick<
  ProjectRow,
  "id" | "projectId" | "name" | "owner" | "sharing" | "week"
>;

export function teamCanSee(row: WeekRow): boolean {
  return Boolean(
    row.owner ||
    (row.projectId &&
      row.sharing.level !== null &&
      row.sharing.level !== "private"),
  );
}

function capital(text: string): string {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

/**
 * Every day of the last seven on which something happened to a project the
 * team can see, newest first. Nothing is added: a day with no label is a day
 * nothing happened.
 */
export function teamWeek(rows: readonly WeekRow[]): WeekEntry[] {
  return rows
    .filter(teamCanSee)
    .flatMap((row) =>
      row.week.flatMap((day, index) => {
        if (!day.label) {
          return [];
        }
        const parts = day.label.split(" · ");
        // Today's label ends with how long ago its latest move was.
        const last = parts.at(-1) ?? "";
        const when = day.today && / ago$/.test(last) ? last : null;
        const verbs = when ? parts.slice(0, -1) : parts;
        return [
          {
            key: `${row.id}:${day.day}`,
            day: day.today ? "Today" : day.day,
            today: day.today,
            what: capital(verbs.join(" · ")),
            when,
            project: row.name,
            projectId: row.id,
            people: day.people,
            back: row.week.length - 1 - index,
          },
        ];
      }),
    )
    .sort((a, b) => a.back - b.back)
    .map(({ back: _back, ...entry }) => entry);
}

/**
 * A person's shared work in one row: the first two names, whole, and how many
 * more. Never cut mid-word.
 */
export function fewNames(names: readonly string[], shown = 2): string {
  if (names.length === 0) {
    return "Nothing shared with the team yet";
  }
  const first = names.slice(0, shown);
  const more = names.length - first.length;
  if (more === 0) {
    return first.length === 2
      ? `${first[0]} and ${first[1]}`
      : first.join(", ");
  }
  return `${first.join(", ")} and ${more} more`;
}
