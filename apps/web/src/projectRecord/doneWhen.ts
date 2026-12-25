import {
  checkDataSchema,
  measureDataSchema,
  type Actor,
  type DeliveredLine,
  type DoneWhen,
  type Handoff,
  type RecordEvent,
  type RecordSource,
  SOURCE_KIND_FACTS,
  workDataSchema,
} from "@buffalo/schema";

import { sha256, unread } from "./core";

/**
 * Done when: the evidence that closes a handoff by itself, and the
 * lines a closed one leaves. Pure. The switchboard proposes what a project's
 * attached sources can show (`closersFor`); the asker picks one; a source's
 * own reader writing it closes the handoff (`closeOnEvidence` in handoffs.ts).
 */

/** The check the site reader writes for the site itself (read/write.ts). */
export const SITE_CHECK = "Site answers";
/** The check the site reader writes for a page a handoff waits on. */
export const PAGE_CHECK = "Page answers";

/** The name a page check carries, unique per address so each supersedes only itself. */
export function pageCheckName(url: string): string {
  return `${PAGE_CHECK} ${sha256(url).slice(0, 8)}`;
}

function contains(title: string, match: string | undefined): boolean {
  return !match || title.toLowerCase().includes(match.toLowerCase());
}

/** Whether one event is the evidence a done-when names. Who wrote it is checked by the caller. */
export function evidenceMatches(
  doneWhen: DoneWhen,
  event: RecordEvent,
): boolean {
  if (event.sourceId !== doneWhen.sourceId) {
    return false;
  }
  switch (doneWhen.kind) {
    case "ship":
      return (
        (event.kind === "deploy" || event.kind === "release") &&
        contains(event.title, doneWhen.match)
      );
    case "commit":
      return event.kind === "commit" && contains(event.title, doneWhen.match);
    case "check": {
      const check =
        event.kind === "check"
          ? checkDataSchema.safeParse(event.data).data
          : undefined;
      return (
        check?.name === SITE_CHECK &&
        check.result === "pass" &&
        !check.simulated
      );
    }
    case "measure": {
      const measure =
        event.kind === "measure"
          ? measureDataSchema.safeParse(event.data).data
          : undefined;
      return (
        measure !== undefined &&
        measure.name.toLowerCase() === doneWhen.name.toLowerCase() &&
        measure.value >= doneWhen.atLeast
      );
    }
    case "page": {
      const check =
        event.kind === "check"
          ? checkDataSchema.safeParse(event.data).data
          : undefined;
      return (
        check?.name === pageCheckName(doneWhen.url) &&
        check.result === "pass" &&
        !check.simulated &&
        event.url === doneWhen.url
      );
    }
    case "issue":
    case "merge":
      return (
        event.kind === doneWhen.kind &&
        workDataSchema.safeParse(event.data).data?.number === doneWhen.number
      );
  }
}

/**
 * The done-when in words. With a source's label for the project's own
 * people; without it for someone outside, who never sees its sources.
 */
export function doneWhenWords(doneWhen: DoneWhen, label?: string): string {
  const from = label ? ` read from ${label}` : "";
  const match = (text?: string) =>
    text ? ` whose title contains "${text}"` : "";
  switch (doneWhen.kind) {
    case "ship":
      return `a deploy or release${from}${match(doneWhen.match)}`;
    case "commit":
      return `a commit${from}${match(doneWhen.match)}`;
    case "check":
      return `the site check${label ? ` of ${label}` : ""} passing`;
    case "measure":
      return `${doneWhen.name}${from} reaching ${doneWhen.atLeast}`;
    case "page":
      return `${doneWhen.url} answering`;
    case "issue":
      return `issue #${doneWhen.number}${label ? ` on ${label}` : ""} closing`;
    case "merge":
      return `pull request #${doneWhen.number}${label ? ` on ${label}` : ""} merging`;
  }
}

/**
 * The done-when as someone outside the project reads it: the kind of
 * evidence only, never a source, the text a title must contain, a measure,
 * or an issue's number.
 */
export function outsideDoneWhenWords(doneWhen: DoneWhen): string {
  switch (doneWhen.kind) {
    case "ship":
      return "a deploy or release";
    case "commit":
      return "a commit";
    case "check":
      return "the site check passing";
    case "measure":
      return "a number the project tracks reaching its goal";
    case "page":
      return `${doneWhen.url} answering`;
    case "issue":
      return "an issue closing";
    case "merge":
      return "a pull request merging";
  }
}

/** The newest open issue and pull request a repository's last read saw. */
export interface NewestOpen {
  readonly issue: number | null;
  readonly merge: number | null;
}

/** One way a project can close a handoff by itself, ready to pass as doneWhen. */
export interface Closer {
  readonly doneWhen: DoneWhen;
  readonly words: string;
}

/**
 * What each of a project's attached sources can show, as done-when options.
 * Only sources read by their own reader (confirmed, with an address) count.
 * A measure is offered at its latest value: the asker sets the value that
 * means done. An issue or pull request is offered at the newest open one,
 * by number only: its title is GitHub's text, never ours.
 */
export function closersFor(
  sources: readonly RecordSource[],
  measures: readonly { sourceId: string; name: string; value: number }[],
  newest: ReadonlyMap<string, NewestOpen> = new Map(),
): Closer[] {
  const closers: Closer[] = [];
  const add = (doneWhen: DoneWhen, label: string, words?: string) =>
    closers.push({ doneWhen, words: words ?? doneWhenWords(doneWhen, label) });
  for (const source of sources) {
    if (unread(source)) {
      continue;
    }
    if (source.kind === "repo") {
      add({ kind: "commit", sourceId: source.id }, source.label);
    }
    for (const kind of ["issue", "merge"] as const) {
      const number = newest.get(source.id)?.[kind];
      if (number) {
        const doneWhen = { kind, sourceId: source.id, number };
        add(
          doneWhen,
          source.label,
          `${doneWhenWords(doneWhen, source.label)} (set number for another one)`,
        );
      }
    }
    if (SOURCE_KIND_FACTS[source.kind].ships !== null) {
      add({ kind: "ship", sourceId: source.id }, source.label);
    }
    if (source.kind === "site" && source.url) {
      add({ kind: "check", sourceId: source.id }, source.label);
      add(
        { kind: "page", sourceId: source.id, url: source.url },
        source.label,
        `a page on ${source.label} answering (set url to the page's address on ${hostOf(source.url)})`,
      );
    }
    for (const measure of measures.filter((m) => m.sourceId === source.id)) {
      add(
        {
          kind: "measure",
          sourceId: source.id,
          name: measure.name,
          atLeast: measure.value,
        },
        source.label,
        `${measure.name} read from ${source.label} reaching a value (now ${measure.value}; set atLeast)`,
      );
    }
  }
  return closers;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** A page a done-when waits on must be on the site it names. */
export function pageOnSite(pageUrl: string, siteUrl: string | null): boolean {
  if (!siteUrl) {
    return false;
  }
  const host = (url: string) => hostOf(url).replace(/^www\./u, "");
  return host(pageUrl) === host(siteUrl);
}

/** Who stands behind the finished work, as the lines name them. */
export interface Doer {
  /** The person whose delivered line it is; null for someone with no account here. */
  readonly holderId: string | null;
  readonly agent: { readonly keyId: string; readonly label: string } | null;
  /** "Ana Ruiz", "koda (Bo's agent)", "Sam (outside the team)". */
  readonly name: string;
  readonly outside: boolean;
}

/** How it closed, in the done line's words. */
export function closedLine(
  handoff: Pick<Handoff, "closedBy" | "evidence">,
  closerName: string,
  /** Who did it said it was done, rather than who asked accepting it. */
  byDoer = false,
): string {
  if (handoff.closedBy === "evidence" && handoff.evidence) {
    return `closed by evidence ${handoff.evidence.title}`;
  }
  return handoff.closedBy === "agent" || byDoer
    ? `marked done by ${closerName}`
    : `accepted by ${closerName}`;
}

/**
 * The line a completed handoff leaves on its project's record: "Done: <ask>",
 * attributed to who did it. Its actor is the source whose evidence closed it
 * (so only those count as sourced), or whoever marked it done.
 */
export function doneEvent(input: {
  readonly handoff: Handoff;
  readonly doer: Doer;
  readonly closer: Actor;
  readonly closerName: string;
  readonly byDoer?: boolean;
  readonly now: Date;
}): RecordEvent {
  const { handoff, doer, closer, now } = input;
  const at = now.toISOString();
  const id = sha256(`${handoff.projectId}\ndone\n${handoff.id}`).slice(0, 40);
  const title = `Done: ${handoff.ask}`.slice(0, 280);
  const by = doer.outside ? `Done by ${doer.name}` : `By ${doer.name}`;
  const body =
    `${by}; ${closedLine(handoff, input.closerName, input.byDoer)}.`.slice(
      0,
      4000,
    );
  const evidence = handoff.closedBy === "evidence" ? handoff.evidence : null;
  return {
    id,
    projectId: handoff.projectId,
    kind: "done",
    title,
    body,
    at,
    recordedAt: at,
    actor: closer,
    // Never the account of someone outside: the project's people read this.
    holderId: doer.outside ? null : doer.holderId,
    sourceId: evidence?.sourceId ?? null,
    url: evidence?.url ?? handoff.artifacts[0]?.url ?? null,
    data: {
      handoffId: handoff.id,
      closedBy: handoff.closedBy ?? "person",
      outside: doer.outside,
    },
    contentHash: sha256(`done\n${handoff.id}\n${title}\n${body}`),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

/** The doer's own line: what was asked, where, when, closed by what. Null with no account. */
export function deliveredLine(input: {
  readonly handoff: Handoff;
  readonly doer: Doer;
  readonly projectName: string;
  readonly askedBy: string;
}): DeliveredLine | null {
  const { handoff, doer } = input;
  if (!doer.holderId || handoff.state !== "completed" || !handoff.closedBy) {
    return null;
  }
  return {
    id: deliveredId(doer.holderId, handoff.id),
    holderId: doer.holderId,
    agent: doer.agent,
    handoffId: handoff.id,
    // Someone outside the project never learns more of it than the ask.
    projectId: doer.outside ? null : handoff.projectId,
    projectName: doer.outside ? null : input.projectName,
    ask: handoff.ask,
    askedBy: input.askedBy.slice(0, 120),
    askedAt: handoff.createdAt,
    closedAt: handoff.updatedAt,
    closedBy: handoff.closedBy,
    evidence:
      !doer.outside && handoff.closedBy === "evidence" && handoff.evidence
        ? { title: handoff.evidence.title, url: handoff.evidence.url }
        : null,
    outside: doer.outside,
  };
}

export function deliveredId(holderId: string, handoffId: string): string {
  return `d${sha256(`delivered\n${holderId}\n${handoffId}`).slice(0, 39)}`;
}
