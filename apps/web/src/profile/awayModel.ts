import type { Handoff } from "@buffalo/schema";

import type { Exchange } from "@/exchanges/contracts";

/**
 * One thing that happened while the owner was not looking, exactly as a record
 * says it. Nothing here is worked out from anything else: each event is one
 * hand-off state or one move, open or answer already stored on a record.
 */
export interface AwayEvent {
  /** Stable across reads, so an open line stays open. */
  readonly id: string;
  /** ISO instant the record gives. */
  readonly at: string;
  /** Who did it: the agent that picked it up, or the person. */
  readonly who: string;
  /** What they did, as a short phrase. */
  readonly what: string;
  /** Where it was reported from: the repository, or the link it came through. */
  readonly source: string;
  /** What the record holds beyond the line. Null when it holds nothing more. */
  readonly detail: string | null;
  /** Where the full record is, when it has an address. */
  readonly href?: string | undefined;
}

export const AWAY_CAP = 12;
/** With no memory of the last look, show the last day. */
export const AWAY_FALLBACK_MS = 24 * 60 * 60 * 1000;
/** However long ago it was, never reach back further than this. */
export const AWAY_REACH_MS = 30 * 24 * 60 * 60 * 1000;

const BRIEF_MAX = 400;

function clip(text: string): string {
  const one = text.trim();
  return one.length > BRIEF_MAX ? `${one.slice(0, BRIEF_MAX - 1)}…` : one;
}

function agentOf(handoff: Handoff): string {
  const name = handoff.claimedBy?.replace(/^cli:/, "").trim();
  return name || "Your assistant";
}

function fromHandoff(handoff: Handoff): AwayEvent[] {
  const events: AwayEvent[] = [];
  const who = agentOf(handoff);
  const source = handoff.repo;
  if (handoff.claimedAt) {
    events.push({
      id: `${handoff.id}:claimed`,
      at: handoff.claimedAt,
      who,
      what: `picked up “${handoff.title}”`,
      source,
      detail: clip(handoff.brief) || null,
    });
  }
  const finishedAt = handoff.result?.finishedAt;
  if (
    finishedAt &&
    (handoff.status === "done" || handoff.status === "failed")
  ) {
    const summary = handoff.result?.summary.trim() ?? "";
    const url = handoff.result?.url;
    events.push({
      id: `${handoff.id}:${handoff.status}`,
      at: finishedAt,
      who,
      what:
        handoff.status === "done"
          ? `finished “${handoff.title}”`
          : `couldn’t finish “${handoff.title}”`,
      source,
      detail: [summary, url].filter(Boolean).join("\n") || null,
      href: url,
    });
  }
  return events;
}

function fromExchange(exchange: Exchange): AwayEvent[] {
  const events: AwayEvent[] = [];
  const who = exchange.with.name;
  const subject = exchange.subject;

  if (exchange.kind === "share") {
    exchange.opens.forEach((at, index) => {
      events.push({
        id: `${exchange.id}:open:${at}:${index}`,
        at,
        who,
        what: `opened ${subject}`,
        source: "the link you sent",
        detail: exchange.note ? `Your line with it: ${exchange.note}` : null,
      });
    });
    if (exchange.wouldUseAt) {
      events.push({
        id: `${exchange.id}:would-use`,
        at: exchange.wouldUseAt,
        who,
        what: `said they would use ${subject}`,
        source: "the link you sent",
        detail: null,
      });
    }
  }

  for (const [index, move] of exchange.moves.entries()) {
    // What the owner did, or recorded on someone's behalf, is not news.
    if (move.by !== "them" || move.via === "owner") {
      continue;
    }
    const id = `${exchange.id}:move:${index}`;
    if (exchange.kind === "answer" && move.did === "received") {
      events.push({
        id,
        at: move.at,
        who,
        what: "asked you a question",
        source: "your ask link",
        detail: subject,
      });
    } else if (exchange.kind === "share" || move.did === "received") {
      continue;
    } else {
      events.push({
        id,
        at: move.at,
        who,
        what: `${move.did} “${subject}”`,
        source: "the link you sent",
        detail: move.note ?? null,
      });
    }
  }
  return events;
}

/** Everything the records say happened, newest first. Not yet cut to a time. */
export function composeAway(
  handoffs: readonly Handoff[],
  exchanges: readonly Exchange[],
): AwayEvent[] {
  return [...handoffs.flatMap(fromHandoff), ...exchanges.flatMap(fromExchange)]
    .filter((event) => Number.isFinite(Date.parse(event.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/**
 * The instant to count from: the last look when one was kept and makes sense,
 * otherwise a day back. Never in the future, never past the reach.
 */
export function awayFrom(stored: string | null, nowMs: number): number {
  const kept = stored?.trim() ? Number(stored) : Number.NaN;
  if (!Number.isFinite(kept) || kept > nowMs) {
    return nowMs - AWAY_FALLBACK_MS;
  }
  return Math.max(kept, nowMs - AWAY_REACH_MS);
}

/** What happened after the instant, newest first, at most a short list. */
export function awaySince(
  events: readonly AwayEvent[],
  sinceMs: number,
): AwayEvent[] {
  return events
    .filter((event) => Date.parse(event.at) > sinceMs)
    .slice(0, AWAY_CAP);
}
