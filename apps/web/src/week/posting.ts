import type { PostingState } from "./contracts";

/** What was true of a posting when its apply link was opened. */
export interface OpenedPosting {
  readonly openedAt: string;
  /** The pay the listing showed then; null when it showed none. */
  readonly payAtOpen: string | null;
  /** How many listed spans the jobs record held for it then. */
  readonly spansAtOpen: number;
}

/** A listed span from the jobs record, oldest first. */
export interface ListedSpan {
  readonly listedAt: string;
  readonly removedAt: string | null;
}

/**
 * What the posting's own listing says now, compared with when the link was
 * opened. Only the jobs record decides: still listed, taken down, listed
 * again after coming down, or pay that appeared or moved. Never a guess
 * about the employer's process.
 */
export function postingNow(
  opened: OpenedPosting,
  listed: { readonly pay: string | null } | null,
  spans: readonly ListedSpan[],
): { state: PostingState; at: string | null; pay: string | null } {
  const last = spans.at(-1) ?? null;
  if (!listed || (last && last.removedAt !== null)) {
    return { state: "closed", at: last?.removedAt ?? null, pay: null };
  }
  if (
    last &&
    spans.length > opened.spansAtOpen &&
    last.listedAt > opened.openedAt
  ) {
    return { state: "reposted", at: last.listedAt, pay: listed.pay };
  }
  if (listed.pay && opened.payAtOpen === null) {
    return { state: "pay-posted", at: null, pay: listed.pay };
  }
  if (listed.pay && opened.payAtOpen && listed.pay !== opened.payAtOpen) {
    return { state: "pay-changed", at: null, pay: listed.pay };
  }
  return { state: "open", at: null, pay: listed.pay };
}
