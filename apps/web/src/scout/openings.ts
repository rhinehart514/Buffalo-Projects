import { companyFactsOf, type RecordProject } from "@buffalo/schema";

import { goalOf, type ScoutLook } from "./contracts";

import { fundingAnswersOf } from "@/funding/projectPacket";
import type { Standing } from "@/openings/contracts";
import type { OpeningSources } from "@/openings/defineKind";
import { fittingOpenings } from "@/openings/registry";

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
