// The words the profile uses for an Exchange. Pure: what is the owner's to do
// becomes a question; what waits on the other side becomes a line.

import type { PendingQuestion, SideNote, Tone } from "./contracts";

import type { Exchange, MoveKind } from "@/exchanges/contracts";
import { isClosed, isOverdue, money, payDue } from "@/exchanges/core";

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
  return money(exchange.terms?.amountCents ?? 0);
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
  share: "project",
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
  if (exchange.kind === "share") {
    const seen = exchange.seenAt;
    const fresh = exchange.opens.filter(
      (open) => seen === null || open >= seen,
    ).length;
    const unseen = (at: string | undefined) =>
      at !== undefined && (seen === null || at >= seen);
    // What a reader said outranks that they looked.
    if (unseen(exchange.wouldUseAt)) {
      return {
        id: `exchange:${exchange.id}:would-use`,
        question: `${who} would use ${subject}.`,
        context: `${who} · said so from your link`,
        yes: "Got it",
        no: "Later",
        onYes: { kind: "seen", exchangeId: exchange.id },
      };
    }
    if (exchange.passedOnBy && seen === null && fresh === 0) {
      return {
        id: `exchange:${exchange.id}:passed-on`,
        question: `${exchange.passedOnBy} passed ${subject} on to ${who}.`,
        context: `${who} · through ${exchange.passedOnBy}`,
        yes: "Got it",
        no: "Later",
        onYes: { kind: "seen", exchangeId: exchange.id },
      };
    }
    return fresh > 0
      ? {
          id: `exchange:${exchange.id}:opens:${exchange.opens.length}`,
          question: `${who} opened ${subject}${exchange.opens.length > 1 ? ` ${exchange.opens.length} times` : ""}.`,
          context: `${who} · sent ${DAY.format(new Date(exchange.createdAt))}`,
          yes: "Got it",
          no: "Later",
          onYes: { kind: "seen", exchangeId: exchange.id },
        }
      : null;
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
  if (exchange.kind === "share") {
    return {
      label: `${who} · sent ${DAY.format(new Date(exchange.createdAt))}`,
      statement: exchange.subject,
      detail:
        exchange.opens.length === 0
          ? "Not opened yet."
          : `Opened ${exchange.opens.length}×.`,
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

/** What a project row is waiting on, said as the wait, with when in the meta. */
export function exchangeNext(
  exchange: Exchange,
  nowMs: number,
): { readonly text: string; readonly meta: string } {
  const who = exchange.with.name;
  const latest = exchange.moves.at(-1);
  const due = payDue(exchange);
  if (latest?.did === "delivered" && due) {
    return {
      text: `Waiting on ${who} to pay`,
      meta: `due ${DAY.format(new Date(due))}`,
    };
  }
  const days = daysSince(exchange.updatedAt, nowMs);
  const since = days === 0 ? "since today" : plural(days, "day");
  if (exchange.kind === "share") {
    return exchange.opens.length === 0
      ? {
          text: `Waiting on ${who} to open it`,
          meta: `sent ${DAY.format(new Date(exchange.createdAt))}`,
        }
      : {
          text:
            exchange.opens.length === 1
              ? `${who} opened it`
              : `${who} opened it ${exchange.opens.length} times`,
          meta: `sent ${DAY.format(new Date(exchange.createdAt))}`,
        };
  }
  return {
    text:
      exchange.kind === "agreement"
        ? `Waiting on ${who} to sign`
        : exchange.kind === "application"
          ? `Waiting to hear from ${who}`
          : `Waiting on ${who} to answer`,
    meta: since,
  };
}

/**
 * Delivered work the owner may mark paid before it is late. The other side
 * can say so from their link, but may never come back to; once it is late the
 * ordinary question asks instead.
 */
export function paidQuestion(
  exchange: Exchange,
  nowMs: number,
): PendingQuestion | null {
  const latest = exchange.moves.at(-1);
  if (
    exchange.kind !== "agreement" ||
    latest?.did !== "delivered" ||
    isOverdue(exchange, nowMs)
  ) {
    return null;
  }
  const who = exchange.with.name;
  return {
    id: `exchange:${exchange.id}:paid`,
    question: `Has ${who} paid ${dollars(exchange)}?`,
    context: `${who} · ${exchange.subject.replace(/\.$/, "")}`,
    yes: "Mark paid",
    no: "Not yet",
    onYes: { kind: "move", exchangeId: exchange.id, did: "paid" },
  };
}

const AGREEMENT_STATE: Partial<
  Record<
    MoveKind,
    { readonly word: string; readonly tone: Tone; readonly verb: string }
  >
> = {
  drafted: { word: "Draft", tone: "quiet", verb: "drafted" },
  sent: { word: "Not signed", tone: "waiting", verb: "sent" },
  signed: { word: "Signed", tone: "yours", verb: "signed" },
  delivered: { word: "Delivered", tone: "waiting", verb: "delivered" },
  paid: { word: "Paid", tone: "good", verb: "paid" },
  declined: { word: "Declined", tone: "quiet", verb: "declined" },
  withdrawn: { word: "Withdrawn", tone: "quiet", verb: "withdrawn" },
  expired: { word: "Expired", tone: "quiet", verb: "closed" },
};

/** Where an agreement stands as one coloured word, and the amount and day behind it. */
export function agreementNote(
  exchange: Exchange,
  nowMs: number,
): { state: { word: string; tone: Tone }; detail: string } {
  const latest = exchange.moves.at(-1);
  const due = payDue(exchange);
  const standing = latest ? AGREEMENT_STATE[latest.did] : undefined;
  const late = isOverdue(exchange, nowMs);
  const when =
    latest?.did === "delivered" && due
      ? `${late ? "was due" : "due"} ${DAY.format(new Date(due))}`
      : latest
        ? `${standing?.verb ?? latest.did} ${DAY.format(new Date(latest.at))}`
        : "";
  return {
    state: late
      ? { word: "Late.", tone: "bad" }
      : {
          word: standing?.word ?? "Not signed",
          tone: standing?.tone ?? "quiet",
        },
    detail: `Agreement · ${dollars(exchange)} · ${when}`,
  };
}
