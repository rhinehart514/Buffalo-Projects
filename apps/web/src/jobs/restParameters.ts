import { PUBLISHED_DECISIONS } from "./decisionGates";

export const JOBS_PARAMETERS: readonly { name: string; values: string }[] = [
  {
    name: "q",
    values:
      "Words matched against title, employer, location, and the skills, licenses and occupation read from the posting. Up to 120 characters. Aliases: query, search.",
  },
  {
    name: "employer",
    values:
      'Only openings from this employer or job board, such as "M&T Bank": matches the posting\'s employer or the organization whose board listed it. Up to 100 characters.',
  },
  {
    name: "kind",
    values:
      "job, internship, apprenticeship, civil_service_job, civil_service_exam, training, contract, temporary, unknown. Alias: opportunityKind.",
  },
  {
    name: "sector",
    values:
      "education, healthcare, public_service, technology, manufacturing, construction_trades, and the other values in the job schema.",
  },
  { name: "workMode", values: "onsite, hybrid, remote, unknown." },
  {
    name: "seniority",
    values: PUBLISHED_DECISIONS.seniority
      ? "intern, entry, mid, senior, lead, executive."
      : "intern, entry, mid, senior, lead, executive. Not published while its held-out precision is below 95%, so it matches no openings.",
  },
  {
    name: "payDisclosed",
    values: "true returns only openings whose posting states pay.",
  },
  {
    name: "minPay",
    values:
      "Lowest stated pay, compared in the posting's own period. Hourly and yearly figures are not converted, so read facts.pay.value.period.",
  },
  {
    name: "noDegreeRequired",
    values: "true returns openings that say a degree is not required.",
  },
  {
    name: "occupation",
    values: 'O*NET-SOC code or prefix, such as "15-1252" or "29".',
  },
  { name: "skill", values: "One skill tag, up to 40 characters." },
  {
    name: "id",
    values:
      "Posting IDs to read directly, repeated or comma-separated, up to 50. An ID missing from the result is no longer active. Alias: ids.",
  },
  { name: "techOnly", values: "true returns technology roles only." },
  {
    name: "license",
    values:
      "A license or certification the posting requires: rn, lpn, cna, cdl, drivers_license, bls, acls, teaching_certification, and the other values in facts.licenses. Alias: certification.",
  },
  {
    name: "shift",
    values:
      "day, evening, night, weekend, rotating, on_call. Only openings whose posting states that shift.",
  },
  {
    name: "entryLevel",
    values:
      "true returns openings whose posting says it is entry level or needs no experience.",
  },
  {
    name: "sourceTier",
    values:
      "canonical-employer, organization-posted, official-public, official-program, staffing-agency, local-board, secondary, unknown.",
  },
  {
    name: "newSince",
    values:
      "ISO date or time. Only openings first seen after it. Pass the previous response's coverage.checkedAt to get what's new.",
  },
  { name: "sort", values: "newest (default) or builder-fit." },
  {
    name: "limit",
    values: "1 to 50. Default 20. Larger values return 50.",
  },
  {
    name: "cursor",
    values: "pagination.nextCursor from the previous page.",
  },
];
