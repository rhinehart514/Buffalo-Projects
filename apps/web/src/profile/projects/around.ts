import {
  countFunding,
  fundingProgramPath,
  listOpenFunding,
} from "@/funding/catalog";
import { fundingAmount, fundingDaysLeft } from "@/funding/display";
import { longDate, nextNight, type NightPhase } from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { todayIso } from "@/time/buffaloDate";

/*
 * What is open in Buffalo around a builder's projects, beside the table on
 * Projects and on the reading an agent's link opens: the next Tuesday night
 * and the funding deadlines closing soonest, each from its own page. It is
 * the same for every builder: nothing here is matched, ranked or picked for
 * anyone (docs/product.md, 12/12: connecting is the foundation's job).
 */

/** How many deadlines are shown: the soonest, all open to WNY founders. */
const DEADLINES = 3;

export interface AroundDeadline {
  readonly id: string;
  readonly name: string;
  readonly organizer: string;
  /** The award the program's own page states; null when it names none. */
  readonly amount: string | null;
  readonly daysLeft: number;
  readonly href: string;
}

export interface Around {
  readonly night: {
    readonly date: string;
    /** "Tuesday, December 15" */
    readonly day: string;
    readonly phase: NightPhase;
    readonly hours: string;
    readonly place: string;
    readonly href: string;
  };
  readonly deadlines: readonly AroundDeadline[];
  /** Programs taking applications today, counted as home and /funding count them. */
  readonly openPrograms: number;
  /** Open programs whose own page says they offer mentors, with those words. */
  readonly mentors: readonly AroundMentors[];
  /** Openings listed today across WNY; null where the page didn't read them. */
  readonly jobs: number | null;
}

export interface AroundMentors {
  readonly id: string;
  readonly name: string;
  readonly organizer: string;
  /** The organizer's own words about mentors, verbatim. */
  readonly quote: string;
  readonly href: string;
}

const MENTORS = /\bmentor/iu;

export function aroundBuffalo(now: Date = new Date()): Around {
  const today = todayIso(now);
  const open = listOpenFunding(today);
  const night = nextNight(now.getTime());
  return {
    night: {
      date: night.date,
      day: longDate(night.date),
      phase: night.phase,
      hours: WEEKLY_COHORT_NIGHT.hours,
      place: WEEKLY_COHORT_NIGHT.place,
      href: WEEKLY_COHORT_NIGHT.path,
    },
    deadlines: open
      .flatMap((program) => {
        const daysLeft = fundingDaysLeft(program, today);
        return daysLeft === null
          ? []
          : [
              {
                id: program.id,
                name: program.name,
                organizer: program.organizer.name,
                amount: fundingAmount(program),
                daysLeft,
                href: fundingProgramPath(program.id),
              },
            ];
      })
      .slice(0, DEADLINES),
    openPrograms: countFunding(today).open,
    mentors: open.flatMap((program) => {
      const said = program.facts.find((fact) => MENTORS.test(fact.quote));
      return said
        ? [
            {
              id: program.id,
              name: program.name,
              organizer: program.organizer.name,
              quote: said.quote,
              href: fundingProgramPath(program.id),
            },
          ]
        : [];
    }),
    jobs: null,
  };
}
