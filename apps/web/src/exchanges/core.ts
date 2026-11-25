import type {
  Exchange,
  IncomingQuestion,
  ExchangeKind,
  LinkView,
  Move,
  MoveKind,
  Mover,
  MoveVia,
  OpenExchange,
  Turn,
} from "./contracts";

import { BuildConflict } from "@/lib/operationErrors";

/**
 * The rules of an Exchange. Pure and client-safe: given the moves so far, what
 * may happen next, whose move it is, and when it is over.
 */

/** Refused by the rules. Its message is safe to show the person who tried. */
export class ExchangeRuleError extends BuildConflict {}

type Step = readonly [did: MoveKind, by: Mover];
type Rules = Partial<Record<MoveKind | "start", readonly Step[]>>;

const OUTBOUND_START: readonly Step[] = [
  ["drafted", "you"],
  ["sent", "you"],
];
const FROM_DRAFT: readonly Step[] = [
  ["sent", "you"],
  ["withdrawn", "you"],
];
const AWAITING_REPLY: readonly Step[] = [
  ["answered", "them"],
  ["declined", "them"],
  ["withdrawn", "you"],
  ["expired", "buffalo"],
];

/** What may follow each move, per kind. A move with no entry ends the exchange. */
const RULES: Record<ExchangeKind, Rules> = {
  question: {
    start: OUTBOUND_START,
    drafted: FROM_DRAFT,
    sent: AWAITING_REPLY,
  },
  application: {
    start: OUTBOUND_START,
    drafted: FROM_DRAFT,
    sent: AWAITING_REPLY,
  },
  answer: {
    start: [["received", "them"]],
    received: [
      ["answered", "you"],
      ["declined", "you"],
      ["expired", "buffalo"],
    ],
  },
  agreement: {
    start: OUTBOUND_START,
    drafted: FROM_DRAFT,
    sent: [
      ["signed", "them"],
      ["declined", "them"],
      ["withdrawn", "you"],
      ["expired", "buffalo"],
    ],
    signed: [
      ["delivered", "you"],
      ["withdrawn", "you"],
    ],
    delivered: [["paid", "them"]],
  },
  // A shared project stays out until the sender takes it back. Being opened
  // is not a move: it is counted, and can happen any number of times.
  share: {
    start: [["sent", "you"]],
    sent: [
      ["withdrawn", "you"],
      ["expired", "buffalo"],
    ],
  },
};

/**
 * Moves by the other side that the owner may record on their behalf, because
 * the other side has no link to act through (an employer's reply to an
 * application) or may simply not return to it (a payment).
 */
const OWNER_RECORDS: Record<ExchangeKind, readonly MoveKind[]> = {
  question: ["answered", "declined"],
  application: ["answered", "declined"],
  answer: [],
  agreement: ["paid"],
  share: [],
};

/** Moves the other side makes from the link. An application has no link. */
const LINK_MAKES: Record<ExchangeKind, readonly MoveKind[]> = {
  question: ["answered", "declined"],
  application: [],
  answer: [],
  agreement: ["signed", "declined", "paid"],
  share: [],
};

function last(exchange: Pick<Exchange, "moves">): Move {
  const move = exchange.moves.at(-1);
  if (!move) {
    throw new ExchangeRuleError("An exchange always has a first move.");
  }
  return move;
}

function following(
  exchange: Pick<Exchange, "kind" | "moves">,
): readonly Step[] {
  return RULES[exchange.kind][last(exchange).did] ?? [];
}

export function isClosed(exchange: Pick<Exchange, "kind" | "moves">): boolean {
  return following(exchange).length === 0;
}

/** The moves this actor may make now. */
export function movesFor(
  exchange: Pick<Exchange, "kind" | "moves">,
  actor: "owner" | "link",
): MoveKind[] {
  return following(exchange)
    .filter(([did, by]) =>
      actor === "owner"
        ? by === "you" || OWNER_RECORDS[exchange.kind].includes(did)
        : by === "them" && LINK_MAKES[exchange.kind].includes(did),
    )
    .map(([did]) => did);
}

/**
 * Whose move it is. A closed exchange is nobody's, except that an ending the
 * other side wrote stays the owner's until they have seen it. Unpaid work past
 * its date is the owner's to chase.
 */
export function turn(
  exchange: Pick<Exchange, "kind" | "moves" | "seenAt" | "terms" | "opens"> &
    Partial<Pick<Exchange, "wouldUseAt" | "passedOnBy">>,
  nowMs: number,
): Turn {
  const latest = last(exchange);
  const steps = following(exchange);
  if (exchange.kind === "share") {
    if (steps.length === 0) {
      return "nobody";
    }
    // Anything the sender hasn't seen is news: an open, the reader saying
    // they would use it, or a reader having passed it on to this person.
    const { seenAt } = exchange;
    const unseen = (at: string | undefined) =>
      at !== undefined && (seenAt === null || seenAt <= at);
    return unseen(exchange.opens?.at(-1)) ||
      unseen(exchange.wouldUseAt) ||
      (exchange.passedOnBy !== undefined && seenAt === null)
      ? "yours"
      : "theirs";
  }
  if (isOverdue(exchange, nowMs)) {
    return "yours";
  }
  if (steps.length === 0) {
    const unseen =
      latest.by !== "you" &&
      // Equal instants count as unseen: the owner looked no later than the move.
      (exchange.seenAt === null || exchange.seenAt <= latest.at);
    return unseen ? "yours" : "nobody";
  }
  return steps.some(([, by]) => by === "them") &&
    !steps.some(([did, by]) => by === "you" && did !== "withdrawn")
    ? "theirs"
    : "yours";
}

/**
 * When payment is due: the fixed date if the agreement names one, otherwise
 * the delivery date plus the agreed days.
 */
export function payDue(
  exchange: Pick<Exchange, "terms" | "moves">,
): string | null {
  if (!exchange.terms) {
    return null;
  }
  if (exchange.terms.payBy) {
    return `${exchange.terms.payBy}T23:59:59.000Z`;
  }
  const delivered = exchange.moves.find((move) => move.did === "delivered");
  if (!delivered) {
    return null;
  }
  const due = new Date(delivered.at);
  due.setUTCDate(due.getUTCDate() + exchange.terms.payWithinDays);
  return due.toISOString();
}

/** Whole cents as dollars. Cents show only when there are some, so no amount is rounded. */
export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

/** The contents New York's GBL §1412(2) lists for a freelance contract. */
export const LISTED_CONTENTS = [
  "both names and mailing addresses",
  "each service and its value",
  "the rate and how it is paid",
  "when payment is due",
  "the day to send the list of completed work",
] as const;

/** Which of the listed contents this agreement states, and which it doesn't. */
export function listedContents(exchange: Pick<Exchange, "terms" | "moves">): {
  stated: string[];
  missing: string[];
} {
  const terms = exchange.terms;
  const signed = exchange.moves.find((move) => move.did === "signed");
  const has = [
    // The hiring party's address arrives with their signature.
    Boolean(terms?.workerAddress) &&
      (signed === undefined || Boolean(signed.address)),
    Boolean(terms?.services?.length),
    Boolean(terms?.rate),
    Boolean(terms),
    Boolean(terms?.submitBy),
  ];
  return {
    stated: LISTED_CONTENTS.filter((_, index) => has[index]),
    missing: LISTED_CONTENTS.filter((_, index) => !has[index]),
  };
}

/** Delivered, unpaid, and past the agreed date. */
export function isOverdue(
  exchange: Pick<Exchange, "kind" | "terms" | "moves">,
  nowMs: number,
): boolean {
  const due = payDue(exchange);
  return (
    due !== null &&
    last(exchange).did === "delivered" &&
    Date.parse(due) < nowMs
  );
}

export function openExchange(
  input: OpenExchange,
  id: string,
  now: Date,
): Exchange {
  const at = now.toISOString();
  return {
    id,
    kind: input.kind,
    subject: input.subject,
    with: input.with,
    about: input.about,
    terms: input.terms,
    note: input.note,
    opens: [],
    moves: [
      { at, by: "you", did: input.sent ? "sent" : "drafted", via: "owner" },
    ],
    seenAt: at,
    createdAt: at,
    updatedAt: at,
  };
}

/** Opens closer together than this count as one visit. */
const SAME_VISIT_MS = 30 * 60_000;

/**
 * Count one open of a shared project. Returns the exchange unchanged when it
 * isn't a live share, or when the last open was moments ago.
 */
export function recordOpen(exchange: Exchange, now: Date): Exchange {
  if (exchange.kind !== "share" || isClosed(exchange)) {
    return exchange;
  }
  const lastOpen = exchange.opens.at(-1);
  if (lastOpen && now.getTime() - Date.parse(lastOpen) < SAME_VISIT_MS) {
    return exchange;
  }
  const at = now.toISOString();
  return {
    ...exchange,
    opens: [...exchange.opens, at].slice(-400),
    updatedAt: at,
  };
}

/** How many times one reader may pass a project on. */
export const PASS_ON_LIMIT = 8;

/** A reader passes a shared project to someone else, under the sender's name. */
export function passOn(
  from: Exchange,
  to: string,
  id: string,
  now: Date,
): Exchange {
  const at = now.toISOString();
  return {
    id,
    kind: "share",
    subject: from.subject,
    with: { kind: "person", name: to },
    about: from.about,
    note: from.note,
    passedOnBy: from.with.name,
    opens: [],
    moves: [{ at, by: "you", did: "sent", via: "link" }],
    // The owner has not seen that it went further: that is the news.
    seenAt: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** A question arrives for a person. It is theirs to answer or decline. */
export function receiveQuestion(
  input: IncomingQuestion,
  id: string,
  now: Date,
  about?: Exchange["about"],
): Exchange {
  const at = now.toISOString();
  return {
    id,
    kind: "answer",
    subject: input.question,
    with: { kind: "person", name: input.from },
    about,
    moves: [{ at, by: "them", did: "received", via: "link" }],
    opens: [],
    seenAt: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** Add one move, or refuse it. The actor decides who is recorded as moving. */
export function applyMove(
  exchange: Exchange,
  input: {
    did: MoveKind;
    note?: string | undefined;
    address?: string | undefined;
  },
  actor: "owner" | "link" | "system",
  now: Date,
): Exchange {
  const step = following(exchange).find(([did]) => did === input.did);
  const allowed =
    actor === "system"
      ? step?.[1] === "buffalo"
      : movesFor(exchange, actor).includes(input.did);
  if (!step || !allowed) {
    throw new ExchangeRuleError(
      isClosed(exchange)
        ? "This is already closed."
        : "That can't happen at this point.",
    );
  }
  const at = now.toISOString();
  const via: MoveVia = actor;
  const move: Move = {
    at,
    by: step[1],
    did: input.did,
    via,
    note: input.note,
    // Only a signature carries an address.
    address: input.did === "signed" ? input.address : undefined,
  };
  return {
    ...exchange,
    moves: [...exchange.moves, move],
    // The owner's own move means they have seen everything before it.
    seenAt: actor === "owner" ? at : exchange.seenAt,
    updatedAt: at,
  };
}

/** How a shared project stopped being open, or null while it is. */
function endedShare(
  exchange: Pick<Exchange, "kind" | "moves">,
): LinkView["ended"] {
  if (!isClosed(exchange)) {
    return null;
  }
  return last(exchange).did === "withdrawn" ? "withdrawn" : "expired";
}

/** What the other side is shown. It never carries the owner's other work. */
export function linkView(exchange: Exchange, from: string): LinkView {
  // A project the sender stopped sharing shows nothing of itself: not its
  // name, their line with it, or when it was sent.
  const ended = exchange.kind === "share" ? endedShare(exchange) : null;
  return {
    from,
    kind: exchange.kind,
    subject: ended ? "" : exchange.subject,
    to: exchange.with.name,
    terms: exchange.terms,
    moves: exchange.moves
      .filter((move) => move.did !== "drafted" && !ended)
      .map(({ at, by, did, note, address }) => ({
        at,
        by,
        did,
        note,
        address,
      })),
    can: movesFor(exchange, "link").filter(
      (did): did is LinkView["can"][number] =>
        did === "answered" ||
        did === "signed" ||
        did === "paid" ||
        did === "declined",
    ),
    payDue: payDue(exchange),
    note: ended ? undefined : exchange.note,
    project: null,
    canAsk: exchange.kind === "share" && !isClosed(exchange),
    canPassOn: false,
    saidWouldUse: exchange.wouldUseAt !== undefined,
    ended,
    asked: ended
      ? []
      : (exchange.asked ?? []).map(({ question, at, token }) => ({
          question,
          at,
          path: `/x/${token}`,
        })),
    // New York's freelance list is about work; a sale of goods has none.
    contents:
      exchange.kind === "agreement" && exchange.terms?.for !== "goods"
        ? listedContents(exchange)
        : null,
  };
}
