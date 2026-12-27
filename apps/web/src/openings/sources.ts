import "server-only";

import { readOpenBids } from "./bids/read";
import type { OpeningKind } from "./contracts";
import type { OpeningSources } from "./defineKind";

import { readEventContext } from "@/events/readContext";
import { todayIso } from "@/time/buffaloDate";

/** What these kinds are read from today; a kind kept in the repo needs no read. */
export async function readOpeningSources(
  now: Date,
  kinds: readonly OpeningKind[],
): Promise<OpeningSources> {
  const [events, bids] = await Promise.all([
    kinds.includes("event") ? readEventContext(todayIso(now)) : null,
    kinds.includes("bid") ? readOpenBids(now) : undefined,
  ]);
  return {
    events: events?.events ?? [],
    bids: bids?.bids,
    unanswered: bids && !bids.whole ? ["bid"] : [],
  };
}
