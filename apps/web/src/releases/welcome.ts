import {
  liveReleases,
  RELEASE_RUN,
  RELEASES_PATH,
  type Release,
} from "./releases";

/** localStorage key: the newest release day this browser has been shown. */
export const RELEASE_SEEN_KEY = "bp:release-seen";

/** The pages a first visit may be met with the sheet on: home and Projects. */
const SHEET_PATHS: readonly string[] = ["/", "/projects"];

export interface Welcome {
  /** `sheet`: the first-visit modal. `note`: the docked line for a later day. */
  kind: "sheet" | "note";
  release: Release;
}

/**
 * What a visitor is told about the release run, if anything. A browser that
 * has seen nothing gets the sheet once, and only on home or Projects, so a
 * job or event opened from search is never behind a modal. After that each
 * new day is one docked note. Nothing once the run is over.
 */
export function welcomeFor(input: {
  /** Buffalo date, YYYY-MM-DD. */
  today: string;
  /** The day number stored under RELEASE_SEEN_KEY; null when never shown. */
  seenDay: number | null;
  path: string;
  releases?: readonly Release[];
}): Welcome | null {
  if (input.today > RELEASE_RUN.to) {
    return null;
  }
  const [release] = liveReleases(input.today, input.releases);
  if (!release) {
    return null;
  }
  if (input.seenDay === null) {
    return SHEET_PATHS.includes(input.path) ? { kind: "sheet", release } : null;
  }
  // On the release page itself the note would point at the page it is on.
  return input.seenDay < release.day && input.path !== RELEASES_PATH
    ? { kind: "note", release }
    : null;
}

/** Every date of the run with its day number, for the calendar of doors. */
export function runDays(): { day: number; date: string; label: number }[] {
  const start = Date.parse(`${RELEASE_RUN.from}T12:00:00Z`);
  return Array.from({ length: RELEASE_RUN.days }, (_, index) => {
    const at = new Date(start + index * 86_400_000);
    return {
      day: index + 1,
      date: at.toISOString().slice(0, 10),
      label: at.getUTCDate(),
    };
  });
}
