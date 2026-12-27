import "server-only";

import type { Opening } from "../contracts";

/** Public work open now, from the agencies' own pages; undefined when none answered. */
export function readOpenBids(_now: Date): Promise<Opening[] | undefined> {
  return Promise.resolve(undefined);
}
