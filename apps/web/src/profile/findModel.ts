// What ⌘K finds: projects, people, calls, and a few actions, matched on plain
// words. Pure: everything comes from the TableModel.

import { callHref, projectPath } from "./paths";
import type { TableModel } from "./tableModel";

export type FindKind =
  | "project"
  | "person"
  | "call"
  | "role"
  | "elsewhere"
  | "action";

/** The actions the screen carries out itself; the rest are addresses. */
export type FindAction =
  | "new-project"
  | "copy-links"
  | "view-week"
  | "view-projects"
  | "view-people"
  | "view-jobs";

export interface FindItem {
  readonly id: string;
  readonly kind: FindKind;
  readonly label: string;
  /** A quiet second word: where it is, who it is with. */
  readonly hint?: string | undefined;
  /** A key that does the same thing from anywhere. */
  readonly key?: string | undefined;
  /** Where it opens, when it is a place. */
  readonly href?: string | undefined;
  /** The place is another site: it opens beside this one. */
  readonly external?: boolean | undefined;
  readonly action?: FindAction | undefined;
}

export interface FindGroup {
  readonly kind: FindKind;
  readonly label: string;
  readonly items: readonly FindItem[];
}

const GROUP_LABELS: Record<FindKind, string> = {
  project: "Projects",
  person: "People",
  call: "Events, jobs and public buyers",
  role: "Open roles in Buffalo",
  elsewhere: "Nothing of yours matches. Look in Buffalo",
  action: "Actions",
};

/** Most of one kind shown at once: the list stays a glance, not a table. */
export const PER_GROUP = 5;

export const personHref = (id: string): string =>
  `/app?view=people&person=${encodeURIComponent(id)}`;

function actions(selection: boolean): FindItem[] {
  return [
    {
      id: "new",
      kind: "action",
      label: "New project",
      key: "n",
      action: "new-project",
    },
    ...(selection
      ? [
          {
            id: "copy",
            kind: "action",
            label: "Copy link for selection",
            key: "c",
            action: "copy-links",
          } satisfies FindItem,
        ]
      : []),
    {
      id: "v0",
      kind: "action",
      label: "Show this week",
      key: "1",
      action: "view-week",
    },
    {
      id: "v1",
      kind: "action",
      label: "Show projects",
      key: "2",
      action: "view-projects",
    },
    {
      id: "v2",
      kind: "action",
      label: "Show people",
      key: "3",
      action: "view-people",
    },
    {
      id: "v3",
      kind: "action",
      label: "Show jobs",
      key: "4",
      action: "view-jobs",
    },
    { id: "team", kind: "action", label: "Team", key: "5", href: "/app/team" },
    {
      id: "settings",
      kind: "action",
      label: "Settings",
      href: "/app/settings",
    },
  ];
}

const matches = (needle: string, ...texts: (string | undefined)[]): boolean =>
  texts.some((text) => text?.toLowerCase().includes(needle));

/**
 * The groups for what was typed. With nothing typed, only the actions: the
 * list is a way to do things before it is a way to look. Each word typed must
 * match, so "open coffee" finds "Buffalo Open Coffee Club".
 */
export function findGroups(
  model: TableModel,
  query: string,
  selection: boolean,
): FindGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const all = (...texts: (string | undefined)[]) =>
    words.every((word) => matches(word, ...texts));
  if (words.length === 0) {
    return [
      { kind: "action", label: GROUP_LABELS.action, items: actions(selection) },
    ];
  }
  const found: FindGroup[] = [
    {
      kind: "project",
      label: GROUP_LABELS.project,
      items: model.rows
        .filter(
          (row) => row.projectId && all(row.name, row.domain ?? undefined),
        )
        .map(
          (row): FindItem => ({
            id: `project:${row.id}`,
            kind: "project",
            label: row.name,
            hint: row.domain ?? undefined,
            href: projectPath(row),
          }),
        ),
    },
    {
      kind: "person",
      label: GROUP_LABELS.person,
      items: model.people
        .filter((person) => all(person.name, person.sub))
        .map(
          (person): FindItem => ({
            id: `person:${person.id}`,
            kind: "person",
            label: person.name,
            hint: person.sub,
            href: personHref(person.id),
          }),
        ),
    },
    {
      kind: "call",
      label: GROUP_LABELS.call,
      items: model.calls
        .filter((call) => all(call.name, call.from))
        .map(
          (call): FindItem => ({
            id: `call:${call.id}`,
            kind: "call",
            label: call.name,
            hint: call.from,
            href: callHref(
              call,
              model.rows.find((row) => row.projectId && !row.owner),
            ),
          }),
        ),
    },
    {
      kind: "action",
      label: GROUP_LABELS.action,
      items: actions(selection).filter((item) => all(item.label)),
    },
  ];
  return found
    .map((group) => ({ ...group, items: group.items.slice(0, PER_GROUP) }))
    .filter((group) => group.items.length > 0);
}

/**
 * Buffalo's open roles for what was typed, as a group that sits above the
 * actions: each opens the employer's own posting, and the last line carries
 * the whole search to the jobs board when there are more than shown.
 */
export function withRoles(
  groups: readonly FindGroup[],
  found: {
    readonly roles: readonly {
      readonly id: string;
      readonly title: string;
      readonly employer: string;
      readonly pay: string | null;
      readonly url: string;
    }[];
    readonly total: number;
    readonly query: string;
  },
): FindGroup[] {
  if (found.roles.length === 0) {
    return [...groups];
  }
  const shown = found.roles.slice(0, PER_GROUP - 1);
  const items: FindItem[] = shown.map((role) => ({
    id: `role:${role.id}`,
    kind: "role",
    label: role.title,
    // Pay leads: it is the first thing cut when the line runs out of room.
    hint: [role.pay, role.employer].filter(Boolean).join(" · ") || undefined,
    href: role.url,
    external: /^https?:/.test(role.url),
  }));
  if (found.total > shown.length) {
    items.push({
      id: "role:all",
      kind: "role",
      label: `All ${found.total.toLocaleString("en-US")} roles for “${found.query}”`,
      href: `/jobs?q=${encodeURIComponent(found.query)}`,
    });
  }
  const group: FindGroup = { kind: "role", label: GROUP_LABELS.role, items };
  const actionsAt = groups.findIndex((each) => each.kind === "action");
  return actionsAt === -1
    ? [...groups, group]
    : [...groups.slice(0, actionsAt), group, ...groups.slice(actionsAt)];
}

/**
 * Find never dead-ends: when nothing of the person's and no open role matches
 * what was typed, it offers Buffalo's jobs and events searched for the same
 * words, as the last group.
 */
export function withElsewhere(
  groups: readonly FindGroup[],
  query: string,
): FindGroup[] {
  const words = query.trim();
  const found = groups.some((group) => group.kind !== "action");
  if (!words || found) {
    return [...groups];
  }
  const q = encodeURIComponent(words);
  return [
    ...groups,
    {
      kind: "elsewhere",
      label: GROUP_LABELS.elsewhere,
      items: [
        {
          id: "elsewhere:jobs",
          kind: "elsewhere",
          label: `Search Buffalo jobs for “${words}”`,
          href: `/jobs?q=${q}`,
        },
        {
          id: "elsewhere:events",
          kind: "elsewhere",
          label: `Search events for “${words}”`,
          href: `/events?q=${q}`,
        },
      ],
    },
  ];
}

/** The items in the order the arrow keys walk them. */
export function flat(groups: readonly FindGroup[]): FindItem[] {
  return groups.flatMap((group) => group.items);
}
