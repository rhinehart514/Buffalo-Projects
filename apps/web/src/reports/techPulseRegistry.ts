import type { TechPulseEdition } from "./techPulse";

export function techPulseReport(
  edition: Pick<TechPulseEdition, "edition" | "publishedOn" | "monthLabel">,
) {
  return {
    path: `/reports/tech-hiring-pulse/${edition.edition}`,
    title: `WNY tech hiring report, ${edition.monthLabel}`,
    publishedOn: edition.publishedOn,
    summary:
      "Tech job postings across Buffalo and Western New York employers, with occupations, seniority, pay disclosure, and work arrangement.",
    csvPath: `/reports/tech-hiring-pulse-${edition.edition}.csv`,
  };
}
