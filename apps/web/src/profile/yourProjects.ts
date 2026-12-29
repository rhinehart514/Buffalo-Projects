import type { RecordStage } from "@buffalo/schema";

import { paceOf } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

// What the sidebar shows a signed-in builder above Buffalo's places: their
// projects, and the days a connected source saw work, as dots. Pure, and read
// from the same readings as the projects table, so the two never disagree.

/** The strip on the card: the last four weeks, a dot a day. */
export const STRIP_DAYS = 28;
/** The strip on each project row: the last week. */
export const ROW_DAYS = 7;

export interface ShellProject {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly stage: RecordStage;
  readonly picture: string | null;
  /** The last week, oldest first: 1 when a source saw work. */
  readonly week: readonly (0 | 1)[];
  /** Two weeks without evidence: the row steps back, as the table's greys. */
  readonly quiet: boolean;
}

export interface ShellYours {
  /** The builder's own name, for when the sign-in carries none. */
  readonly name: string | null;
  readonly projects: readonly ShellProject[];
  /**
   * Any project holds a connected source; without one the strip asks. Null
   * when none was seen but a project couldn't be read, so nobody can say.
   */
  readonly sourced: boolean | null;
  /** Every project's days together, oldest first. */
  readonly strip: readonly (0 | 1)[];
  readonly daysWorked: number;
  /** This week against the four-week average; null below its floor. */
  readonly pace: number | null;
}

export interface ShellProjectInput {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly stage: RecordStage;
  readonly picture: string | null;
  /** Null when the readings could not be read: no dots, never guessed. */
  readonly readings: Pick<
    ProjectReadings,
    "measures" | "connected" | "quiet"
  > | null;
}

export function shellYours(
  name: string | null,
  projects: readonly ShellProjectInput[],
): ShellYours {
  const read = projects.flatMap((project) =>
    project.readings ? [project.readings.measures.days] : [],
  );
  const length = Math.max(STRIP_DAYS, ...read.map((days) => days.length));
  const all = Array.from({ length }, (_, i): 0 | 1 =>
    read.some((days) => days[days.length - length + i] === 1) ? 1 : 0,
  );
  const strip = all.slice(-STRIP_DAYS);
  return {
    name: name?.trim() || null,
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      path: project.path,
      stage: project.stage,
      picture: project.picture,
      week: project.readings
        ? project.readings.measures.days.slice(-ROW_DAYS)
        : Array.from({ length: ROW_DAYS }, () => 0 as const),
      quiet: project.readings?.quiet ?? false,
    })),
    sourced:
      projects.some(
        (project) => (project.readings?.connected.length ?? 0) > 0,
      ) || (projects.some((project) => !project.readings) ? null : false),
    strip,
    daysWorked: strip.filter((day) => day === 1).length,
    pace: paceOf(all).at(-1) ?? null,
  };
}
