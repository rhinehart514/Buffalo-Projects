import { FOCUS_MINUTES } from "@buffalo/schema";
import type {
  EventKind,
  RecordEvent,
  RecordSource,
  SourceKind,
} from "@buffalo/schema";

// What a glance at a project's readings needs beyond the measures
// (docs/product.md): what each number is made of, what arrived since
// the person last looked, and which agent is on it right now. Pure and
// deterministic: counts and records a source wrote, never a summary or a
// suggestion. readings.ts calls it with the same sourced events the measures
// read.

/** The windows a measure reads: what a number on Projects is made of. */
export const EVIDENCE_WINDOWS = [
  /** Progress in the last 28 days: days worked. */
  "days28",
  /** Progress in the last 7 days: pace. */
  "week",
  /** Progress over the twelve weeks: sessions, when, quiet. */
  "all",
  /** Releases and production deploys over the twelve weeks: went live. */
  "live",
  /** Saved work in repositories over the twelve weeks: agent help. */
  "saved",
] as const;
export type EvidenceWindow = (typeof EVIDENCE_WINDOWS)[number];

export interface EvidenceRecord {
  readonly kind: EventKind;
  readonly title: string;
  readonly at: string;
  readonly url: string | null;
  readonly source: SourceKind;
}

export interface Evidence {
  /** Pieces of evidence by kind and the kind of source that wrote them. */
  readonly counts: readonly {
    readonly kind: EventKind;
    readonly source: SourceKind;
    readonly n: number;
  }[];
  /** The newest few, newest first, each linked where its source gave a link. */
  readonly newest: readonly EvidenceRecord[];
}

export interface Arrived {
  /** The instant compared against: when the person last looked. */
  readonly since: string;
  /** Pieces of evidence recorded after it, by what they move. */
  readonly progress: number;
  readonly live: number;
  readonly saved: number;
  /** The newest instant among them. */
  readonly latest: string | null;
}

export interface Presence {
  /** The agent's family where its key's name says it ("Claude"), else null. */
  readonly agent: string | null;
  /** Its key's own name, as the person named it. */
  readonly label: string;
  /** Its focus line, in its own words. */
  readonly focus: string;
  readonly at: string;
}

/** An agent shows as here for as long as what it said it is on lasts. */
export const PRESENCE_MINUTES = FOCUS_MINUTES;
const NEWEST = 3;

/** The windows a stored event falls in, given its Buffalo day in the window. */
function windowsOf(
  event: RecordEvent,
  day: number,
  days: number,
  live: boolean,
): EvidenceWindow[] {
  const out: EvidenceWindow[] = ["all"];
  if (day >= days - 28) {
    out.push("days28");
  }
  if (day >= days - 7) {
    out.push("week");
  }
  if (live) {
    out.push("live");
  }
  if (event.kind === "commit") {
    out.push("saved");
  }
  return out;
}

/**
 * What every window is made of. `dayOf` gives an event's index into the
 * twelve weeks; `isLive` whether it went live; `counts` whether it is
 * progress at all (a visitor reading is not).
 */
export function evidenceOf(
  events: readonly RecordEvent[],
  sources: readonly RecordSource[],
  input: {
    readonly days: number;
    readonly dayOf: (event: RecordEvent) => number;
    readonly isLive: (event: RecordEvent) => boolean;
    readonly isProgress: (event: RecordEvent) => boolean;
  },
): Readonly<Record<EvidenceWindow, Evidence>> {
  const kindOf = new Map(sources.map((source) => [source.id, source.kind]));
  const counts = new Map<EvidenceWindow, Map<string, number>>();
  const newest = new Map<EvidenceWindow, EvidenceRecord[]>();
  const ordered = [...events].sort((a, b) => b.at.localeCompare(a.at));
  for (const event of ordered) {
    const source = kindOf.get(event.sourceId ?? "");
    const day = input.dayOf(event);
    if (!source || day < 0 || day >= input.days || !input.isProgress(event)) {
      continue;
    }
    for (const window of windowsOf(
      event,
      day,
      input.days,
      input.isLive(event),
    )) {
      const byKey = counts.get(window) ?? new Map<string, number>();
      const key = `${event.kind}\u0000${source}`;
      byKey.set(key, (byKey.get(key) ?? 0) + 1);
      counts.set(window, byKey);
      const list = newest.get(window) ?? [];
      if (list.length < NEWEST) {
        list.push({
          kind: event.kind,
          title: event.title,
          at: event.at,
          url: safeUrl(event.url),
          source,
        });
      }
      newest.set(window, list);
    }
  }
  const summary = (window: EvidenceWindow): Evidence => ({
    counts: [...(counts.get(window) ?? new Map<string, number>())]
      .map(([key, n]) => {
        const [kind, source] = key.split("\u0000") as [EventKind, SourceKind];
        return { kind, source, n };
      })
      .sort((a, b) => b.n - a.n || a.kind.localeCompare(b.kind)),
    newest: newest.get(window) ?? [],
  });
  return {
    days28: summary("days28"),
    week: summary("week"),
    all: summary("all"),
    live: summary("live"),
    saved: summary("saved"),
  };
}

/** Only an http(s) link is offered to follow. */
function safeUrl(url: string | null): string | null {
  return url && /^https?:\/\//iu.test(url) ? url : null;
}

/**
 * What arrived after `since`: sourced evidence recorded later than it, by
 * what it moves. Null when nothing did.
 */
export function arrivedSince(
  events: readonly RecordEvent[],
  since: string,
  input: {
    readonly isLive: (event: RecordEvent) => boolean;
    readonly isProgress: (event: RecordEvent) => boolean;
  },
): Arrived | null {
  const after = events.filter(
    (event) => event.recordedAt > since && input.isProgress(event),
  );
  if (!after.length) {
    return null;
  }
  return {
    since,
    progress: after.length,
    live: after.filter(input.isLive).length,
    saved: after.filter((event) => event.kind === "commit").length,
    latest:
      after
        .map((event) => event.recordedAt)
        .sort()
        .at(-1) ?? null,
  };
}

const FAMILIES: readonly [RegExp, string][] = [
  [/claude/iu, "Claude"],
  [/cursor/iu, "Cursor"],
  [/copilot/iu, "Copilot"],
  [/gemini/iu, "Gemini"],
  [/windsurf/iu, "Windsurf"],
  [/cline/iu, "Cline"],
  [/codex/iu, "Codex"],
  [/chatgpt/iu, "ChatGPT"],
  [/devin/iu, "Devin"],
  [/aider/iu, "Aider"],
];

/** The agent family a key's own name says, or null. */
export function familyOfLabel(label: string): string | null {
  return FAMILIES.find(([pattern]) => pattern.test(label))?.[1] ?? null;
}

/**
 * The agent on a project right now: the newest focus an agent recorded in
 * the last thirty minutes that has not expired. Null otherwise.
 */
export function presenceOf(
  events: readonly RecordEvent[],
  now: Date,
): Presence | null {
  const floor = now.getTime() - PRESENCE_MINUTES * 60_000;
  const current = events
    .filter(
      (event) =>
        event.kind === "focus" &&
        event.actor.kind === "agent" &&
        Date.parse(event.recordedAt) >= floor &&
        Date.parse(event.recordedAt) <= now.getTime() + 60_000 &&
        (event.expiresAt === null ||
          Date.parse(event.expiresAt) > now.getTime()),
    )
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  if (!current || current.actor.kind !== "agent") {
    return null;
  }
  return {
    agent: familyOfLabel(current.actor.label),
    label: current.actor.label,
    focus: current.title,
    at: current.recordedAt,
  };
}
