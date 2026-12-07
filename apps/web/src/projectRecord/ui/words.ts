// How the record says who did something, when, and what kind of thing it was.
// Plain words only: no code nouns reach the screen.

import type { Actor, EventKind } from "@buffalo/schema";

import type { People, Stage } from "../contracts";

export function whoDid(actor: Actor, people: People): string {
  switch (actor.kind) {
    case "person":
      return people[actor.id]?.name ?? "Someone";
    case "agent": {
      const holder = people[actor.holderId];
      const first =
        holder && holder.name !== "Someone" ? holder.name.split(" ")[0] : null;
      return first ? `${actor.label}, ${first}’s agent` : actor.label;
    }
    case "source":
      return actor.adapter;
    default:
      return actor.job === "migration" ? "Import" : actor.job;
  }
}

/** One or two letters for a feed mark. */
export function markOf(actor: Actor, people: People): string {
  if (actor.kind === "person") {
    return people[actor.id]?.initials ?? "?";
  }
  if (actor.kind === "agent") {
    return actor.label.slice(0, 2).toUpperCase();
  }
  return actor.kind === "source" ? "↺" : "·";
}

const KIND_WORD: Readonly<Record<EventKind, string>> = {
  note: "Update",
  decision: "Decision",
  finding: "Finding",
  task: "Task",
  question: "Question",
  check: "Check",
  measure: "Number",
  commit: "Commit",
  release: "Release",
  deploy: "Deploy",
  order: "Order",
  reading: "Reading",
  focus: "Working on",
  request: "Request",
  loop: "Follow-up",
  source: "Source",
  project: "Project",
};

export function kindWord(kind: EventKind): string {
  return KIND_WORD[kind];
}

export const STAGE_WORD: Readonly<Record<Stage, string>> = {
  idea: "Idea",
  building: "Building",
  live: "Live",
  used: "Used",
  paid: "Paid",
};

const MINUTE = 60_000;

/** "now", "12m", "3h", "Tue", "Nov 4": short enough for a row's end. */
export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) {
    return "never";
  }
  const at = Date.parse(iso);
  const gap = now - at;
  if (gap < MINUTE) {
    return "now";
  }
  if (gap < 60 * MINUTE) {
    return `${Math.floor(gap / MINUTE)}m`;
  }
  if (gap < 24 * 60 * MINUTE) {
    return `${Math.floor(gap / (60 * MINUTE))}h`;
  }
  if (gap < 6 * 24 * 60 * MINUTE) {
    return new Date(at).toLocaleDateString("en-US", { weekday: "short" });
  }
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** A decision's detail without the headline it starts with. */
export function detailBeyond(
  title: string,
  body: string | null,
): string | undefined {
  if (!body) {
    return undefined;
  }
  const rest = body.startsWith(title)
    ? body.slice(title.length).replace(/^[.\s:;-]+/u, "")
    : body;
  return rest.trim() || undefined;
}
