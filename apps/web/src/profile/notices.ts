import { createHash } from "node:crypto";

import { exchangeQuestion } from "./workspace/betweenModel";

import type { Exchange } from "@/exchanges/contracts";
import { turn } from "@/exchanges/core";

/**
 * The one message that tells a person their table needs them. Pure: given
 * their exchanges and the clock, what it says, or nothing when nothing is
 * theirs to do. The key changes only when the set of things changes, so the
 * same news is never sent twice.
 */

export interface Notice {
  readonly key: string;
  readonly subject: string;
  readonly text: string;
}

const MOST = 6;

export function composeNotice(input: {
  readonly exchanges: readonly Exchange[];
  readonly nowMs: number;
  /** Where the person's table is, as a full address. */
  readonly tableUrl: string;
}): Notice | null {
  const items = input.exchanges.flatMap((exchange) => {
    const question = exchangeQuestion(exchange, input.nowMs);
    return question && turn(exchange, input.nowMs) === "yours"
      ? [{ id: question.id, says: question.question }]
      : [];
  });
  const [first] = items;
  if (!first) {
    return null;
  }
  const shown = items.slice(0, MOST);
  const more = items.length - shown.length;
  return {
    key: createHash("sha256")
      .update(
        items
          .map((item) => item.id)
          .sort()
          .join("\n"),
      )
      .digest("hex")
      .slice(0, 32),
    subject:
      items.length === 1
        ? first.says
        : `${items.length} things need you on Buffalo Projects`,
    text: [
      ...shown.map((item) => `- ${item.says}`),
      ...(more > 0 ? [`- and ${more} more`] : []),
      "",
      `Your table: ${input.tableUrl}`,
      "",
      "You get this when someone answers, signs, pays or asks you something, or when a payment is late. Turn it off from your table's settings.",
    ].join("\n"),
  };
}
