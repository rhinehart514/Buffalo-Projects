import {
  handoffStateWords,
  type Actor,
  type HandoffMove,
  type HandoffPartyView,
  type HandoffState,
  type HandoffView,
} from "@buffalo/schema";
import { useEffect } from "react";

import type { TelemetryTone } from "@/components/ui/StatusWord";
import type { People } from "@/projectRecord/contracts";
import { ruleWords } from "@/projectRecord/handoffRules";
import { DAY_MS } from "@/time/duration";

/*
 * How a handoff reads to the people on its project: who each side is, whose
 * move it is, and what closed it. Shared by the handoff's own page and the
 * project's list, so both say it the same way.
 */

/** The job a move made from a private link is recorded under (handoffs.ts). */
const OUTSIDE_JOB = "outside";

export const SHORT_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/** The light beside each state. */
export const HANDOFF_TONE: Readonly<Record<HandoffState, TelemetryTone>> = {
  submitted: "queued",
  working: "building",
  "input-required": "building",
  completed: "done",
  failed: "failed",
  canceled: "idle",
};

/** When something on a handoff happened, on the reader's own clock. */
export const HANDOFF_WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function partyName(party: HandoffPartyView, people: People): string {
  if (party.kind === "outside") {
    return party.handle ? `@${party.handle}` : party.name;
  }
  if (party.kind === "person") {
    return people[party.id]?.name ?? "Someone";
  }
  return party.label;
}

/** A second word for a party: whose agent, or how it was reached. */
export function partyNote(party: HandoffPartyView, people: People): string {
  if (party.kind === "outside") {
    return party.handle ? "outside the project" : "by private link";
  }
  if (party.kind === "agent") {
    return `${people[party.holderId]?.name ?? "someone"}’s agent`;
  }
  return "";
}

export function actorName(actor: Actor, people: People): string {
  if (actor.kind === "person") {
    return people[actor.id]?.name ?? "Someone";
  }
  if (actor.kind === "agent") {
    return actor.label;
  }
  if (actor.kind === "source") {
    return "A source";
  }
  return actor.job === OUTSIDE_JOB ? "Outside" : "Buffalo Projects";
}

/** Whole days since an ISO time, never negative. */
export function daysSince(at: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(at)) / DAY_MS));
}

export function waitedWords(days: number): string {
  if (days === 0) {
    return "today";
  }
  return days === 1 ? "1 day" : `${days} days`;
}

type Readable = Pick<
  HandoffView,
  | "state"
  | "from"
  | "to"
  | "closedBy"
  | "evidence"
  | "history"
  | "updatedAt"
  | "checkIn"
> & { readonly turn: "yours" | "theirs" | "a-person" | "done" };

/** Whose move it is, in two words: "Your move", "Sam’s move", "Done". */
export function whoseMove(handoff: Readable, people: People): string {
  if (handoff.turn === "done") {
    return handoff.state === "completed"
      ? "Done"
      : handoff.checkIn?.accepted === false
        ? handoffStateWords(handoff)
        : handoff.state === "failed"
          ? "Declined"
          : "Canceled";
  }
  if (handoff.turn === "yours") {
    return "Your move";
  }
  // A question or an approval waits on who asked; the rest on who has it.
  const holder = handoff.state === "input-required" ? handoff.from : handoff.to;
  return `${partyName(holder, people)}’s move`;
}

/** What closed a finished handoff: a source's evidence, or someone's word. */
export type Closed =
  | {
      readonly by: "evidence";
      readonly title: string;
      readonly url: string | null;
      readonly at: string;
    }
  | {
      readonly by: "word";
      /** "Accepted by" when who asked closed it; "Marked done by" otherwise. */
      readonly verb: string;
      readonly who: string;
      readonly at: string;
    };

function lastDone(history: readonly HandoffMove[]): HandoffMove | undefined {
  return [...history].reverse().find((move) => move.state === "completed");
}

export function closedOf(handoff: Readable, people: People): Closed | null {
  if (handoff.state !== "completed") {
    return null;
  }
  if (handoff.closedBy === "evidence" && handoff.evidence) {
    return {
      by: "evidence",
      title: handoff.evidence.title,
      url: handoff.evidence.url,
      at: handoff.evidence.at,
    };
  }
  const move = lastDone(handoff.history);
  const outside = move?.by.kind === "system" && move.by.job === OUTSIDE_JOB;
  const who = move
    ? outside
      ? partyName(handoff.to, people)
      : actorName(move.by, people)
    : "Someone";
  const mover = move?.by.kind === "person" ? move.by.id : null;
  // Your own next step is yours to finish: nobody accepts it.
  const asker =
    mover !== null &&
    handoff.from.kind === "person" &&
    mover === handoff.from.id &&
    !(handoff.to.kind === "person" && mover === handoff.to.id);
  return {
    by: "word",
    verb: asker ? "Accepted by" : "Marked done by",
    who,
    at: move?.at ?? handoff.updatedAt,
  };
}

/**
 * What a move says under "Every move": a source's closing move shows the
 * evidence it closed on (its title, linked), never the event's raw words;
 * the move a rule opened with says nothing the rule line doesn't.
 */
export function moveNote(
  move: HandoffMove,
  handoff: Pick<HandoffView, "closedBy" | "evidence" | "rule">,
):
  | {
      readonly kind: "evidence";
      readonly title: string;
      readonly url: string | null;
    }
  | { readonly kind: "words"; readonly words: string }
  | null {
  if (
    move.state === "completed" &&
    move.by.kind === "source" &&
    handoff.closedBy === "evidence" &&
    handoff.evidence
  ) {
    return {
      kind: "evidence",
      title: handoff.evidence.title,
      url: handoff.evidence.url,
    };
  }
  if (
    handoff.rule &&
    move.by.kind === "system" &&
    move.by.job === `rule:${handoff.rule.id}`
  ) {
    return null;
  }
  return move.message ? { kind: "words", words: move.message } : null;
}

/**
 * "Opened by the “when a site check fails” rule", for an ask no person made.
 * Insiders only: the outside view carries no rule.
 */
export function ruleLine(handoff: Pick<HandoffView, "rule">): string | null {
  if (!handoff.rule) {
    return null;
  }
  const name = ruleWords(handoff.rule.id).name;
  return `Opened by the “${name.charAt(0).toLowerCase()}${name.slice(1)}” rule`;
}

/** A done-when as people on the project read it: no instructions for agents. */
export function doneWhenShort(words: string): string {
  return words.replace(/\s*\([^)]*\)$/u, "").replace(/https?:\/\//gu, "");
}

export function capital(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** How often an open handoff that closes on evidence is read again. */
export const READ_AGAIN_MS = 15_000;

/**
 * Evidence closes handoffs while a page is open or away: read again when the
 * page comes back into view (as Needs you does) and, while `polling`, every
 * READ_AGAIN_MS the page is visible (as Projects does). No realtime channel.
 */
export function useReadWhileOpen(
  read: () => Promise<void> | void,
  polling: boolean,
): void {
  useEffect(() => {
    const visible = () => document.visibilityState === "visible";
    const onVisible = () => {
      if (visible()) {
        void read();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = polling ? window.setInterval(onVisible, READ_AGAIN_MS) : null;
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [read, polling]);
}
