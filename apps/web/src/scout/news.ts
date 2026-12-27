import type { ScoutLook } from "./contracts";

import { markOf } from "@/lib/markOf";
import type { Standing } from "@/openings/contracts";
import { untold } from "@/week/news";

/**
 * Where an agent left off with one project's scout. Like the week's cursor it
 * is the whole memory: everything already told, as short marks, so a kept one
 * never hears the same thing twice. One mark stays after its thing closes, so
 * a source that drops out for a day tells nothing again.
 */
const VERSION = "s1";
const MARK = 8;
/** Enough for years of openings; the oldest marks go first. */
const MARKS_KEPT = 3_000;

/** Names what was looked for: change it, and what already stood isn't news. */
const lookMark = (look: ScoutLook) =>
  markOf(
    6,
    look.goods ?? "",
    look.product ?? "",
    ...look.kinds,
    "|",
    ...look.eventWords,
    "|",
    ...look.buyerWords,
  );

function write(look: ScoutLook, marks: readonly string[]): string {
  const body = [VERSION, lookMark(look), marks.join("")].join(".");
  return `${body}.${markOf(5, body)}`;
}

function read(cursor: string): { look: string; marks: string[] } | null {
  const end = cursor.lastIndexOf(".");
  const body = cursor.slice(0, Math.max(0, end));
  const [version, look = "", marks = ""] = body.split(".");
  return version === VERSION && cursor.slice(end + 1) === markOf(5, body)
    ? { look, marks: marks.match(new RegExp(`.{${MARK}}`, "gu")) ?? [] }
    : null;
}

export interface ScoutNews {
  readonly told: readonly Standing[];
  readonly cursor: string;
  readonly more: boolean;
  /** It started over: the cursor was unreadable or what to look for changed. */
  readonly missed: boolean;
}

/** What fits now and hadn't been told; a null cursor starts from now. */
export function scoutNews(input: {
  readonly look: ScoutLook;
  readonly standing: readonly Standing[];
  readonly cursor: string | null;
  readonly limit: number;
}): ScoutNews {
  const { look, standing, cursor, limit } = input;
  const kept = cursor === null ? null : read(cursor);
  const marks = kept?.look === lookMark(look) ? kept.marks : null;
  const step = untold({
    standing: standing.map((item) => ({ mark: item.mark, item })),
    marks,
    unsure: () => true,
    limit,
  });
  return {
    told: step.told,
    cursor: write(look, step.state.slice(-MARKS_KEPT)),
    more: step.more,
    missed: cursor !== null && marks === null,
  };
}
