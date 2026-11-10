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
  ask: { start: OUTBOUND_START, drafted: FROM_DRAFT, sent: AWAITING_REPLY },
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
};

/**
 * Moves by the other side that the owner may record on their behalf, because
 * the other side has no link to act through (an employer's reply to an
 * application) or may simply not return to it (a payment).
 */
const OWNER_RECORDS: Record<ExchangeKind, readonly MoveKind[]> = {
  ask: ["answered", "declined"],
  application: ["answered", "declined"],
  answer: [],
  agreement: ["paid"],
};

/** Moves the other side makes from the link. An application has no link. */
const LINK_MAKES: Record<ExchangeKind, readonly MoveKind[]> = {
  ask: ["answered", "declined"],
  application: [],
  answer: [],
  agreement: ["signed", "declined", "paid"],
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
  exchange: Pick<Exchange, "kind" | "moves" | "seenAt" | "terms">,
  nowMs: number,
): Turn {
  const latest = last(exchange);
  const steps = following(exchange);
  if (isOverdue(exchange, nowMs)) {
    return "yours";
  }
  if (steps.length === 0) {
    const unseen =
      latest.by !== "you" &&
      (exchange.seenAt === null || exchange.seenAt < latest.at);
    return unseen ? "yours" : "nobody";
  }
  return steps.some(([, by]) => by === "them") &&
    !steps.some(([did, by]) => by === "you" && did !== "withdrawn")
    ? "theirs"
    : "yours";
}

/** When payment is due: the delivery date plus the agreed days. */
export function payDue(
  exchange: Pick<Exchange, "terms" | "moves">,
): string | null {
  const delivered = exchange.moves.find((move) => move.did === "delivered");
  if (!delivered || !exchange.terms) {
    return null;
  }
  const due = new Date(delivered.at);
  due.setUTCDate(due.getUTCDate() + exchange.terms.payWithinDays);
  return due.toISOString();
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
    moves: [
      { at, by: "you", did: input.sent ? "sent" : "drafted", via: "owner" },
    ],
    seenAt: at,
    createdAt: at,
    updatedAt: at,
  };
}

/** A question arrives for a person. It is theirs to answer or decline. */
export function receiveQuestion(
  input: IncomingQuestion,
  id: string,
  now: Date,
): Exchange {
  const at = now.toISOString();
  return {
    id,
    kind: "answer",
    subject: input.question,
    with: { kind: "person", name: input.from },
    moves: [{ at, by: "them", did: "received", via: "link" }],
    seenAt: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** Add one move, or refuse it. The actor decides who is recorded as moving. */
export function applyMove(
  exchange: Exchange,
  input: { did: MoveKind; note?: string | undefined },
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
  const move: Move = { at, by: step[1], did: input.did, via, note: input.note };
  return {
    ...exchange,
    moves: [...exchange.moves, move],
    // The owner's own move means they have seen everything before it.
    seenAt: actor === "owner" ? at : exchange.seenAt,
    updatedAt: at,
  };
}

/** What the other side is shown. It never carries the owner's other work. */
export function linkView(exchange: Exchange, from: string): LinkView {
  return {
    from,
    kind: exchange.kind,
    subject: exchange.subject,
    to: exchange.with.name,
    terms: exchange.terms,
    moves: exchange.moves
      .filter((move) => move.did !== "drafted")
      .map(({ at, by, did, note }) => ({ at, by, did, note })),
    can: movesFor(exchange, "link").filter(
      (did): did is LinkView["can"][number] =>
        did === "answered" ||
        did === "signed" ||
        did === "paid" ||
        did === "declined",
    ),
    payDue: payDue(exchange),
  };
}

const TURN_ORDER: Record<Turn, number> = { yours: 0, theirs: 1, nobody: 2 };

/** Yours first, then theirs, then closed; the most recent move first in each. */
export function byTurn(
  exchanges: readonly Exchange[],
  nowMs: number,
): Exchange[] {
  return [...exchanges].sort(
    (a, b) =>
      TURN_ORDER[turn(a, nowMs)] - TURN_ORDER[turn(b, nowMs)] ||
      b.updatedAt.localeCompare(a.updatedAt),
  );
}
