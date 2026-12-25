import catalogJson from "./catalog.json";
import {
  sellingCatalogSchema,
  TOLD_COUNTS_DAYS,
  type SellingAnswer,
  type SellingFact,
  type SellingPlace,
  type SellingSource,
  type SellingStatus,
} from "./contracts";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { addDays, todayIso } from "@/time/buffaloDate";

/** Parsed once; a catalog that breaks its contract fails the build and tests. */
const CATALOG: readonly SellingPlace[] =
  sellingCatalogSchema.parse(catalogJson);

export const SELLING_PATH = "/places-to-sell";

export function sellingPlacePath(id: string): string {
  return `${SELLING_PATH}/${encodeURIComponent(id)}`;
}

/** A place as it stands on one day: what counts today, apart from what it once said. */
export interface PlaceToday extends Omit<SellingPlace, "answers"> {
  readonly status: SellingStatus;
  /** The words behind the status; null when it doesn't say. */
  readonly answer: SellingAnswer | null;
  /** Answers and facts whose season is over, or that a place told us too long ago. */
  readonly earlier: readonly (SellingAnswer | SellingFact)[];
  /** The oldest day any of its pages was last checked. */
  readonly checkedAt: string;
}

function toldUntil(source: SellingSource): string | null {
  return source.kind === "told" ? addDays(source.on, TOLD_COUNTS_DAYS) : null;
}

/** Whether words still count today: their season, their deadline and, if told to us, their age. */
function counts(said: SellingAnswer | SellingFact, today: string): boolean {
  const ends = [
    said.season?.until,
    "deadline" in said ? said.deadline : null,
    toldUntil(said.source),
  ];
  return (
    ends.every((end) => !end || end >= today) &&
    (said.source.kind === "page" || said.source.on <= today)
  );
}

/**
 * An answer as it stands today. One that opens on a stated day stops being
 * "later" that day: with a stated deadline too it is taking makers, and
 * without one we don't know, so it no longer counts.
 */
function answerAsOf(
  answer: SellingAnswer,
  today: string,
): SellingAnswer | null {
  if (!counts(answer, today)) {
    return null;
  }
  if (!answer.opensAt || answer.opensAt > today) {
    return answer;
  }
  return answer.deadline
    ? { ...answer, status: "taking", opensAt: null }
    : null;
}

/** What a place told us beats its page; the newest telling beats an older one. */
function byWeight(left: SellingAnswer, right: SellingAnswer): number {
  const told = ({ source }: SellingAnswer) =>
    source.kind === "told" ? source.on : "";
  return told(right).localeCompare(told(left));
}

export function placeAsOf(place: SellingPlace, today: string): PlaceToday {
  const { answers, ...rest } = place;
  const live = answers.flatMap((answer) => {
    const now = answerAsOf(answer, today);
    return now ? [now] : [];
  });
  const answer = live.sort(byWeight)[0] ?? null;
  const checks = [
    ...[...answers, ...place.facts].flatMap(({ source }) =>
      source.kind === "page" ? [source.checkedAt] : [],
    ),
    ...place.contacts.map((contact) => contact.checkedAt),
  ].sort();
  return {
    ...rest,
    facts: place.facts.filter((fact) => counts(fact, today)),
    status: answer?.status ?? "doesnt-say",
    answer,
    earlier: [
      ...answers.filter((said) => !answerAsOf(said, today)),
      ...place.facts.filter((fact) => !counts(fact, today)),
    ],
    // The contract makes every place quote at least one page.
    checkedAt: checks[0] ?? today,
  };
}

const RANK: Record<SellingStatus, number> = {
  taking: 0,
  later: 1,
  "doesnt-say": 2,
  "not-now": 3,
};

/** Taking makers first, soonest deadline on top; then opens later, ask them, not now. */
function byUse(left: PlaceToday, right: PlaceToday): number {
  const date = (place: PlaceToday) =>
    place.answer?.opensAt ?? place.answer?.deadline ?? "9999";
  return (
    RANK[left.status] - RANK[right.status] ||
    date(left).localeCompare(date(right)) ||
    left.name.localeCompare(right.name)
  );
}

/** Every place as it stands today, except any that asked to stay out. */
export function listSellingPlaces(
  today: string = todayIso(),
  places: readonly SellingPlace[] = CATALOG,
): PlaceToday[] {
  return places
    .filter((place) => !isEmployerNameOptedOut(place.name))
    .map((place) => placeAsOf(place, today))
    .sort(byUse);
}

export function getSellingPlace(
  id: string,
  today: string = todayIso(),
  places: readonly SellingPlace[] = CATALOG,
): PlaceToday | null {
  return listSellingPlaces(today, places).find((p) => p.id === id) ?? null;
}

/** The oldest check on the list: everything on it was read then or since. */
export function sellingCheckedAt(places: readonly PlaceToday[]): string | null {
  return places.map((place) => place.checkedAt).sort()[0] ?? null;
}

/** Every town on the list, A to Z. */
export function sellingTowns(places: readonly PlaceToday[]): string[] {
  return [...new Set(places.flatMap((place) => place.towns))].sort((a, b) =>
    a.localeCompare(b),
  );
}
