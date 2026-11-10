import type { Exchange, Move } from "./contracts";

import type { Statement } from "@/record/statements";

/**
 * What a finished Exchange leaves on the Record. Only endings the other side
 * took part in become facts: an answer they gave, work they signed for, work
 * they paid for. Applications stay private and say nothing.
 *
 * Who stands behind a fact follows how the move reached us. A move made
 * through the link is the other side's own; a move the owner recorded is the
 * owner's word and says so.
 */

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const dollars = (cents: number) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });

function behind(exchange: Exchange, move: Move): string {
  return move.via === "link" ? exchange.with.name : "You";
}

function fact(
  exchange: Exchange,
  move: Move,
  suffix: string,
  says: string,
  kind: Statement["kind"],
): Statement {
  const at = Date.parse(move.at);
  return {
    id: `exchange:${exchange.id}#${suffix}`,
    about: exchange.with.name,
    says,
    source: "exchange",
    kind,
    standsBehind: behind(exchange, move),
    saidAt: at,
    checkedAt: at,
    holds: true,
  };
}

export function exchangeStatements(exchange: Exchange): Statement[] {
  const find = (did: Move["did"]) =>
    exchange.moves.find((move) => move.did === did);
  if (exchange.kind === "ask") {
    const answered = find("answered");
    return answered?.note
      ? [
          fact(
            exchange,
            answered,
            "answer",
            `${exchange.subject} ${exchange.with.name} said ${DAY.format(new Date(answered.at))}: ${answered.note}`,
            "work",
          ),
        ]
      : [];
  }
  if (exchange.kind !== "agreement" || !exchange.terms) {
    return [];
  }
  const signed = find("signed");
  const paid = find("paid");
  const statements: Statement[] = [];
  if (signed) {
    statements.push(
      fact(
        exchange,
        signed,
        "tie",
        `Worked with ${exchange.with.name} on ${exchange.subject.replace(/\.$/, "")}.`,
        "tie",
      ),
    );
  }
  if (paid) {
    statements.push(
      fact(
        exchange,
        paid,
        "paid",
        `${exchange.subject.replace(/\.$/, "")}: delivered and paid, ${dollars(exchange.terms.amountCents)}.`,
        "work",
      ),
    );
  }
  return statements;
}

/** Every fact the owner's exchanges have left behind. */
export function exchangesStatements(
  exchanges: readonly Exchange[],
): Statement[] {
  return exchanges.flatMap(exchangeStatements);
}
