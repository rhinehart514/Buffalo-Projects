// The words Home uses for an Exchange. Pure: what is the owner's to do becomes
// a question on the raised plate; what waits on the other side becomes a line.

import type { PendingQuestion, SideNote } from "./contracts";

import type { Exchange } from "@/exchanges/contracts";
import { isClosed, isOverdue, payDue, turn } from "@/exchanges/core";

const DAY_MS = 86_400_000;

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

function plural(count: number, one: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : `${one}s`}`;
}

function dollars(exchange: Exchange): string {
  const cents = exchange.terms?.amountCents ?? 0;
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function daysSince(iso: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - Date.parse(iso)) / DAY_MS));
}

function waited(exchange: Exchange, nowMs: number): string {
  const days = daysSince(exchange.updatedAt, nowMs);
  return days === 0 ? "since today" : `for ${plural(days, "day")}`;
}

const KIND_WORD: Record<Exchange["kind"], string> = {
  ask: "question",
  answer: "question",
  application: "application",
  agreement: "agreement",
};

/** The one thing an exchange needs from its owner now, as a yes-or-not-yet. */
export function exchangeQuestion(
  exchange: Exchange,
  nowMs: number,
): PendingQuestion | null {
  const who = exchange.with.name;
  const latest = exchange.moves.at(-1);
  const subject = exchange.subject.replace(/\.$/, "");
  const id = `exchange:${exchange.id}:${latest?.did ?? ""}`;
  const context = `${who} · ${subject}`;
  if (!latest) {
    return null;
  }
  if (isClosed(exchange)) {
    const said = latest.note ? `: ${latest.note}` : ".";
    const news: Partial<Record<typeof latest.did, string>> = {
      answered: `${who} answered${said}`,
      declined: `${who} said no${said}`,
      paid: `${who} confirmed they paid ${dollars(exchange)}.`,
      expired: `No answer from ${who}. This one has closed.`,
    };
    const text = news[latest.did];
    return text
      ? {
          id,
          question: text,
          context,
          yes: "Got it",
          no: "Later",
          onYes: { kind: "seen", exchangeId: exchange.id },
        }
      : null;
  }
  if (latest.did === "received") {
    return {
      id,
      question: `${who} asks: ${exchange.subject}`,
      context: "They see only what you write back.",
      yes: "Send answer",
      no: "Later",
      onYes: { kind: "reply", exchangeId: exchange.id },
    };
  }
  if (latest.did === "drafted") {
    return {
      id,
      question: `Send your ${KIND_WORD[exchange.kind]} to ${who}?`,
      context,
      yes: "Send it",
      no: "Not yet",
      onYes: { kind: "move", exchangeId: exchange.id, did: "sent" },
    };
  }
  if (latest.did === "signed") {
    return {
      id,
      question: `${who} signed. Is ${subject} delivered?`,
      context: exchange.terms?.payBy
        ? `${dollars(exchange)} · due ${DAY.format(new Date(`${exchange.terms.payBy}T12:00:00Z`))}`
        : `${dollars(exchange)} · due ${plural(exchange.terms?.payWithinDays ?? 30, "day")} after delivery`,
      yes: "It’s delivered",
      no: "Not yet",
      onYes: { kind: "move", exchangeId: exchange.id, did: "delivered" },
    };
  }
  if (isOverdue(exchange, nowMs)) {
    const due = payDue(exchange) ?? exchange.updatedAt;
    return {
      id,
      question: `${who} is ${plural(Math.max(1, daysSince(due, nowMs)), "day")} late paying ${dollars(exchange)}. Has it arrived?`,
      context,
      yes: "It’s paid",
      no: "Not yet",
      onYes: { kind: "move", exchangeId: exchange.id, did: "paid" },
    };
  }
  return null;
}

/** What is waiting on the other side, in one line each. */
export function exchangeWaiting(exchange: Exchange, nowMs: number): SideNote {
  const who = exchange.with.name;
  const latest = exchange.moves.at(-1);
  const due = payDue(exchange);
  if (latest?.did === "delivered" && due) {
    return {
      label: `${who} · pays by ${DAY.format(new Date(due))}`,
      statement: exchange.subject,
      figure: dollars(exchange),
    };
  }
  return {
    label: `${who} · waiting ${waited(exchange, nowMs)}`,
    statement: exchange.subject,
    figure: exchange.terms ? dollars(exchange) : undefined,
    detail:
      exchange.kind === "agreement"
        ? "Not signed yet."
        : exchange.kind === "application"
          ? "No word yet."
          : "Not answered yet.",
  };
}

export interface Between {
  readonly questions: readonly PendingQuestion[];
  readonly waiting: readonly SideNote[];
}

/** Split a person's exchanges by whose move it is. Closed, seen ones drop out. */
export function composeBetween(
  exchanges: readonly Exchange[],
  nowMs: number,
): Between {
  const questions: PendingQuestion[] = [];
  const waitingOn: SideNote[] = [];
  for (const exchange of exchanges) {
    const whose = turn(exchange, nowMs);
    if (whose === "theirs") {
      waitingOn.push(exchangeWaiting(exchange, nowMs));
    } else if (whose === "yours") {
      const asked = exchangeQuestion(exchange, nowMs);
      if (asked) {
        questions.push(asked);
      }
    }
  }
  return { questions, waiting: waitingOn };
}
