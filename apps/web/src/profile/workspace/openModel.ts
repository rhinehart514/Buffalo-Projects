// What is open to a person, in the words Home shows. Pure.

import type { OpenModel, PaperRow, TableRow } from "./contracts";

import { openDoors, wantsWithoutDoors } from "@/doors/open";
import {
  heldKinds,
  PAPER_WORDS,
  paperKindSchema,
  type PaperKind,
  type Papers,
} from "@/papers/contracts";
import { WANT_WORDS, type Wants } from "@/wants/contracts";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function list(words: readonly string[]): string {
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

function paperRow(
  kind: PaperKind,
  papers: Papers,
  held: ReadonlySet<PaperKind>,
): PaperRow {
  const said = papers.papers.find((paper) => paper.kind === kind);
  const ranOut = said !== undefined && !held.has(kind);
  return {
    kind,
    name: PAPER_WORDS[kind].name,
    what: PAPER_WORDS[kind].what,
    word: ranOut
      ? `Ran out ${DAY.format(new Date(`${said.goodUntil}T12:00:00Z`))}`
      : held.has(kind)
        ? "Held"
        : "Not yet",
    tone: ranOut ? "bad" : held.has(kind) ? "good" : "quiet",
    held: held.has(kind),
    goodUntil: said?.goodUntil,
    said: said !== undefined,
  };
}

/** What a door says of itself: ready, or the papers it still needs. */
export function doorLead(missing: readonly PaperKind[]): {
  readonly word: string;
  readonly tone: "good" | "quiet";
} {
  return missing.length === 0
    ? { word: "Ready", tone: "good" }
    : {
        word: `Needs ${list(missing.map((paper) => PAPER_WORDS[paper].inline))}`,
        tone: "quiet",
      };
}

export function composeOpen(input: {
  readonly wants: Wants;
  readonly papers: Papers;
  readonly todayIso: string;
}): OpenModel {
  const held = heldKinds(input.papers, input.todayIso);
  const doors = openDoors({
    wants: input.wants.wants,
    held,
    todayIso: input.todayIso,
  });
  const rows: TableRow[] = doors.map(({ door, missing, old }) => ({
    id: door.id,
    lead: door.says,
    detail: `${door.source.name} · read ${DAY.format(new Date(`${door.source.readOn}T12:00:00Z`))}`,
    note:
      missing.length > 0
        ? `Missing: ${list(missing.map((paper) => PAPER_WORDS[paper].inline))}.`
        : undefined,
    // A figure nobody has re-read lately isn't shown as if it were current.
    figure: old ? undefined : door.worth,
    action: {
      label: old ? "Check the source" : door.next.label,
      href: door.next.href,
    },
  }));
  const ready = doors.filter((item) => item.missing.length === 0).length;
  const none = wantsWithoutDoors(input.wants.wants).map((want) =>
    WANT_WORDS[want].choice.toLowerCase(),
  );
  const needed = new Set(doors.flatMap((item) => item.door.needs));
  return {
    doors,
    lead:
      rows.length === 0
        ? input.wants.wants.length === 0
          ? "Say what you’re looking for and this fills in."
          : "Nothing verified yet for what you’re looking for."
        : `${rows.length} ${rows.length === 1 ? "thing is" : "things are"} open to you. ${ready === rows.length ? "All are ready now." : `${ready} ${ready === 1 ? "is" : "are"} ready now.`}`,
    rows,
    nothingFor:
      none.length > 0 && rows.length > 0
        ? `Nothing verified yet for ${list(none)}.`
        : null,
    papers: paperKindSchema.options
      .map((kind) => paperRow(kind, input.papers, held))
      .filter((paper) => needed.has(paper.kind) || paper.said),
  };
}
