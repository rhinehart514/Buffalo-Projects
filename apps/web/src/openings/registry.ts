import type { OpeningKind, Standing } from "./contracts";
import type { GoalContext, KindContext, OpeningKindReads } from "./defineKind";
import { bid } from "./kinds/bid";
import { buyer } from "./kinds/buyer";
import { classes } from "./kinds/class";
import { event } from "./kinds/event";
import { money } from "./kinds/money";
import { place } from "./kinds/place";
import { step } from "./kinds/step";

/** Every kind there is. The type holds that none is left out. */
const KINDS: Record<OpeningKind, OpeningKindReads> = {
  step,
  class: classes,
  place,
  money,
  event,
  bid,
  buyer,
};

/** What fits a goal today, a kind at a time in the order asked for. */
export const fittingOpenings = (
  kinds: readonly OpeningKind[],
  context: GoalContext,
): Standing[] =>
  [...new Set(kinds)].flatMap((kind) => KINDS[kind].fitting(context));

/** Each of these keys as it stands today; one not listed now is absent. */
export function openingsByKey(
  keys: readonly string[],
  context: KindContext,
): ReadonlyMap<string, Standing> {
  const wanted = new Set(keys);
  const kinds = new Set(keys.map((key) => key.split(":")[0]));
  return new Map(
    Object.entries(KINDS).flatMap(([kind, reads]) =>
      kinds.has(kind)
        ? reads
            .all(context)
            .filter(({ key }) => wanted.has(key))
            .map((each) => [each.key, each] as const)
        : [],
    ),
  );
}
