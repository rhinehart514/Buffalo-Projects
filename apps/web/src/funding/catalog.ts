import catalogJson from "./catalog.json";
import {
  fundingCatalogSchema,
  type FundingKind,
  type FundingProgram,
} from "./contracts";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { todayIso } from "@/time/buffaloDate";

/** Parsed once; a catalog that breaks its contract fails the build and tests. */
const CATALOG: readonly FundingProgram[] =
  fundingCatalogSchema.parse(catalogJson);

/** Every program we hold, open or not. */
export function fundingProgramIds(
  programs: readonly FundingProgram[] = CATALOG,
): string[] {
  return programs.map(({ id }) => id);
}

export const FUNDING_PATH = "/funding";

export function fundingProgramPath(id: string): string {
  return `${FUNDING_PATH}/${encodeURIComponent(id)}`;
}

/** The newest day a program's quotes were found on its page. */
export function fundingCheckedAt(
  programs: readonly FundingProgram[] = CATALOG,
): string | null {
  return programs.reduce<string | null>(
    (newest, program) =>
      !newest || program.checkedAt > newest ? program.checkedAt : newest,
    null,
  );
}

/**
 * Whether a program is open to applications today, or announced to open.
 * A passed deadline closes it: it leaves every public surface that day, and
 * the source check flags it for the next round.
 */
export function isFundingOpen(program: FundingProgram, today: string): boolean {
  return program.deadline === null || program.deadline >= today;
}

/**
 * A program as it stands today: one announced with both its dates takes
 * applications from its opening day, with its closing date as the deadline.
 */
function asOf(program: FundingProgram, today: string): FundingProgram {
  return program.status === "upcoming" &&
    program.deadline &&
    program.opensAt &&
    program.opensAt <= today
    ? { ...program, status: "deadline", opensAt: null }
    : program;
}

/** The one date a list sorts it by: the day it opens until then, else its deadline. */
export function fundingKeyDate(program: FundingProgram): string | null {
  return program.status === "upcoming" ? program.opensAt : program.deadline;
}

/** Soonest deadline first, then rolling, then what opens later; names break ties. */
function byUrgency(left: FundingProgram, right: FundingProgram): number {
  const rank = (program: FundingProgram) =>
    program.status === "deadline" ? 0 : program.status === "rolling" ? 1 : 2;
  return (
    rank(left) - rank(right) ||
    (fundingKeyDate(left) ?? "").localeCompare(fundingKeyDate(right) ?? "") ||
    left.name.localeCompare(right.name)
  );
}

/** Every program open or announced today, from organizers who haven't opted out. */
export function listOpenFunding(
  today: string = todayIso(),
  programs: readonly FundingProgram[] = CATALOG,
): FundingProgram[] {
  return programs
    .filter(
      (program) =>
        isFundingOpen(program, today) &&
        !isEmployerNameOptedOut(program.organizer.name),
    )
    .map((program) => asOf(program, today))
    .sort(byUrgency);
}

/** How far ahead "closing soon" looks, on every page that counts it. */
export const FUNDING_CLOSING_DAYS = 40;

/**
 * The open list counted one way for every page that says a number (home,
 * Coming up in Buffalo, /funding): `open` takes applications today (a
 * deadline still ahead, or rolling); `closing` is the part of it with a
 * deadline inside `FUNDING_CLOSING_DAYS`; `upcoming` is what is announced
 * but not open yet, by the day each opens. open + upcoming is the list.
 */
export interface FundingCounts {
  readonly open: number;
  readonly closing: number;
  readonly closingDays: number;
  readonly rolling: number;
  /** The days announced programs open, soonest first; null when unstated. */
  readonly upcoming: readonly (string | null)[];
}

export function countFunding(
  today: string = todayIso(),
  programs: readonly FundingProgram[] = CATALOG,
): FundingCounts {
  const listed = listOpenFunding(today, programs);
  const closingBy = new Date(Date.parse(`${today}T12:00:00Z`));
  closingBy.setUTCDate(closingBy.getUTCDate() + FUNDING_CLOSING_DAYS);
  const last = closingBy.toISOString().slice(0, 10);
  return {
    open: listed.filter((program) => program.status !== "upcoming").length,
    closing: listed.filter(
      (program) =>
        program.status === "deadline" && (program.deadline ?? "") <= last,
    ).length,
    closingDays: FUNDING_CLOSING_DAYS,
    rolling: listed.filter((program) => program.status === "rolling").length,
    upcoming: listed
      .filter((program) => program.status === "upcoming")
      .map((program) => program.opensAt),
  };
}

export function getOpenFunding(
  id: string,
  today: string = todayIso(),
  programs: readonly FundingProgram[] = CATALOG,
): FundingProgram | null {
  return listOpenFunding(today, programs).find((p) => p.id === id) ?? null;
}

export interface FundingSearch {
  readonly query?: string | undefined;
  readonly kind?: FundingKind | undefined;
  /** Only programs whose deadline is on or before this day; rolling ones are left out. */
  readonly deadlineBefore?: string | undefined;
  /** Only programs whose page says no equity is taken. */
  readonly noEquity?: boolean | undefined;
}

function searchText(program: FundingProgram): string {
  return [
    program.name,
    program.organizer.name,
    program.kind,
    program.summary,
    ...program.facts.map((fact) => `${fact.text} ${fact.quote}`),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

/** Says no equity only where its own words do: an equity fact that reads as none. */
export function takesNoEquity(program: FundingProgram): boolean {
  return program.facts.some(
    (fact) =>
      fact.field === "equity" &&
      /\b(no|zero|0%|without|non-dilutive|does not take)\b/iu.test(fact.text),
  );
}

export function searchFunding(
  search: FundingSearch,
  today: string = todayIso(),
  programs: readonly FundingProgram[] = CATALOG,
): FundingProgram[] {
  const words = (search.query ?? "")
    .toLocaleLowerCase()
    .split(/\s+/u)
    .filter(Boolean);
  return listOpenFunding(today, programs).filter((program) => {
    const text = searchText(program);
    return (
      words.every((word) =>
        text.includes(word.length > 4 ? word.replace(/s$/u, "") : word),
      ) &&
      (!search.kind || program.kind === search.kind) &&
      (!search.deadlineBefore ||
        (program.deadline !== null &&
          program.deadline <= search.deadlineBefore)) &&
      (!search.noEquity || takesNoEquity(program))
    );
  });
}
