import { defineKind, type GoalContext, standing } from "../defineKind";

import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { FUNDING_FIT_LABELS, fundingFit } from "@/funding/fit";
import { agentPageUrl } from "@/lib/publicPages";

/** Only for some lines of work, when they haven't said which is theirs. */
const oneField = (
  { rules }: FundingProgram,
  { sector }: GoalContext["answers"],
) => !sector && rules.some(({ kind }) => kind === "sector");

const programs = defineKind<FundingProgram>({
  // Soonest deadline first, as the list keeps them.
  list: ({ today, sources }) =>
    listOpenFunding(today, sources.programs).filter(
      ({ status }) => status !== "upcoming",
    ),
  opening: (program) =>
    standing(
      {
        key: `money:${program.id}`,
        kind: "money",
        title: program.name,
        organization: program.organizer.name,
        url: agentPageUrl(fundingProgramPath(program.id)),
        sourceUrl: program.sourceUrl,
        facts: program.facts.flatMap(({ field, text }) =>
          field === "award" ? [text] : [],
        ),
        closesOn: program.deadline,
        checkedAt: program.checkedAt,
      },
      program.deadline ?? "",
    ),
  fit: (program, { answers }) => {
    const fit = fundingFit(program, answers);
    if (fit.state === "not-for-you") {
      return null;
    }
    return [
      fit.state === "unknown"
        ? `Check first: ${fit.checks
            .filter(({ state }) => state === "unknown")
            .map(({ line }) => line)
            .join(" ")}`
        : FUNDING_FIT_LABELS[fit.state],
      // A limit its page states that no answer here can settle.
      ...fit.notes.map(({ line }) => line),
    ];
  },
});

export const money: typeof programs = {
  all: programs.all,
  fitting: (context) => {
    const narrow = new Set(
      listOpenFunding(context.today, context.sources.programs)
        .filter((program) => oneField(program, context.answers))
        .map(({ id }) => `money:${id}`),
    );
    const fitting = programs.fitting(context);
    return [
      ...fitting.filter(({ key }) => !narrow.has(key)),
      ...fitting.filter(({ key }) => narrow.has(key)),
    ];
  },
};
