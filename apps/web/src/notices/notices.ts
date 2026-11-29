import { createHash } from "node:crypto";

import { exchangeQuestion } from "@/exchanges/between";
import type { Exchange } from "@/exchanges/contracts";
import { turn } from "@/exchanges/core";
import type { ProjectExchange } from "@/exchanges/projectContracts";
import { responseNotice } from "@/exchanges/projectCore";

/**
 * The one message that tells a person their table needs them. Pure: given
 * their exchanges and the clock, what it says, or nothing when nothing is
 * theirs to do. The key changes only when the set of things changes, so the
 * same news is never sent twice.
 */

export interface Notice {
  /** True when someone is waiting on an answer, not only news to read. */
  readonly asks: boolean;
  readonly key: string;
  readonly subject: string;
  readonly text: string;
}

const MOST = 6;

export function composeNotice(input: {
  readonly exchanges: readonly Exchange[];
  /** Responses to asks on Projects this person owns or co-owns. */
  readonly incoming: readonly ProjectExchange[];
  /** Responses this person sent to other people's asks. */
  readonly sent: readonly ProjectExchange[];
  readonly nowMs: number;
  /** Where the person's table is, as a full address. */
  readonly tableUrl: string;
}): Notice | null {
  const responses = [
    ...input.incoming.map((exchange) => responseNotice(exchange, "project")),
    ...input.sent.map((exchange) => responseNotice(exchange, "responder")),
  ].flatMap((item) => (item ? [item] : []));
  const fromExchanges = input.exchanges.flatMap((exchange) => {
    const question = exchangeQuestion(exchange, input.nowMs);
    return question && turn(exchange, input.nowMs) === "yours"
      ? [
          {
            id: question.id,
            says: question.question,
            asks: question.onYes?.kind !== "seen",
          },
        ]
      : [];
  });
  const items = [...fromExchanges, ...responses];
  const [first] = items;
  if (!first) {
    return null;
  }
  const shown = items.slice(0, MOST);
  const more = items.length - shown.length;
  return {
    asks: items.some((item) => item.asks),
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
        : `${items.length} things happened with your projects`,
    text: [
      ...shown.map((item) => `- ${item.says}`),
      ...(more > 0 ? [`- and ${more} more`] : []),
      "",
      `Your table: ${input.tableUrl}`,
      "",
      "You get this when someone opens a project you shared, passes it on, asks you something, or responds to an ask on your project. Turn it off at the foot of your table.",
    ].join("\n"),
  };
}
