import type { Goal, Opening, OpeningKind, Standing } from "./contracts";

import type { PublishedEvent } from "@/events/schema";
import type { FundingProgram } from "@/funding/contracts";
import type { FundingAnswers } from "@/funding/fit";
import { markOf } from "@/lib/markOf";
import type { Purchase } from "@/publicRecords/purchases";
import type { PlaceToday } from "@/selling/catalog";

/** What the kinds are read from. A kind kept in the repo needs nothing here. */
export interface OpeningSources {
  readonly events: readonly PublishedEvent[];
  /** Public work open now, read live. */
  readonly bids?: readonly Opening[] | undefined;
  /**
   * Kinds with a source that didn't answer: one of these that isn't listed
   * may still be open.
   */
  readonly unanswered?: readonly OpeningKind[] | undefined;
  /** The live lists unless a test names its own. */
  readonly programs?: readonly FundingProgram[] | undefined;
  readonly places?: readonly PlaceToday[] | undefined;
  readonly purchases?: readonly Purchase[] | undefined;
}

export interface KindContext {
  readonly today: string;
  readonly sources: OpeningSources;
}

export interface GoalContext extends KindContext {
  readonly goal: Goal;
  /** A project's confirmed company facts; empty for anyone else. */
  readonly answers: FundingAnswers;
}

export interface OpeningKindReads {
  /** Every one that stands today, for saving, watching and looking up. */
  readonly all: (context: KindContext) => Standing[];
  /** The ones that fit a goal, each saying why. */
  readonly fitting: (context: GoalContext) => Standing[];
}

const MARK = 8;

/** `edition` is what makes it new again: its deadline, season or year. */
export const standing = (
  opening: Opening,
  ...edition: readonly string[]
): Standing => ({
  ...opening,
  mark: markOf(MARK, opening.key, ...edition),
});

/**
 * A kind is how to list it, how one reads as an opening, and who it could
 * matter to. `fit` answers with what to add to its facts, or null when its
 * source rules it out or nothing asked for it.
 */
export function defineKind<Item>(kind: {
  readonly list: (context: KindContext) => readonly Item[];
  readonly opening: (item: Item, context: KindContext) => Standing;
  readonly fit: (item: Item, context: GoalContext) => readonly string[] | null;
}): OpeningKindReads {
  return {
    all: (context) =>
      kind.list(context).map((item) => kind.opening(item, context)),
    fitting: (context) =>
      kind.list(context).flatMap((item) => {
        const why = kind.fit(item, context);
        if (!why) {
          return [];
        }
        const opening = kind.opening(item, context);
        return [{ ...opening, facts: [...opening.facts, ...why] }];
      }),
  };
}
