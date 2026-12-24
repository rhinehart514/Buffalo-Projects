import {
  type CompanyFacts,
  parseCompanyLine,
  PROJECT_HEADINGS,
  type ProjectHeading,
} from "@buffalo/schema";

import { FUNDING_SECTORS } from "@/funding/contracts";
import {
  FUNDING_AGES,
  FUNDING_PLACES,
  FUNDING_RAISED,
  FUNDING_TEAMS,
  type FundingAnswers,
} from "@/funding/fit";
import { fundingAnswersOf } from "@/funding/projectPacket";
import { PROJECTS_PATH } from "@/lib/pagePaths";

/*
 * Where a person said their projects are going, and the answers they tapped
 * on the way, carried in the bring link so they survive sign-in and a shared
 * link opens the same route. Company answers only: nothing here names anyone.
 * Nothing is stored until they keep; then the heading becomes a brief line
 * and the answers that have an exact form become company facts.
 */

export function headingOf(value: string): ProjectHeading | null {
  return PROJECT_HEADINGS.find((heading) => heading === value) ?? null;
}

const pick = <T extends string>(list: readonly T[], value: string) =>
  list.find((item) => item === value);

/** `place:erie;sector:software` as answers; anything unknown is dropped. */
export function readFacts(value: string): FundingAnswers {
  const answers: FundingAnswers = {};
  for (const pair of value.split(";")) {
    const [key = "", raw = ""] = pair.split(":");
    switch (key) {
      case "place": {
        const place = pick(FUNDING_PLACES, raw);
        if (place) {
          answers.place = place;
        }
        break;
      }
      case "sector": {
        const sector = pick(FUNDING_SECTORS, raw);
        if (sector) {
          answers.sector = sector;
        }
        break;
      }
      case "team": {
        const team = pick(FUNDING_TEAMS, raw);
        if (team) {
          answers.team = team;
        }
        break;
      }
      case "age": {
        const age = pick(FUNDING_AGES, raw);
        if (age) {
          answers.age = age;
        }
        break;
      }
      case "raised": {
        const raised = pick(FUNDING_RAISED, raw);
        if (raised) {
          answers.raised = raised;
        }
        break;
      }
      case "mwbe":
        if (raw === "yes" || raw === "no") {
          answers.mwbeCertified = raw === "yes";
        }
        break;
    }
  }
  return answers;
}

/** The answers as the link carries them; the reverse of `readFacts`. */
export function factsWord(answers: FundingAnswers): string {
  return [
    answers.place && `place:${answers.place}`,
    answers.sector && `sector:${answers.sector}`,
    answers.team && `team:${answers.team}`,
    answers.age && `age:${answers.age}`,
    answers.raised && `raised:${answers.raised}`,
    answers.mwbeCertified === undefined
      ? null
      : `mwbe:${answers.mwbeCertified ? "yes" : "no"}`,
  ]
    .filter(Boolean)
    .join(";");
}

/** The bring link for these repositories, heading, answers and wants. */
export function bringHref(
  repos: readonly string[],
  heading: ProjectHeading | null,
  answers: FundingAnswers,
  wants: readonly string[] = [],
): string {
  const facts = factsWord(answers);
  return [
    `${PROJECTS_PATH}?bring=${repos.map(encodeURIComponent).join(",")}`,
    wants.length ? `&want=${wants.join(",")}` : "",
    heading ? `&heading=${heading}` : "",
    facts ? `&facts=${encodeURIComponent(facts)}` : "",
  ].join("");
}

/** The same link for a project started from a sentence: it opens at where it's going. */
export function ideaHref(
  said: string,
  heading: ProjectHeading | null,
  answers: FundingAnswers,
  wants: readonly string[] = [],
): string {
  const facts = factsWord(answers);
  return [
    `${PROJECTS_PATH}?idea=${encodeURIComponent(said)}`,
    wants.length ? `&want=${wants.join(",")}` : "",
    heading ? `&heading=${heading}` : "",
    facts ? `&facts=${encodeURIComponent(facts)}` : "",
  ].join("");
}

/**
 * The company fact lines a kept project gets from these answers: only those
 * with an exact form. A team bucket or an age range isn't a number or a date,
 * so it is used for the route and not saved as a fact; "not operating yet" is
 * exact.
 */
export function companyLinesOf(answers: FundingAnswers): string[] {
  return [
    answers.place ? `place: ${answers.place}` : null,
    answers.sector ? `sector: ${answers.sector}` : null,
    answers.age === "not-started" ? "founded: not-started" : null,
    answers.raised === "none" ? "raised: 0" : null,
    answers.mwbeCertified === undefined
      ? null
      : `certifications: ${answers.mwbeCertified ? "mwbe" : "none"}`,
  ].filter((line): line is string => line !== null);
}

/** A project's kept company lines as the route's answers; a later line wins. */
export function answersOfCompanyLines(
  lines: readonly string[],
  today: string,
): FundingAnswers {
  const facts = lines.reduce<CompanyFacts>((held, text) => {
    const line = parseCompanyLine(text);
    return line.ok ? { ...held, ...line.facts } : held;
  }, {});
  return fundingAnswersOf(facts, today);
}
