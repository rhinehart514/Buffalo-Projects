import {
  RECORD_DAYS,
  type Answer,
  type queueCardAnswerSchema,
  type SourceKind,
} from "@buffalo/schema";

import type { People } from "./contracts";
import type { HandoffRead } from "./handoffStore";
import { needOf, needWords } from "./needs";
import type { ProjectReadings } from "./readings";
import { repoFullName } from "./repoName";

import { DAY_MS } from "@/time/duration";

// The action queue (12/16, Jacob: "Projects is my action queue"): one list
// across every project of what needs a move, each with whose court it is in,
// how long it has sat there and the one move. Nothing here is stored or
// typed: every item is computed from handoffs and sourced readings, so it
// clears itself when the evidence changes. Facts only, never advice.

/** A handoff sitting this long in someone else's court rises to the top. */
export const ESCALATE_DAYS: number = RECORD_DAYS.waited;
/** Items named before "N more". */
export const QUEUE_SHOWN = 5;

/** Whose court an item is in. */
export type QueueHolder =
  | { readonly kind: "you" }
  | { readonly kind: "person"; readonly name: string }
  | {
      readonly kind: "agent";
      readonly label: string;
      /** "you", or the teammate the key belongs to. */
      readonly whose: string;
    };

/**
 * The one move: a page to open. With peek, a screen that has the project's
 * side panel opens that instead; href stays the way in everywhere else.
 */
export interface QueueMove {
  readonly label: string;
  readonly href: string;
  readonly peek?: string;
  /**
   * Where the work itself is, off this site: a screen opens it in one press.
   * Left out where the caller didn't say what the project is connected to.
   */
  readonly work?: { readonly label: string; readonly url: string };
}

/**
 * What acting on an item takes, apart from the page it opens: a person
 * follows `move`, their agent makes the call this names over MCP. The same
 * item, two readers.
 */
export type QueueAct =
  | { readonly kind: "handoff"; readonly handoffId: string }
  /** A project to look at: its record says what slowed or went quiet. */
  | { readonly kind: "look" }
  /** A source to connect or fix: the kinds of evidence that would fill it. */
  | { readonly kind: "source"; readonly fills: readonly SourceKind[] };

export interface QueueItem extends Omit<
  Answer<typeof queueCardAnswerSchema>,
  "button" | "link"
> {
  /** Stable across reads: the same item keeps its key while it is open. */
  readonly key: string;
  /** Changes when the evidence behind it changes: a snooze lasts until then. */
  readonly version: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly holder: QueueHolder;
  /** The fact, in the project's own sourced words. */
  readonly fact: string;
  /** Whole days it has sat where it is; null when its start isn't known. */
  readonly ageDays: number | null;
  /** In someone else's court past the escalation timeout. */
  readonly overdue: boolean;
  /**
   * 0 a person's move on a handoff, or one overdue elsewhere; 1 a project
   * slowing or going quiet; 2 a source broken or missing; 3 waiting on
   * someone else within the timeout, kept calm at the edge.
   */
  readonly tier: 0 | 1 | 2 | 3;
  readonly move: QueueMove;
  readonly act: QueueAct;
  /**
   * The evidence that closes it by itself, in words, when one does: such an
   * item in someone else's court needs nothing from you and leaves on its own.
   */
  readonly closesOn?: string | null;
}

export interface QueueProject {
  readonly id: string;
  readonly name: string;
  /** The project's own page. */
  readonly href: string;
  /**
   * Its owner's name when it isn't the viewer's own (a team's project, or one
   * its owners added them to): its sources are the owner's to connect.
   */
  readonly owner?: string | null;
  /** What it is connected to, so a move can open its repository or site. */
  readonly sources?: readonly {
    readonly kind: SourceKind;
    readonly label: string;
    readonly url: string | null;
  }[];
}

export type QueueReading = Pick<
  ProjectReadings,
  "sinceEvidence" | "quiet" | "reports" | "backBurner"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "pace">;
  readonly health: Pick<ProjectReadings["health"], "urgent">;
};

export interface QueueWaiting {
  /** A person's move now: approvals, questions and work handed to them. */
  readonly waiting: readonly HandoffRead[];
  /** What they asked for that is someone else's move. */
  readonly asked: readonly HandoffRead[];
  readonly people: People;
}

/** Sources connected with a key on Sources, by the kind of evidence they give. */
const CONNECTOR: Partial<
  Record<SourceKind, { readonly service: string; readonly name: string }>
> = {
  analytics: { service: "plausible", name: "Plausible" },
  payments: { service: "stripe", name: "Stripe" },
};

/** What takes a missing or broken source off the list. */
const SOURCE_CLOSES = "that source connected and read";

function ageOf(at: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(at)) / DAY_MS));
}

function holderOf(
  party: HandoffRead["to"],
  viewerUid: string,
  people: People,
): QueueHolder {
  if (party.kind === "outside") {
    return {
      kind: "person",
      name: party.handle ? `@${party.handle}` : `${party.name} (by link)`,
    };
  }
  if (party.kind === "agent") {
    return {
      kind: "agent",
      label: party.label,
      whose:
        party.holderId === viewerUid
          ? "you"
          : (people[party.holderId]?.name ?? "a teammate"),
    };
  }
  return party.id === viewerUid
    ? { kind: "you" }
    : { kind: "person", name: people[party.id]?.name ?? "a teammate" };
}

/** What the person does with a handoff that is theirs: the button's word. */
function yourMoveOn(handoff: HandoffRead): string {
  if (handoff.consent?.status === "pending") {
    return "Approve";
  }
  return handoff.state === "input-required" ? "Answer" : "Open";
}

/** The done-when in words for people: no instructions meant for agents. */
function closesOn(handoff: HandoffRead): string | null {
  return handoff.closesWhen
    ? handoff.closesWhen
        .replace(/\s*\([^)]*\)$/u, "")
        .replace(/https?:\/\//gu, "")
    : null;
}

function handoffItems(
  waiting: QueueWaiting,
  viewerUid: string,
  now: Date,
): QueueItem[] {
  const yours = waiting.waiting.map((handoff): QueueItem => {
    const age = ageOf(handoff.updatedAt, now);
    const fact =
      handoff.consent?.status === "pending"
        ? `Approve: ${handoff.consent.ask}`
        : handoff.ask;
    return {
      key: `handoff:${handoff.id}`,
      version: `${handoff.state}:${handoff.updatedAt}`,
      projectId: handoff.projectId,
      projectName: handoff.projectName,
      holder: { kind: "you" },
      fact,
      ageDays: age,
      overdue: false,
      tier: 0,
      move: { label: yourMoveOn(handoff), href: `/h/${handoff.id}` },
      act: { kind: "handoff", handoffId: handoff.id },
      closesOn: closesOn(handoff),
    };
  });
  const seen = new Set(yours.map((item) => item.key));
  const theirs = waiting.asked
    .filter((handoff) => !seen.has(`handoff:${handoff.id}`))
    .map((handoff): QueueItem => {
      const age = ageOf(handoff.updatedAt, now);
      const overdue = age >= ESCALATE_DAYS;
      return {
        key: `handoff:${handoff.id}`,
        version: `${handoff.state}:${handoff.updatedAt}`,
        projectId: handoff.projectId,
        projectName: handoff.projectName,
        holder: holderOf(handoff.to, viewerUid, waiting.people),
        fact: handoff.ask,
        ageDays: age,
        overdue,
        tier: overdue ? 0 : 3,
        move: { label: "Open", href: `/h/${handoff.id}` },
        act: { kind: "handoff", handoffId: handoff.id },
        closesOn: closesOn(handoff),
      };
    });
  return [...yours, ...theirs];
}

/** The project's repository, else its site: where its next move is made. */
function workOf(sources: QueueProject["sources"]): Pick<QueueMove, "work"> {
  const repo = sources?.find((source) => source.kind === "repo");
  const name = repo && repoFullName(repo.url ?? repo.label);
  if (name) {
    return {
      work: { label: "Open repository", url: `https://github.com/${name}` },
    };
  }
  const url = sources?.find((source) => source.kind === "site")?.url;
  return url ? { work: { label: "Open site", url } } : {};
}

/** A project's own needs: its pace or quiet, and one source broken or missing. */
function projectItems(
  project: QueueProject,
  reading: QueueReading | undefined,
): QueueItem[] {
  if (!reading || reading.backBurner) {
    return [];
  }
  const items: QueueItem[] = [];
  const need = needOf(project.id, reading);
  if (need) {
    items.push({
      key: `need:${project.id}`,
      version: need.kind,
      projectId: project.id,
      projectName: project.name,
      holder: { kind: "you" },
      fact: needWords(need),
      ageDays: reading.sinceEvidence,
      overdue: false,
      tier: 1,
      move: {
        label: "Look",
        href: project.href,
        peek: project.id,
        ...workOf(project.sources),
      },
      act: { kind: "look" },
      closesOn: "progress read from one of its sources",
    });
  }
  // Quiet and slowing are the need above; a source is the other kind of move.
  const gap = reading.health.urgent.find(
    (urgent) => urgent.why === "broken" || urgent.why === "not-connected",
  );
  if (gap) {
    const connector = gap.fills
      .map((kind) => CONNECTOR[kind])
      .find((found) => found !== undefined);
    // Someone else's project: connecting it is its owner's move, waiting calmly.
    if (project.owner) {
      items.push({
        key: `source:${project.id}:${gap.part}`,
        version: `${gap.why}:${gap.fact}`,
        projectId: project.id,
        projectName: project.name,
        holder: { kind: "person", name: project.owner },
        fact: gap.fact,
        ageDays: null,
        overdue: false,
        tier: 3,
        move: { label: "Look", href: project.href, peek: project.id },
        act: { kind: "source", fills: gap.fills },
        closesOn: SOURCE_CLOSES,
      });
      return items;
    }
    items.push({
      key: `source:${project.id}:${gap.part}`,
      version: `${gap.why}:${gap.fact}`,
      projectId: project.id,
      projectName: project.name,
      holder: { kind: "you" },
      fact: gap.fact,
      ageDays: null,
      overdue: false,
      tier: 2,
      move: connector
        ? {
            label: `Connect ${connector.name}`,
            href: `/projects?view=sources&connect=${connector.service}&project=${encodeURIComponent(project.id)}`,
          }
        : { label: "Add it", href: project.href },
      act: { kind: "source", fills: gap.fills },
      closesOn: SOURCE_CLOSES,
    });
  }
  return items;
}

/**
 * Every item across the person's projects, in one order: their move first
 * (and anything overdue in someone else's court), then what can still be
 * saved, then sources, then what waits calmly on others; oldest first
 * within a tier.
 */
export function queueOf(input: {
  readonly projects: readonly QueueProject[];
  readonly readings: Readonly<Record<string, QueueReading>>;
  readonly waiting: QueueWaiting | null;
  readonly viewerUid: string;
  readonly now: Date;
}): QueueItem[] {
  const names = new Map(input.projects.map((p) => [p.id, p.name]));
  const fromHandoffs = input.waiting
    ? handoffItems(input.waiting, input.viewerUid, input.now).map((item) => ({
        ...item,
        projectName: names.get(item.projectId) ?? item.projectName,
      }))
    : [];
  const fromProjects = input.projects.flatMap((project) =>
    projectItems(project, input.readings[project.id]),
  );
  return [...fromHandoffs, ...fromProjects].sort(
    (a, b) =>
      a.tier - b.tier ||
      Number(b.overdue) - Number(a.overdue) ||
      (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
      a.key.localeCompare(b.key),
  );
}

/** A project's next action: its first item in the queue's order. */
export function nextActionOf(
  projectId: string,
  queue: readonly QueueItem[],
): QueueItem | null {
  return queue.find((item) => item.projectId === projectId) ?? null;
}

/** Whose court, in words: "you", "Sam", "Claude (Sam's)". */
export function holderWords(holder: QueueHolder): string {
  switch (holder.kind) {
    case "you":
      return "You";
    case "person":
      return holder.name;
    case "agent":
      return holder.whose === "you"
        ? `Your ${holder.label}`
        : `${holder.label} (${holder.whose}'s)`;
  }
}

/** How long it has sat, in words; empty when not known. */
export function ageWords(days: number | null): string {
  if (days === null) {
    return "";
  }
  if (days === 0) {
    return "today";
  }
  return days === 1 ? "1 day" : `${days} days`;
}
