export const DIRECTIONS = ["ledger", "canvas", "ribbon"] as const;
export const JOURNEYS = ["jobs", "cohort", "workspace"] as const;
export const SPECIMEN_STATES = [
  "ready",
  "loading",
  "empty",
  "active",
  "selected",
  "disabled",
  "error",
  "success",
  "saved",
  "source-unknown",
  "disclosure-open",
  "unavailable",
] as const;

export type DesignDirection = (typeof DIRECTIONS)[number];
export type LabJourney = (typeof JOURNEYS)[number];
export type SpecimenState = (typeof SPECIMEN_STATES)[number];

export interface LabSelection {
  direction: DesignDirection;
  journey: LabJourney;
  state: SpecimenState;
}

export interface OpportunityFixture {
  id: string;
  title: string;
  employer: string;
  pay: string;
  place: string;
  sourceCondition: string;
  checkedAt: string;
  assisted: boolean;
  facts: string;
  inference: string;
  unknowns: string;
  source: string;
}

export const JOB_STATE_COPY = {
  loading: {
    title: "Checking originating sources",
    detail: "Existing results stay still while source conditions refresh.",
  },
  empty: {
    title: "No opportunities meet this view",
    detail:
      "Change the view or return later. Buffalo Projects will not fill the space with invented suggestions.",
  },
  error: {
    title: "The index could not be loaded",
    detail: "No source condition has been changed. Try the public index again.",
  },
  unavailable: {
    title: "Jobs is temporarily unavailable",
    detail: "The source-backed index cannot be reached from this session.",
  },
} as const;

type BlockingJobState = keyof typeof JOB_STATE_COPY;

export function isBlockingJobState(
  state: SpecimenState,
): state is BlockingJobState {
  return state in JOB_STATE_COPY;
}

export const OPPORTUNITIES: OpportunityFixture[] = [
  {
    id: "digital-projects",
    title: "Digital Projects Coordinator",
    employer: "Prototype employer",
    pay: "$58,000–$68,000",
    place: "Buffalo · in person",
    sourceCondition: "Active at employer source",
    checkedAt: "Checked August 14",
    assisted: true,
    facts:
      "The role is listed in Buffalo and names project coordination as a responsibility.",
    inference:
      "A private Project describes organizing small community work. That experience may relate to coordination work.",
    unknowns:
      "Experience equivalency and schedule flexibility are not stated at the employer source.",
    source: "Employer careers page · checked August 14",
  },
  {
    id: "data-operations",
    title: "Junior Data Operations Associate",
    employer: "Prototype employer",
    pay: "$50,000–$60,000",
    place: "Remote · eligible from Western New York",
    sourceCondition: "Source status unknown",
    checkedAt: "Refresh failed August 14",
    assisted: false,
    facts:
      "The last successful source check listed a remote data operations opening.",
    inference:
      "No personal context was used to place this result in the public index.",
    unknowns:
      "The listing could not be refreshed, so its current availability is unknown.",
    source: "Employer careers page · last successful check August 12",
  },
];

function oneOf<T extends readonly string[]>(
  value: string | string[] | undefined,
  options: T,
  fallback: T[number],
): T[number] {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && options.includes(candidate as T[number])
    ? (candidate as T[number])
    : fallback;
}

export function normalizeLabSelection(
  params: Record<string, string | string[] | undefined>,
): LabSelection {
  return {
    direction: oneOf(params["direction"], DIRECTIONS, "ledger"),
    journey: oneOf(params["journey"], JOURNEYS, "jobs"),
    state: oneOf(params["state"], SPECIMEN_STATES, "ready"),
  };
}
