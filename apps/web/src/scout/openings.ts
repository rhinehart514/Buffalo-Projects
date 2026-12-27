import { companyFactsOf, type RecordProject } from "@buffalo/schema";

import { goalOf, type ScoutAnswer, type ScoutLook } from "./contracts";

import { fundingAnswersOf } from "@/funding/projectPacket";
import type { Opening, Standing } from "@/openings/contracts";
import type { OpeningSources } from "@/openings/defineKind";
import { fittingOpenings } from "@/openings/registry";
import type { StepRule } from "@/openings/steps/contracts";
import { buildPlan } from "@/plan/buildPlan";
import type { Plan } from "@/plan/contracts";
import { listSellingPlaces } from "@/selling/catalog";

/**
 * What fits a project's scout today. Every fact is one its source states; a
 * match is a stated rule, a stated kind of goods or the person's own words
 * found on a listing, never a guess about whether they would get in. Pure, so
 * tests hold it.
 */
export const standingOpenings = (
  project: Pick<RecordProject, "brief">,
  look: ScoutLook,
  today: string,
  sources: OpeningSources,
): Standing[] =>
  fittingOpenings(look.kinds, {
    today,
    sources,
    goal: goalOf(look),
    answers: fundingAnswersOf(companyFactsOf(project.brief).facts, today),
  });

interface PlanReads {
  readonly rules: readonly StepRule[];
  readonly sources: OpeningSources;
}

/**
 * The way to their first sale today, with every answer on the project counted
 * in. Places are read whether or not they asked to watch places. Null until
 * they say what they sell, and while no rules are read: a plan with nothing to
 * do first would be wrong.
 */
export function planOf(
  project: Pick<RecordProject, "brief">,
  look: ScoutLook,
  today: string,
  answers: readonly Omit<ScoutAnswer, "mine" | "share">[],
  { rules, sources }: PlanReads,
): Plan | null {
  if (!look.product || !rules.length) {
    return null;
  }
  // A shared kitchen is where it's made, not where it's sold; a step covers it.
  const kitchens = new Set(
    (sources.places ?? listSellingPlaces(today)).flatMap(({ kind, id }) =>
      kind === "kitchen" ? [`place:${id}`] : [],
    ),
  );
  const listed = standingOpenings(
    project,
    { ...look, kinds: ["place"] },
    today,
    sources,
  ).map(({ mark: _, ...place }): Opening => place);
  // One that said yes stays on the plan after its page stops taking makers.
  const booked = answers
    .filter(
      ({ kind, said, key }) =>
        kind === "place" &&
        said === "yes" &&
        !listed.some((place) => place.key === key),
    )
    .map(
      ({ key, kind, title, organization }): Opening => ({
        key,
        kind,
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
    product: look.product,
    by: look.by,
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
