/**
 * How much someone needs against what a program's page says it gives. Runs in
 * the browser on /funding and on the server for agents: one answer everywhere.
 */
export interface AwardRange {
  /** Zero when the page states only a limit. */
  readonly least: number;
  readonly most: number;
  /** It also gives more than `most`, without saying how much. */
  readonly andLarger: boolean;
}

/** `gives`: its page states that much. `unsaid`: its page doesn't say. */
export type GivesNeed = "gives" | "another" | "unsaid";

export function givesNeed(range: AwardRange | null, need: number): GivesNeed {
  if (!range || (need > range.most && range.andLarger)) {
    return "unsaid";
  }
  return need >= range.least && need <= range.most ? "gives" : "another";
}

/** Programs that state that much, the closest limit first; and the rest. */
export function splitByNeed<T>(
  programs: readonly T[],
  need: number,
  rangeOf: (program: T) => AwardRange | null,
): Readonly<Record<GivesNeed, readonly T[]>> {
  const of = (wanted: GivesNeed) =>
    programs.filter((each) => givesNeed(rangeOf(each), need) === wanted);
  const most = (program: T) => rangeOf(program)?.most ?? 0;
  return {
    gives: of("gives").sort((left, right) => most(left) - most(right)),
    another: of("another"),
    unsaid: of("unsaid"),
  };
}

const TIMES = new Map([
  ["k", 1_000],
  ["grand", 1_000],
  ["thousand", 1_000],
  ["m", 1_000_000],
  ["mil", 1_000_000],
  ["million", 1_000_000],
]);
const TYPED =
  /^(?:about|around|up to|~)?\s*(?:usd\s*)?\$?\s*(\d[\d, ]*(?:\.\d+)?|\.\d+)\s*(k|grand|thousand|m|mil|million)?\s*(?:dollars?|bucks|usd)?\.?$/iu;
const MOST_NEEDED = 1_000_000_000;

/** An amount the way people type it: 5000, $5,000, 5k, 1.5 million. */
export function readNeed(typed: string): number | null {
  const [, digits, unit] = TYPED.exec(typed.trim()) ?? [];
  if (!digits) {
    return null;
  }
  const amount = Math.round(
    Number(digits.replace(/[, ]/gu, "")) *
      (TIMES.get(unit?.toLowerCase() ?? "") ?? 1),
  );
  return amount >= 1 && amount <= MOST_NEEDED ? amount : null;
}

/** To the dollar, so what was typed is what is shown. */
export function sayNeed(need: number): string {
  return `$${need.toLocaleString("en-US")}`;
}
