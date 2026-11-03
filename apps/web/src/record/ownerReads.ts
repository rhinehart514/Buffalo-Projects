import {
  describeAge,
  newestInstant,
  type Freshness,
  type InstantInput,
} from "./freshness";

/** A project is worth a nudge once its newest activity is this many days old. */
export const STALE_PROJECT_DAYS = 45;
const MAX_NUDGES = 3;

export interface OwnerProject {
  readonly id: string;
  readonly title: string;
  /** Encrypted projects are private: they never count toward what a visitor sees. */
  readonly privacy: "private" | "link" | "public" | "encrypted";
  readonly lastActiveAt: InstantInput;
}

export interface PageNudge {
  readonly projectId: string;
  readonly title: string;
  readonly ago: string;
  readonly days: number;
}

export interface PageReads {
  /** False while the page is private: nobody reads it, so nothing to report. */
  readonly visible: boolean;
  /** How current the public projects look to a visitor; null with none. */
  readonly freshness: Freshness | null;
  /** Public projects that have gone quiet, oldest first. */
  readonly nudges: readonly PageNudge[];
}

/**
 * How the owner's page reads to a visitor, and the few things that would make
 * it read as current. A nudge names one project and its age; it never scores
 * the person, and it disappears the moment the project is touched.
 */
export function pageReads(input: {
  readonly privacy: "private" | "link" | "public" | undefined;
  readonly projects: readonly OwnerProject[];
  readonly nowMs: number;
}): PageReads {
  const shown = input.projects.filter(
    (project) => project.privacy === "public" || project.privacy === "link",
  );
  const visible = input.privacy !== undefined && input.privacy !== "private";
  const newest = newestInstant(shown.map((project) => project.lastActiveAt));
  const nudges = shown
    .flatMap((project): PageNudge[] => {
      const age = describeAge(project.lastActiveAt, input.nowMs);
      return age && age.days >= STALE_PROJECT_DAYS
        ? [
            {
              projectId: project.id,
              title: project.title,
              ago: age.ago,
              days: age.days,
            },
          ]
        : [];
    })
    .sort((a, b) => b.days - a.days || a.title.localeCompare(b.title))
    .slice(0, MAX_NUDGES);
  return {
    visible,
    freshness: newest === null ? null : describeAge(newest, input.nowMs),
    nudges,
  };
}
