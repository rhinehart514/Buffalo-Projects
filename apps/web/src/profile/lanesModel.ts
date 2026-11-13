// The same days as Tracks, read by someone else: one lane per Person, or one
// per Call. Pure: everything comes from the TableModel, which already holds
// what People and Calls hold. Nothing is inferred; a mark is here because a
// record says it happened on that day.

import { DAY_MS } from "./modelShared";
import { projectPath } from "./paths";
import {
  TRACK_DAYS,
  type CallRow,
  type PersonModel,
  type ProjectRow,
  type TableModel,
} from "./tableModel";

export type LaneView = "people" | "calls";

/** One project sitting on one day of a lane. */
export interface LaneMark {
  readonly id: string;
  /** Days back from today: 0 is today. */
  readonly back: number;
  readonly name: string;
  readonly picture: string | null;
  readonly icon: string | null;
  /** Its own page, when it is a project. */
  readonly href: string | null;
  /** What the mark says, for the title and for a screen reader. */
  readonly says: string;
}

export interface PersonLane {
  readonly id: string;
  readonly person: PersonModel;
  readonly marks: readonly LaneMark[];
  /** A question of theirs is waiting on the owner: today carries the dot. */
  readonly yourMove: boolean;
}

/** An event's cover on the day it happens. */
export interface LaneCover {
  readonly days: number;
  readonly name: string;
  /** Who runs it: its letter stands in when the picture doesn't load. */
  readonly host: string;
  readonly image: string | null;
  readonly href: string;
}

export interface CallLane {
  readonly id: string;
  readonly call: CallRow;
  readonly marks: readonly LaneMark[];
  readonly cover: LaneCover | null;
}

const backOf = (iso: string, nowMs: number): number =>
  Math.floor((nowMs - Date.parse(iso)) / DAY_MS);

const markOf = (row: ProjectRow, back: number, says: string): LaneMark => ({
  id: `${row.id}-${back}`,
  back,
  name: row.name,
  picture: row.picture,
  icon: row.icon,
  href: row.projectId ? projectPath(row) : null,
  says,
});

/** A person's lane: the projects they opened, on the day they opened them. */
export function personLanes(model: TableModel): PersonLane[] {
  return model.people.map((person) => {
    const name = person.name.trim().toLowerCase();
    const marks = model.rows.flatMap((row) =>
      row.openedOn
        .filter((opened) => opened.person.name.trim().toLowerCase() === name)
        .map(({ back }) =>
          markOf(
            row,
            back,
            `${person.name} opened ${row.name} ${back === 0 ? "today" : back === 1 ? "yesterday" : `${back} days ago`}`,
          ),
        ),
    );
    return {
      id: person.id,
      person,
      marks,
      yourMove: Boolean(person.question),
    };
  });
}

/**
 * A call's lane: the project that was sent or applied, on the day it was
 * noted; an event's cover on the day it happens. A job or a rule has no
 * closing day in what we read, so it has no cover. Lanes with something on
 * them come first, in the order Calls gave them.
 */
export function callLanes(model: TableModel): CallLane[] {
  const lanes = model.calls.map((call): CallLane => {
    const row = call.withProject
      ? model.rows.find((item) => item.name === call.withProject)
      : undefined;
    const back = call.at ? backOf(call.at, model.nowMs) : null;
    const marks =
      row && back !== null && back >= 0 && back <= TRACK_DAYS
        ? [
            markOf(
              row,
              back,
              `${row.name} ${call.kind === "event" ? "going" : "applied"} ${back === 0 ? "today" : back === 1 ? "yesterday" : `${back} days ago`}`,
            ),
          ]
        : [];
    const days = call.closes
      ? Math.round(
          (Date.parse(`${call.closes}T12:00:00Z`) - model.nowMs) / DAY_MS,
        )
      : null;
    return {
      id: call.id,
      call,
      marks,
      cover:
        call.kind === "event" &&
        days !== null &&
        days >= 0 &&
        days <= TRACK_DAYS
          ? {
              days,
              name: call.name,
              host: call.from.split(" · ")[0] ?? call.name,
              image: call.image ?? null,
              href: call.href,
            }
          : null,
    };
  });
  const placed = (lane: CallLane) => lane.marks.length > 0 || lane.cover;
  // Calls already come in the order that serves what the person is after;
  // within each kind, what lands on the track comes first.
  const kinds = [...new Set(model.calls.map((call) => call.kind))];
  return lanes
    .map((lane, index) => ({ lane, index }))
    .sort(
      (a, b) =>
        kinds.indexOf(a.lane.call.kind) - kinds.indexOf(b.lane.call.kind) ||
        Number(Boolean(placed(b.lane))) - Number(Boolean(placed(a.lane))) ||
        a.index - b.index,
    )
    .map(({ lane }) => lane);
}

/** A day on the lane's head: "today", or "Nov 24". */
export function dayLabel(daysFromToday: number, nowMs: number): string {
  if (daysFromToday === 0) {
    return "today";
  }
  return new Date(nowMs + daysFromToday * DAY_MS).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
}
