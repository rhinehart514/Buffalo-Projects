import { createHash } from "node:crypto";

import type { RecordSignal } from "@buffalo/schema";

import { exchangeQuestion } from "@/exchanges/between";
import type { Exchange } from "@/exchanges/contracts";
import { turn } from "@/exchanges/core";

/**
 * The one message that tells a person their table needs them. Pure: given
 * their projects' record news, their questions about jobs and the clock, what
 * it says, or nothing when nothing is theirs to do. The key changes only when the set of things changes, so the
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

/** How each kind of record news reads to a person; agent-only kinds are left out. */
const RECORD_SAYS: Partial<
  Record<
    RecordSignal["kind"],
    { readonly lead: string; readonly asks: boolean }
  >
> = {
  "request-opened": { lead: "Waiting on your yes: ", asks: true },
  question: { lead: "Waiting on your answer: ", asks: true },
  handed: { lead: "Yours now: ", asks: false },
  "came-back": { lead: "", asks: false },
  "join-asked": { lead: "Waiting on your yes: ", asks: true },
  joined: { lead: "", asks: false },
};

/** A subject line is the item without its address. */
function subjectOf(says: string): string {
  return says.replace(/ https?:\/\/\S+$/u, "");
}

export function composeNotice(input: {
  /** Their questions about jobs, and anything else between them and the other side. */
  readonly exchanges: readonly Exchange[];
  readonly nowMs: number;
  /** Where the person's table is, as a full address. */
  readonly tableUrl: string;
  /** News from their projects' record they haven't looked at yet. */
  readonly record?: readonly RecordSignal[];
}): Notice | null {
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
  const site = new URL(input.tableUrl).origin;
  const fromRecord = (input.record ?? []).flatMap((signal) => {
    const says = RECORD_SAYS[signal.kind];
    return says
      ? [
          {
            id: signal.id,
            says: `${says.lead}${signal.title} (${signal.projectName}) ${site}/app/p/${signal.projectId}`,
            asks: says.asks,
          },
        ]
      : [];
  });
  // What waits on the person comes first.
  const items = [...fromExchanges, ...fromRecord].sort(
    (a, b) => Number(b.asks) - Number(a.asks),
  );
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
        ? subjectOf(first.says)
        : `${items.length} things happened with your projects`,
    text: [
      ...shown.map((item) => `- ${item.says}`),
      ...(more > 0 ? [`- and ${more} more`] : []),
      "",
      `Your table: ${input.tableUrl}`,
      "",
      "You get this when something on your projects needs you or moved while you were away: an agent waiting on your yes or your answer, work handed to you or back, someone asking to join, or an answer to a question you asked about a job. Turn it off in Settings, under Alerts.",
    ].join("\n"),
  };
}
