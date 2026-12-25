import { createHash } from "node:crypto";

import { z } from "zod";

import { ROW_WINDOW_DAYS } from "./matches";

import { FUNDING_KINDS } from "@/funding/contracts";
import { savedKind } from "@/next-steps/contracts";
import { DAY_MS } from "@/time/duration";

// What is new for one person since their agent last asked, one topic at a
// time. The cursor the agent keeps is the whole memory: nothing about who is
// asking is stored, so a revoked key or a deleted account leaves nothing.

/** Items one read answers with; the rest follow on the next cursor. */
export const NEWS_PAGE = 20;
/** Only this many saves, the newest, are watched, so a cursor stays small. */
export const WATCHED_SAVES = 300;

export const NEWS_TOPICS = ["match", "saved", "funding"] as const;
export type NewsTopic = (typeof NEWS_TOPICS)[number];

const links = {
  title: z.string(),
  organization: z.string(),
  url: z.string().describe("Its page on Buffalo Projects."),
  sourceUrl: z
    .string()
    .nullable()
    .describe("The page it was read from; null when we have none."),
};

export const newsDataSchemas = {
  match: z.object({
    kind: z.enum(["job", "event"]),
    ...links,
    details: z
      .array(z.string())
      .describe("Place, pay or date as the source published them."),
    firstSeenAt: z.iso
      .datetime()
      .describe("When Buffalo Projects first published it."),
    searches: z
      .array(z.object({ id: z.string(), query: z.string() }))
      .describe("The person's saved searches it matches."),
  }),
  saved: z.object({
    kind: savedKind,
    ...links,
    change: z
      .enum(["changed", "gone"])
      .describe("gone: its source no longer lists it."),
    changed: z.array(z.string()).describe("What differs, in a few words."),
    was: z.array(z.string()).describe("Its facts when the person saved it."),
    now: z.array(z.string()).describe("Its facts now; empty when gone."),
  }),
  funding: z.object({
    kind: z.enum(FUNDING_KINDS),
    ...links,
    deadline: z
      .string()
      .nullable()
      .describe("The last day to apply; null when it is always open."),
    details: z.array(z.string()).describe("The award, as its page states it."),
  }),
} as const;

export type NewsItem = {
  [Topic in NewsTopic]: {
    /** The same thing always has the same id, so an agent can drop a repeat. */
    readonly id: string;
    readonly topic: Topic;
    readonly at: string;
    readonly data: z.infer<(typeof newsDataSchemas)[Topic]>;
  };
}[NewsTopic];

/** A short stable name for something, from which it can't be read back. */
export function markOf(length: number, ...parts: readonly string[]): string {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("base64url")
    .slice(0, length);
}

interface Position {
  readonly at: string;
  /** The last one told at that time, when more were left. */
  readonly after?: string | undefined;
}

export interface NewsCursor {
  readonly match?: Position | undefined;
  readonly saved?: readonly string[] | undefined;
  readonly funding?: readonly string[] | undefined;
}

/** Letters in one mark: enough to tell one person's things apart. */
export const MARK_LENGTH = { match: 16, saved: 12, funding: 5 } as const;
const VERSION = "1";
const CHECK_LENGTH = 5;

/**
 * An agent copies this by hand, so it is short and ends in a check: one
 * copied wrong is refused whole, never read as a different place.
 */
export function writeCursor({ match, saved, funding }: NewsCursor): string {
  const body = [
    VERSION,
    ...(match
      ? [`m${Date.parse(match.at).toString(36)}~${match.after ?? ""}`]
      : []),
    ...(saved ? [`s${saved.join("")}`] : []),
    ...(funding ? [`f${funding.join("")}`] : []),
  ].join(".");
  return `${body}.${markOf(CHECK_LENGTH, body)}`;
}

/** The cursor as we wrote it, or null for one we can't read. */
export function readCursor(cursor: string): NewsCursor | null {
  const end = cursor.lastIndexOf(".");
  const body = cursor.slice(0, Math.max(0, end));
  const [version, ...fields] = body.split(".");
  if (
    version !== VERSION ||
    cursor.slice(end + 1) !== markOf(CHECK_LENGTH, body)
  ) {
    return null;
  }
  const field = (letter: string) =>
    fields.find((value) => value.startsWith(letter))?.slice(1);
  const marks = (text: string, length: number) =>
    text.match(new RegExp(`.{${length}}`, "gu")) ?? [];
  const [time, after] = field("m")?.split("~") ?? [];
  const at = new Date(parseInt(time ?? "", 36));
  const saved = field("s");
  const funding = field("f");
  return {
    match: Number.isNaN(at.getTime())
      ? undefined
      : { at: at.toISOString(), after: after || undefined },
    saved: saved === undefined ? undefined : marks(saved, MARK_LENGTH.saved),
    funding:
      funding === undefined ? undefined : marks(funding, MARK_LENGTH.funding),
  };
}

/** One new match: when it was first published, and its place among those. */
export interface NewMatch {
  readonly at: string;
  readonly mark: string;
}

export interface NewsStep<T, State> {
  readonly told: readonly T[];
  readonly state: State;
  /** More is waiting on the next cursor. */
  readonly more: boolean;
  /** Something may have been skipped: the cursor was too old. */
  readonly missed: boolean;
}

/**
 * The matches after a position, oldest first. Times are the first-seen
 * ledger's, never the clock's, so a refresh that lands late is still told.
 */
export function matchesAfter<T extends NewMatch>(input: {
  matches: readonly T[];
  /** Null starts from now and tells nothing. */
  from: Position | null;
  ledgerAt: string;
  limit: number;
  /** Nothing first published before this is told, by the asker's choice. */
  notBefore?: string | undefined;
}): NewsStep<T, Position> {
  const { from, ledgerAt } = input;
  // A server still on the last refresh may be behind the cursor.
  const through = from && from.at > ledgerAt ? from.at : ledgerAt;
  if (!from) {
    return { told: [], state: { at: through }, more: false, missed: false };
  }
  const waiting = input.matches
    .filter(
      ({ at, mark }) =>
        at > from.at ||
        (at === from.at && from.after !== undefined && mark > from.after),
    )
    .sort((a, b) =>
      a.at === b.at ? (a.mark < b.mark ? -1 : 1) : a.at < b.at ? -1 : 1,
    );
  const { notBefore } = input;
  const recent = notBefore
    ? waiting.filter(({ at }) => at >= notBefore)
    : waiting;
  const page = recent.slice(0, input.limit);
  const more = recent.length > page.length;
  const last = page.at(-1);
  const floor = new Date(
    Date.parse(ledgerAt) - ROW_WINDOW_DAYS * DAY_MS,
  ).toISOString();
  return {
    told: page,
    state: more
      ? last
        ? { at: last.at, after: last.mark }
        : from
      : { at: through },
    more,
    missed: from.at < floor || recent.length < waiting.length,
  };
}

/**
 * What stands now that the marks don't hold yet. Null marks start from now:
 * everything standing counts as told. A mark is kept while its thing stands,
 * or while `unsure` says nothing shows it ended, so it isn't told twice.
 */
export function untold<T>(input: {
  standing: readonly { readonly mark: string; readonly item: T }[];
  marks: readonly string[] | null;
  unsure: (mark: string) => boolean;
  limit: number;
}): NewsStep<T, string[]> {
  const { standing, marks } = input;
  if (!marks) {
    return {
      told: [],
      state: standing.map(({ mark }) => mark),
      more: false,
      missed: false,
    };
  }
  const known = new Set(marks);
  const fresh = standing.filter(({ mark }) => !known.has(mark));
  const page = fresh.slice(0, input.limit);
  const stands = new Set(standing.map(({ mark }) => mark));
  return {
    told: page.map(({ item }) => item),
    state: [
      ...marks.filter((mark) => stands.has(mark) || input.unsure(mark)),
      ...page.map(({ mark }) => mark),
    ],
    more: fresh.length > page.length,
    missed: false,
  };
}
