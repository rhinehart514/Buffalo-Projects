import type { PlaceToday } from "./catalog";
import {
  SELLING_MAKE_LABELS,
  type SellingAnswer,
  type SellingFact,
  type SellingMake,
  type SellingSource,
  type SellingStatus,
} from "./contracts";

import { displayHost } from "@/lib/displayHost";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** Said to a maker deciding what to do next: a place that doesn't say is one to ask. */
export const SELLING_STATUS_LABELS: Record<SellingStatus, string> = {
  taking: "Taking makers",
  later: "Opens later",
  "doesnt-say": "Ask them",
  "not-now": "Not now",
};

const shortDate = (day: string) =>
  formatBuffaloDate(day, { month: "short", year: undefined });

/** "by Jan 31", "opens Mar 1", or nothing when no date is stated. */
export function statusDate(place: {
  readonly answer: Pick<SellingAnswer, "opensAt" | "deadline"> | null;
}): string | null {
  const { opensAt = null, deadline = null } = place.answer ?? {};
  if (opensAt) {
    return `opens ${shortDate(opensAt)}`;
  }
  return deadline ? `by ${shortDate(deadline)}` : null;
}

/** One sentence for where it stands today. */
export function statusLine(place: PlaceToday): string {
  return (
    place.answer?.text ??
    "Its page doesn't say whether it's taking new makers now."
  );
}

/** "Buffalo", "Tonawanda and Williamsville", "Cheektowaga and 3 more". */
export function townsLine(towns: readonly string[]): string {
  const [first = "", ...rest] = towns;
  return rest.length > 1
    ? `${first} and ${rest.length} more`
    : [first, ...rest].join(" and ");
}

/** Words that state a price, so a row can be compared with the next one. */
const PRICE = /\$\d|\bfree\b/iu;

/**
 * What it costs, in one line. When nothing said about today states a price,
 * the last season's follows, named for its season: a price it once charged is
 * worth knowing and is never passed off as today's.
 */
export function costLine(
  place: Pick<PlaceToday, "facts" | "earlier">,
): string | null {
  const now = place.facts.filter(({ field }) => field === "cost");
  const before = now.some(({ text }) => PRICE.test(text))
    ? []
    : place.earlier.flatMap((said) =>
        "field" in said && said.field === "cost" && PRICE.test(said.text)
          ? [said]
          : [],
      );
  const lines = [
    ...now.map(({ text }) => text),
    ...before.map((said) => {
      const when = said.season?.label.replace(/^the /u, "") ?? aboutLine(said);
      return said.text.includes(when) ? said.text : `${when}: ${said.text}`;
    }),
  ];
  return lines.length > 0 ? lines.join(" ") : null;
}

export function makesLine(makes: readonly SellingMake[]): string | null {
  return makes.length > 0
    ? makes.map((make) => SELLING_MAKE_LABELS[make]).join(", ")
    : null;
}

/** "elmwoodmarket.org, checked December 25, 2026" or "They told us on December 3, 2026". */
export function sourceLine(source: SellingSource): string {
  return source.kind === "told"
    ? `They told us on ${formatBuffaloDate(source.on)}`
    : `${displayHost(source.url)}, checked ${formatBuffaloDate(source.checkedAt)}`;
}

/** What a lapsed statement was about: its season, or the day they told us. */
export function aboutLine(said: SellingAnswer | SellingFact): string {
  if (said.season) {
    return `About ${said.season.label}`;
  }
  return said.source.kind === "told"
    ? `As of ${formatBuffaloDate(said.source.on)}`
    : "From an earlier round";
}

/** The page to go to, named for what it holds: how to apply, or only the place. */
export function applyLabel(place: PlaceToday): string {
  return place.answer || place.facts.some((fact) => fact.field === "how")
    ? "How to apply"
    : "Their page";
}
