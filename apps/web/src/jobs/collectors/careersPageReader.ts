// Learning to read one employer's own page. Jev reads the whole page once and
// says which lines are open jobs; code then finds where in the markup those
// lines sit. A page too long to ask about every day is read there and nowhere
// else, and a page whose markup moved fails instead of reading as empty.

import type { CollectorOptions } from "./adapter";
import {
  pageLines,
  titleCandidates,
  withoutStandingCalls,
  type PageLine,
  type TitleCandidate,
} from "./careersPageBlocks";
import { pickOpenings, withoutEchoes } from "./careersPagePick";

/** More title-shaped lines than this and the page is not read as a whole. */
export const MAX_CANDIDATES = 200;
/** A page longer than this is a catalog or a menu, not a list of jobs. */
const MAX_LEARNED = 1_000;
/** One title proves nothing about where the next one will be. */
const MIN_TITLES = 3;
/** Of the lines in a learned place, the share that must be open jobs. */
const MIN_PRECISION = 0.8;

/** The candidates that sit where this page writes its job titles. */
export function candidatesAt(
  lines: readonly PageLine[],
  candidates: readonly TitleCandidate[],
  places: readonly string[],
): TitleCandidate[] {
  return candidates.filter(({ line }) => places.includes(lines[line]!.place));
}

/**
 * Where a page writes its titles, or null when no place holds almost only
 * titles or the places found miss some of them.
 */
export function learnPlaces(
  lines: readonly PageLine[],
  candidates: readonly TitleCandidate[],
  picked: readonly TitleCandidate[],
): string[] | null {
  const count = (of: readonly TitleCandidate[]) => {
    const counts = new Map<string, number>();
    for (const { line } of of) {
      const { place } = lines[line]!;
      counts.set(place, (counts.get(place) ?? 0) + 1);
    }
    return counts;
  };
  const all = count(candidates);
  const places = [...count(picked)]
    .filter(
      ([place, titles]) =>
        titles >= MIN_TITLES && titles / all.get(place)! >= MIN_PRECISION,
    )
    .map(([place]) => place);
  return places.length > 0 &&
    candidatesAt(lines, picked, places).length === picked.length
    ? places
    : null;
}

export interface LearnedPage {
  /** The titles Jev read as open jobs, each a line of the page. */
  titles: string[];
  /** Set when the page is too long to read whole every day. */
  titlePlaces: string[] | null;
}

/** Reads a careers page once, or null when it can't be read this way. */
export async function learnCareersPage(
  html: string,
  pageUrl: string,
  employer: string,
  judge: NonNullable<CollectorOptions["judge"]>,
): Promise<LearnedPage | null> {
  const { lines } = pageLines(html, pageUrl);
  const candidates = withoutStandingCalls(lines, titleCandidates(lines));
  if (candidates.length === 0 || candidates.length > MAX_LEARNED) {
    return null;
  }
  const { picked, pending } = await pickOpenings(
    lines,
    candidates,
    employer,
    judge,
  );
  if (pending > 0) {
    return null;
  }
  const titlePlaces =
    candidates.length > MAX_CANDIDATES
      ? learnPlaces(lines, candidates, picked)
      : null;
  return candidates.length > MAX_CANDIDATES && !titlePlaces
    ? null
    : {
        titles: withoutEchoes(lines, picked).map(({ title }) => title),
        titlePlaces,
      };
}
