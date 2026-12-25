import type { PostingState } from "./contracts";

import type { MissingListing } from "@/listings/missing";
import { moneyChanged } from "@/listings/statedMoney";

/** What was true of a posting when its apply link was opened. */
export interface OpenedPosting {
  readonly openedAt: string;
  /** The pay the listing showed then; null when it showed none. */
  readonly payAtOpen: string | null;
}

/** A listed span from the jobs record, oldest first. */
export interface ListedSpan {
  readonly listedAt: string;
  readonly removedAt: string | null;
}

/**
 * What the posting's own listing says now, compared with when the link was
 * opened. Only the jobs record decides: still listed, taken down, listed
 * again after coming down, or pay that appeared or moved. A source that
 * couldn't be read decides nothing. Never a guess about the employer's process.
 */
export function postingNow(
  opened: OpenedPosting,
  listed: { readonly pay: string | null } | MissingListing,
  spans: readonly ListedSpan[],
): {
  state: PostingState;
  at: string | null;
  pay: string | null;
  seenAt?: string | null;
} {
  if ("state" in listed) {
    return listed.state === "closed"
      ? { state: "closed", at: listed.at, pay: null }
      : { state: "unchecked", at: null, pay: null, seenAt: listed.seenAt };
  }
  const last = spans.length > 1 ? spans.at(-1) : null;
  if (last && last.listedAt > opened.openedAt) {
    return { state: "reposted", at: last.listedAt, pay: listed.pay };
  }
  if (listed.pay && opened.payAtOpen === null) {
    return { state: "pay-posted", at: null, pay: listed.pay };
  }
  if (
    listed.pay &&
    opened.payAtOpen &&
    moneyChanged(opened.payAtOpen, listed.pay)
  ) {
    return { state: "pay-changed", at: null, pay: listed.pay };
  }
  return { state: "open", at: null, pay: listed.pay };
}
