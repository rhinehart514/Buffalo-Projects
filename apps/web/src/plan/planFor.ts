import { buildPlan } from "./buildPlan";
import type { Plan, PlanAnswer } from "./contracts";

import {
  type Opening,
  type Product,
  PRODUCT_GOODS,
} from "@/openings/contracts";
import type { OpeningSources } from "@/openings/defineKind";
import { fittingOpenings } from "@/openings/registry";
import type { StepRule } from "@/openings/steps/contracts";
import { listSellingPlaces } from "@/selling/catalog";

/** An answer that names what it is about, so it outlives its listing. */
export type NamedAnswer = PlanAnswer & Pick<Opening, "title" | "organization">;

/** The way to a first sale of one product, from the rules and places read today. */
export function planFor({
  product,
  by,
  today,
  answers,
  rules,
  sources,
}: {
  readonly product: Product;
  readonly by: string | null;
  readonly today: string;
  readonly answers: readonly NamedAnswer[];
  readonly rules: readonly StepRule[];
  readonly sources: OpeningSources;
}): Plan {
  const places = sources.places ?? listSellingPlaces(today);
  // A shared kitchen is where it's made, not where it's sold; a step covers it.
  const kitchens = new Set(
    places.flatMap(({ kind, id }) =>
      kind === "kitchen" ? [`place:${id}`] : [],
    ),
  );
  const silent = new Set(
    places.flatMap(({ makes, id }) => (makes.length ? [] : [`place:${id}`])),
  );
  const listed = fittingOpenings(["place"], {
    today,
    sources,
    goal: { product, goods: PRODUCT_GOODS[product], words: {} },
    answers: {},
  })
    .map(({ mark: _, ...place }): Opening => place)
    // One whose page names what they make is a surer thing to try first.
    .sort((a, b) => Number(silent.has(a.key)) - Number(silent.has(b.key)));
  // One that said yes stays on the plan after its page stops taking makers.
  const booked = answers
    .filter(
      ({ said, key }) =>
        key.startsWith("place:") &&
        said === "yes" &&
        !listed.some((place) => place.key === key),
    )
    .map(
      ({ key, title, organization }): Opening => ({
        key,
        kind: "place",
        title,
        organization,
        url: null,
        sourceUrl: null,
        facts: [],
        closesOn: null,
        checkedAt: null,
      }),
    );
  return buildPlan({
    product,
    by,
    today,
    rules,
    places: [
      ...new Map(
        [...booked, ...listed].map((place) => [place.key, place]),
      ).values(),
    ].filter(({ key }) => !kitchens.has(key)),
    answers,
  });
}
