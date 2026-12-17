import { z } from "zod";

/**
 * One aggregate document per Buffalo calendar day. No address, cookie or
 * identifier. Kept here, not in the store, so the report command can read
 * it without loading the server's Firebase setup.
 */
export const CENSUS_COLLECTION = "censusDays";

/**
 * One document per ISO week: distinct browsers that week, and how each came
 * back (`returns.new`, `returns.back` for the week before, `returns.again`).
 */
export const CENSUS_WEEKS_COLLECTION = "censusWeeks";

export const censusWeekDocSchema = z.object({
  week: z.string(),
  visitors: z.number().optional(),
  returns: z
    .object({
      new: z.number().optional(),
      back: z.number().optional(),
      again: z.number().optional(),
    })
    .optional(),
});
export type CensusWeekDoc = z.infer<typeof censusWeekDocSchema>;

const counts = z.map(z.string(), z.number());
const countsFromObject = z
  .record(z.string(), z.number())
  .transform((value) => new Map(Object.entries(value)))
  .pipe(counts);

/** One day as stored in `censusDays/{date}`. */
export const censusDaySchema = z.object({
  date: z.string(),
  views: z.number().optional(),
  visitors: z.number().optional(),
  bots: z.number().optional(),
  googleLandings: z.number().optional(),
  sections: countsFromObject.optional(),
  landings: countsFromObject.optional(),
  campaigns: countsFromObject.optional(),
});
export type CensusDay = z.infer<typeof censusDaySchema>;

export interface CensusWeek {
  start: string;
  end: string;
  days: number;
  views: number;
  /**
   * Daily visitors added up. A person on three days counts three times: the
   * census never links one day to the next, so it can't count a week's
   * distinct people.
   */
  visitorDays: number;
  googleLandings: number;
  bots: number;
  landings: Map<string, number>;
  campaigns: Map<string, number>;
  sections: Map<string, number>;
}

function add(into: Map<string, number>, from?: Map<string, number>) {
  for (const [key, n] of from ?? []) {
    into.set(key, (into.get(key) ?? 0) + n);
  }
}

/** The seven days ending on `end`, from whatever days were stored. */
export function censusWeek(days: CensusDay[], end: string): CensusWeek {
  const last = new Date(`${end}T00:00:00Z`);
  const first = new Date(last);
  first.setUTCDate(first.getUTCDate() - 6);
  const start = first.toISOString().slice(0, 10);
  const inWeek = days.filter((day) => day.date >= start && day.date <= end);
  const week: CensusWeek = {
    start,
    end,
    days: inWeek.length,
    views: 0,
    visitorDays: 0,
    googleLandings: 0,
    bots: 0,
    landings: new Map(),
    campaigns: new Map(),
    sections: new Map(),
  };
  for (const day of inWeek) {
    week.views += day.views ?? 0;
    week.visitorDays += day.visitors ?? 0;
    week.googleLandings += day.googleLandings ?? 0;
    week.bots += day.bots ?? 0;
    add(week.landings, day.landings);
    add(week.campaigns, day.campaigns);
    add(week.sections, day.sections);
  }
  return week;
}

/**
 * Search Console's clicks are Google's own full count of visits it sent. The
 * census's Google landings over the same days should land near it; the ratio
 * is the share of real visits the census sees (capture–recapture with a
 * known total).
 */
export function searchCoverage(
  googleLandings: number,
  searchClicks: number | null,
): number | null {
  return searchClicks && searchClicks > 0
    ? googleLandings / searchClicks
    : null;
}
