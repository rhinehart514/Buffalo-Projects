import {
  checkDataSchema,
  measureDataSchema,
  type RecordEvent,
  type RecordSource,
} from "@buffalo/schema";

import { readBySource } from "./core";

import { DAY_MS } from "@/time/duration";

/**
 * A warm start (12/17): a compact, sourced summary of a project for an agent
 * picking up work on it. Only lines a source's own reader wrote; simulated
 * checks and anything a person or agent typed are left out and counted;
 * a source's repeated checks fold into one line with each failure kept;
 * commits fold per repository. Pure: the caller reads the window of events
 * (and says whether it was cut short). Built for handoffs first, shared so
 * buffalo.project can carry the same shape.
 */

export const WARM_START_DAYS = 28;

const NEWEST = 3;
const OTHER_LINES = 8;

export interface WarmStartHandoff {
  readonly id: string;
  readonly ask: string;
  readonly state: string;
  readonly to: string;
  readonly closesWhen: string | null;
}

export interface WarmStartMove {
  readonly at: string;
  readonly state: string;
  readonly by: string;
  readonly message: string | null;
}

export interface WarmStart {
  readonly project: string;
  /** What the lines cover: the last 28 days, read when. */
  readonly window: string;
  /** Each a fact a source wrote, with dates. */
  readonly record: readonly string[];
  /** The project's open handoffs. */
  readonly openHandoffs: readonly WarmStartHandoff[];
  /** This handoff's moves so far, oldest first. */
  readonly moves: readonly WarmStartMove[];
}

/** "12/9", read in UTC like every date the record keeps. */
export function monthDay(iso: string): string {
  const date = new Date(iso);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

function plural(n: number, word: string, words = `${word}s`): string {
  return `${n} ${n === 1 ? word : words}`;
}

function short(text: string, max = 100): string {
  const clean = text.replace(/\s+/gu, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function range(first: string, last: string): string {
  const a = monthDay(first);
  const b = monthDay(last);
  return a === b ? a : `${a}–${b}`;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
}

/** Whether an event is evidence: its source's own reader wrote it, and it isn't simulated. */
function isEvidence(
  event: RecordEvent,
  sources: ReadonlyMap<string, RecordSource>,
): boolean {
  if (
    !event.sourceId ||
    !readBySource(event, sources.get(event.sourceId) ?? null)
  ) {
    return false;
  }
  return !(
    event.kind === "check" &&
    checkDataSchema.safeParse(event.data).data?.simulated
  );
}

/**
 * The record's lines, newest facts first within each group. `events` is
 * every event dated in the window (any order); `capped` says the read
 * stopped at its limit, so counts are "at least".
 */
export function warmRecordLines(input: {
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  readonly capped: boolean;
  readonly now: Date;
}): string[] {
  const { now, capped } = input;
  const sources = new Map(input.sources.map((s) => [s.id, s]));
  const label = (id: string | null) =>
    (id && sources.get(id)?.label) || "a source";
  const evidence = input.events
    .filter((event) => isEvidence(event, sources))
    .sort((a, b) => b.at.localeCompare(a.at));
  const atLeast = capped ? "at least " : "";
  const lines: string[] = [];

  const readFrom = new Set(evidence.map((event) => event.sourceId));
  lines.push(
    input.sources.length
      ? `Sources: ${input.sources
          .map(
            (s) =>
              `${s.kind} ${s.label}${s.proof ? (s.kind === "repo" ? " (read; not shown to be theirs yet)" : " (waiting for its code)") : readFrom.has(s.id) ? "" : " (nothing read in the window)"}`,
          )
          .join("; ")}.`
      : "Sources: none attached.",
  );

  const since = now.getTime() - WARM_START_DAYS * DAY_MS;
  const progressDays = new Set(
    evidence
      .filter(
        (e) =>
          ["commit", "deploy", "release", "order"].includes(e.kind) &&
          Date.parse(e.at) >= since,
      )
      .map((e) => e.at.slice(0, 10)),
  );
  lines.push(
    `Progress (a commit, deploy, release or sale a source read) on ${atLeast}${plural(progressDays.size, "day")} of the last ${WARM_START_DAYS}.`,
  );

  for (const [sourceId, commits] of groupBy(
    evidence.filter((e) => e.kind === "commit"),
    (e) => e.sourceId ?? "",
  )) {
    const newest = commits
      .slice(0, NEWEST)
      .map((c) => `"${short(c.title, 90)}" (${monthDay(c.at)})`)
      .join("; ");
    lines.push(
      `Repo ${label(sourceId)}: ${atLeast}${plural(commits.length, "commit")} ${range(commits.at(-1)!.at, commits[0]!.at)}. Newest: ${newest}.`,
    );
  }

  for (const [sourceId, ships] of groupBy(
    evidence.filter((e) => e.kind === "deploy" || e.kind === "release"),
    (e) => e.sourceId ?? "",
  )) {
    const deploys = ships.filter((e) => e.kind === "deploy").length;
    const releases = ships.length - deploys;
    const counts = [
      deploys ? plural(deploys, "production deploy") : null,
      releases ? plural(releases, "release") : null,
    ]
      .filter(Boolean)
      .join(" and ");
    lines.push(
      `${label(sourceId)}: ${atLeast}${counts} ${range(ships.at(-1)!.at, ships[0]!.at)}; newest ${monthDay(ships[0]!.at)}: ${short(ships[0]!.title)}${ships[0]!.url ? ` ${ships[0]!.url}` : ""}.`,
    );
  }

  // One line per source and check; each failure keeps its own line.
  for (const [, checks] of groupBy(
    evidence.filter((e) => e.kind === "check"),
    (e) =>
      `${e.sourceId ?? ""}\n${checkDataSchema.safeParse(e.data).data?.name ?? ""}`,
  )) {
    const first = checks.at(-1)!;
    const last = checks[0]!;
    const name = checkDataSchema.safeParse(last.data).data?.name ?? "Check";
    const failed = checks.filter(
      (e) => checkDataSchema.safeParse(e.data).data?.result !== "pass",
    );
    const all = `${plural(checks.length, "check")}`;
    lines.push(
      failed.length
        ? `${label(last.sourceId)} ${name}: passed every check ${range(first.at, last.at)} except ${plural(failed.length, "failure")} below (${all}); latest ${monthDay(last.at)}: ${short(last.title)}.`
        : `${label(last.sourceId)} ${name}: passed every check ${range(first.at, last.at)} (${all}); latest: ${short(last.title)}.`,
    );
    for (const failure of failed) {
      lines.push(
        `${label(failure.sourceId)} ${name} failed ${monthDay(failure.at)}: ${short(failure.title)}.`,
      );
    }
  }

  const measures = new Map<string, RecordEvent>();
  for (const event of evidence.filter((e) => e.kind === "measure")) {
    const name =
      measureDataSchema.safeParse(event.data).data?.name ?? event.title;
    const key = `${event.sourceId}\n${name}`;
    if (!measures.has(key)) {
      measures.set(key, event);
    }
  }
  if (measures.size) {
    lines.push(
      `Measures read: ${[...measures.values()]
        .map((e) => `${short(e.title, 60)} (${monthDay(e.at)})`)
        .join("; ")}.`,
    );
  }

  const other = evidence.filter(
    (e) =>
      !["commit", "deploy", "release", "check", "measure"].includes(e.kind),
  );
  for (const event of other.slice(0, OTHER_LINES)) {
    lines.push(
      `${monthDay(event.at)} ${event.kind}: ${short(event.title)}${event.url ? ` ${event.url}` : ""}`,
    );
  }
  if (other.length > OTHER_LINES) {
    lines.push(`…and ${other.length - OTHER_LINES} more lines a source wrote.`);
  }

  const typed = input.events.filter(
    (e) =>
      e.actor.kind !== "source" &&
      e.actor.kind !== "system" &&
      !["focus", "source", "project", "loop"].includes(e.kind),
  ).length;
  const simulated = input.events.filter(
    (e) =>
      e.kind === "check" && checkDataSchema.safeParse(e.data).data?.simulated,
  ).length;
  const left = [
    typed ? `${plural(typed, "event")} a person or agent typed` : null,
    simulated ? `${plural(simulated, "simulated check")}` : null,
  ].filter(Boolean);
  if (left.length) {
    lines.push(`Not shown: ${left.join("; ")}. None of it is evidence.`);
  }
  if (!evidence.length) {
    lines.push(`No source wrote anything in the last ${WARM_START_DAYS} days.`);
  }
  return lines;
}

export function warmWindow(now: Date, capped: boolean): string {
  return `The last ${WARM_START_DAYS} days, read ${now.toISOString().slice(0, 16).replace("T", " ")} UTC${capped ? "; the read stopped at its limit, so counts are at least" : ""}.`;
}
