import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

/**
 * Every kind of listing with a page here: where its pages are, what a save's
 * id starts with, what a person calls one, and whether the map holds each as
 * its own item (`event:<id>`, the same id its page is saved under). Safe in
 * the browser and on the server.
 */
export const LISTING_KINDS = {
  job: { pages: "/jobs/", saved: "job:", word: "Job", onMap: false },
  event: { pages: "/events/", saved: "event:", word: "Event", onMap: true },
  funding: {
    pages: "/funding/",
    saved: "funding:",
    word: "Funding",
    onMap: false,
  },
} as const;
export const LISTING_KIND_NAMES = ["job", "event", "funding"] as const;
export type ListingKind = (typeof LISTING_KIND_NAMES)[number];

/** Tuesday nights: one event with a page of its own, whatever its next date. */
export const NIGHT = {
  path: WEEKLY_COHORT_NIGHT.path,
  saved: "tuesdays",
} as const;

/** One listing. The Tuesday night's id is null: its page stands for them all. */
export interface ListingRef {
  readonly kind: ListingKind;
  readonly id: string | null;
}

const NIGHT_REF: ListingRef = { kind: "event", id: null };

function refIn(value: string, start: "pages" | "saved"): ListingRef | null {
  const kind = LISTING_KIND_NAMES.find((name) =>
    value.startsWith(LISTING_KINDS[name][start]),
  );
  return kind
    ? { kind, id: value.slice(LISTING_KINDS[kind][start].length) }
    : null;
}

/** The listing a page's address names, or null when it isn't one's. */
export const listingAt = (path: string): ListingRef | null =>
  path === NIGHT.path ? NIGHT_REF : refIn(path, "pages");

/** The listing a saved id names, or null for an item only the map has. */
export const listingSavedAs = (savedId: string): ListingRef | null =>
  savedId === NIGHT.saved ? NIGHT_REF : refIn(savedId, "saved");
