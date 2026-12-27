import { companyFactsOf, type RecordProject } from "@buffalo/schema";

import { goalOf, type ScoutAnswer, type ScoutLook } from "./contracts";

import { fundingAnswersOf } from "@/funding/projectPacket";
import type { Standing } from "@/openings/contracts";
import type { OpeningSources } from "@/openings/defineKind";
import { fittingOpenings } from "@/openings/registry";
import type { StepRule } from "@/openings/steps/contracts";
import type { Plan } from "@/plan/contracts";
import { planFor } from "@/plan/planFor";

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
export const planOf = (
  look: ScoutLook,
  today: string,
  answers: readonly Omit<ScoutAnswer, "mine" | "share">[],
  { rules, sources }: PlanReads,
): Plan | null =>
  look.product && rules.length
    ? planFor({
        product: look.product,
        by: look.by,
        today,
        answers,
        rules,
        sources,
      })
    : null;
