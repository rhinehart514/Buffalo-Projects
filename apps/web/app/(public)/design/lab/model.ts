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

export const JOURNEY_STATES = {
  jobs: [
    "ready",
    "loading",
    "empty",
    "active",
    "disabled",
    "error",
    "success",
    "saved",
    "source-unknown",
    "disclosure-open",
    "unavailable",
  ],
  cohort: [
    "ready",
    "loading",
    "empty",
    "active",
    "selected",
    "disabled",
    "error",
    "success",
    "saved",
    "unavailable",
  ],
  workspace: [
    "ready",
    "loading",
    "empty",
    "disabled",
    "error",
    "success",
    "unavailable",
  ],
} as const satisfies Record<LabJourney, readonly SpecimenState[]>;

export type DesignDirection = (typeof DIRECTIONS)[number];
export type LabJourney = (typeof JOURNEYS)[number];
export type SpecimenState = (typeof SPECIMEN_STATES)[number];
export type ProjectStatus = "active" | "paused" | "finished";

export interface LabSelection {
  direction: DesignDirection;
  journey: LabJourney;
  state: SpecimenState;
}

export interface LabSession {
  jobs: {
    selectedOpportunityId: string;
    savedOpportunityIds: string[];
    inspectedOpportunityIds: string[];
  };
  cohort: {
    email: string;
    consent: boolean;
    saved: boolean;
    planningNote: string;
  };
  workspace: {
    status: ProjectStatus;
    updateDraft: string;
    updates: string[];
    nextStep: string;
    nextStepSaved: boolean;
  };
}

export interface LabActions {
  selectOpportunity: (id: string) => void;
  toggleSavedOpportunity: (id: string) => void;
  setOpportunityInspected: (id: string, inspected: boolean) => void;
  setCohortEmail: (value: string) => void;
  setCohortConsent: (value: boolean) => void;
  saveCohortInterest: () => void;
  setPlanningNote: (value: string) => void;
  setProjectStatus: (value: ProjectStatus) => void;
  setUpdateDraft: (value: string) => void;
  addUpdate: () => void;
  setNextStep: (value: string) => void;
  saveNextStep: () => void;
}

export interface DirectionProps {
  selection: LabSelection;
  session: LabSession;
  actions: LabActions;
}

export function isStateAvailable(
  journey: LabJourney,
  state: SpecimenState,
): boolean {
  return (JOURNEY_STATES[journey] as readonly SpecimenState[]).includes(state);
}

export function isCohortSaved(
  state: SpecimenState,
  sessionSaved: boolean,
): boolean {
  return (
    state === "saved" ||
    state === "success" ||
    (state === "ready" && sessionSaved)
  );
}

export function visibleWorkspaceUpdates(
  state: SpecimenState,
  updates: string[],
): string[] {
  return state === "empty" ? updates.slice(1) : updates;
}

export const INITIAL_LAB_SESSION: LabSession = {
  jobs: {
    selectedOpportunityId: "digital-projects",
    savedOpportunityIds: [],
    inspectedOpportunityIds: [],
  },
  cohort: {
    email: "",
    consent: false,
    saved: false,
    planningNote: "",
  },
  workspace: {
    status: "active",
    updateDraft: "",
    updates: ["Collected the first source-backed Jobs requirements."],
    nextStep: "Publish source-date language beside every result.",
    nextStepSaved: false,
  },
};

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
      "The role title and employer language place this in the project-coordination view. No private builder context was used.",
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
  const journey = oneOf(params["journey"], JOURNEYS, "jobs");
  const state = oneOf(params["state"], SPECIMEN_STATES, "ready");
  return {
    direction: oneOf(params["direction"], DIRECTIONS, "ledger"),
    journey,
    state: isStateAvailable(journey, state) ? state : "ready",
  };
}
