import catalogJson from "./catalog.json";
import {
  TRAINING_FACT_FIELDS,
  trainingCatalogSchema,
  type ApplicationWindow,
  type TrainingFact,
  type TrainingProgram,
} from "./contracts";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { todayIso } from "@/time/buffaloDate";

/** Parsed once; a catalog that breaks its contract fails the build and tests. */
const CATALOG: readonly TrainingProgram[] =
  trainingCatalogSchema.parse(catalogJson);

export const APPRENTICESHIPS_PATH = "/jobs/apprenticeships";

/**
 * Where an apprenticeship stands on one day: taking applications, opening on a
 * stated day, or past its last notice. A class states no such days.
 */
export type ApplicationState = "open" | "later" | "closed";

/** A program as it stands today: only the words that still count. */
export interface TrainingToday extends Omit<
  TrainingProgram,
  "windows" | "facts"
> {
  readonly facts: readonly TrainingFact[];
  readonly applications: {
    readonly state: ApplicationState;
    /** The notice to read: the open one, else the next, else the last. */
    readonly window: ApplicationWindow;
    /** With an open one: when it takes applications again after it closes. */
    readonly next: ApplicationWindow | null;
  } | null;
  /** The oldest day any of its pages was last checked. */
  readonly checkedAt: string;
}

function applicationsOn(
  windows: readonly ApplicationWindow[],
  today: string,
): TrainingToday["applications"] {
  const sorted = [...windows].sort((left, right) =>
    left.opens.localeCompare(right.opens),
  );
  const last = sorted.at(-1);
  if (!last) {
    return null;
  }
  const open = sorted.find(
    ({ opens, closes }) => opens <= today && closes >= today,
  );
  const next = sorted.find(({ opens }) => opens > today) ?? null;
  if (open) {
    return { state: "open", window: open, next };
  }
  return next
    ? { state: "later", window: next, next: null }
    : { state: "closed", window: last, next: null };
}

export function trainingAsOf(
  { windows, facts, ...program }: TrainingProgram,
  today: string,
): TrainingToday {
  const applications = applicationsOn(windows, today);
  return {
    ...program,
    url: applications?.window.url ?? program.url,
    facts: facts
      .filter(({ until }) => !until || until >= today)
      .sort(
        (left, right) =>
          TRAINING_FACT_FIELDS.indexOf(left.field) -
          TRAINING_FACT_FIELDS.indexOf(right.field),
      ),
    applications,
    checkedAt: [...windows, ...facts].map((said) => said.checkedAt).sort()[0]!,
  };
}

const STATE_ORDER: Record<ApplicationState, number> = {
  open: 0,
  later: 1,
  closed: 2,
};

/** Open apprenticeships, then the next to open, then classes, then closed ones. */
function byUse(left: TrainingToday, right: TrainingToday): number {
  const rank = ({ applications }: TrainingToday) =>
    applications ? STATE_ORDER[applications.state] : 1.5;
  const opens = ({ applications }: TrainingToday) =>
    applications?.state === "later" ? applications.window.opens : "";
  return (
    rank(left) - rank(right) ||
    opens(left).localeCompare(opens(right)) ||
    left.name.localeCompare(right.name) ||
    left.provider.localeCompare(right.provider)
  );
}

/** Every program as it stands today, except any provider that asked to stay out. */
export function listTraining(
  today: string = todayIso(),
  programs: readonly TrainingProgram[] = CATALOG,
): readonly TrainingToday[] {
  return programs
    .filter((program) => !isEmployerNameOptedOut(program.provider))
    .map((program) => trainingAsOf(program, today))
    .sort(byUse);
}

/** What trains a person for one occupation, by its role page's slug. */
export function trainingFor(
  trade: string,
  today: string = todayIso(),
): readonly TrainingToday[] {
  return listTraining(today).filter((program) =>
    program.trades.includes(trade),
  );
}

export type Apprenticeship = TrainingToday & {
  readonly applications: NonNullable<TrainingToday["applications"]>;
};

/** Every apprenticeship the state has announced here, open ones first. */
export function listApprenticeships(
  today: string = todayIso(),
  programs?: readonly TrainingProgram[],
): readonly Apprenticeship[] {
  return listTraining(today, programs).filter(
    (program): program is Apprenticeship => program.applications !== null,
  );
}

/** The oldest check on the list: everything on it was read then or since. */
export function trainingCheckedAt(
  programs: readonly TrainingToday[],
): string | null {
  return programs.map((program) => program.checkedAt).sort()[0] ?? null;
}
