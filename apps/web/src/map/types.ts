import type { ResolvedPublicPlace } from "@/publicData/placeResolver";
import type { BuffaloNowEvent, BuffaloNowJob } from "@/queries/buffaloNow";

type LocalEventTiming = BuffaloNowEvent["timing"];

export type PublicMapItemKind = "job" | "event" | "venue";
export type PublicMapObjectType = "organization" | "event" | "place";
export type PublicMapLayer = "job" | "event" | "place";

export type PublicMapGeometry = ResolvedPublicPlace;

export interface PublicMapImage {
  src: string;
  alt: string;
  sourceUrl: string | null;
}

export interface PublicMapOpening {
  id: string;
  title: string;
  description: string | null;
  detailPath: string;
  sourceUrl: string | null;
  locationLabel: string;
  compensation: string | null;
  deadline: string | null;
  freshnessLabel: string;
  openingKind?: string;
  /** @deprecated Compatibility for existing Map search and API consumers. */
  opportunityKind?: string;
  sector: string;
  workMode: string;
  employmentType: string;
  annualMinimumPay: number | null;
  /** Work mode, degree, and seniority with where each came from. */
  attributes: NonNullable<BuffaloNowJob["attributes"]>;
  /** Accepted Jev builder fit from 0 to 1, or null when unknown. */
  builderFit: number | null;
  /** Skill, tool, and license tags read from the posting. */
  skills: readonly string[];
  /** The employer's own posted date, when the source gives one. */
  postedAt?: string | null;
  /** Posted more than 180 days before the snapshot; listed after fresh roles. */
  alwaysHiring?: boolean;
}

export interface PublicMapSource {
  id: string;
  name: string;
  url: string | null;
}

export interface PublicMapPlacement {
  geometry: PublicMapGeometry;
  /** Number of current source-owned records that name this geography. */
  count: number;
}

/** Compact, public-safe record used by the initial Map field and results rail. */
export interface PublicMapFieldItem {
  id: string;
  kind: PublicMapItemKind;
  /** Domain object represented by this renderer item; `kind` remains the layer key. */
  objectType?: PublicMapObjectType;
  /** Canonical object route for an Organization aggregate. */
  organizationPath?: string;
  /**
   * Public page for this result. Rows render it as a real link so crawlers can
   * follow the Map to every detail page; a plain click still opens the inspector.
   */
  detailPath?: string;
  layers?: readonly PublicMapLayer[];
  title: string;
  organization: string;
  locationLabel: string;
  markerImage: PublicMapImage | null;
  date: string | null;
  eventTiming?: LocalEventTiming;
  eventDateLabel: string | null;
  geometry: PublicMapGeometry | null;
  mapPlacements?: readonly PublicMapPlacement[];
  /** Number of current domain records represented by this field identity. */
  recordCount: number;
  /**
   * Builder fit from 0 to 1, comparable across events and jobs: an event's
   * Jev score (0 to 3) scaled down, or the highest accepted fit among a
   * field's openings. Orders results; absent when unknown.
   */
  builderFit?: number;
  /** Public words for field filtering that the fields above don't already carry. */
  searchText: string;
}

export interface PublicMapItem {
  id: string;
  kind: PublicMapItemKind;
  /** Domain object represented by this renderer item; `kind` remains the layer key. */
  objectType?: PublicMapObjectType;
  /** Canonical object route for an Organization aggregate. */
  organizationPath?: string;
  /** Layers that can surface this record without duplicating its map identity. */
  layers?: readonly PublicMapLayer[];
  title: string;
  organization: string;
  summary: string;
  locationLabel: string;
  facts: readonly string[];
  sourceName: string;
  sourceUrl: string | null;
  /** Every credited source supporting this object, including aggregate records. */
  sources?: readonly PublicMapSource[];
  detailPath: string | null;
  image: PublicMapImage | null;
  markerImage: PublicMapImage | null;
  date: string | null;
  /**
   * Every published date of a collapsed event series, ascending. `date` is the
   * next one; a search for a later window matches any of these.
   */
  occurrenceDates?: readonly string[];
  /** Buffalo-local host-published timing when the source provides a date. */
  eventTiming?: LocalEventTiming;
  /** An event's /events/topic/{slug} topics, as search_events files it. */
  topics?: readonly string[];
  freshnessLabel: string;
  /** Builder fit from 0 to 1, the same scale as jobs; orders results. */
  builderFit?: number;
  geometry: PublicMapGeometry | null;
  /** Truthful map positions for one identity that is active in several places. */
  mapPlacements?: readonly PublicMapPlacement[];
  /** Current source-owned openings attached to a stable hiring organization. */
  openings?: readonly PublicMapOpening[];
}

export interface PublicMapView {
  query: string;
  layers: PublicMapLayer[];
  selectedId: string | null;
}

export interface PublicMapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface PublicMapTemporalFocus {
  id: string;
  state: "happening" | "soon";
  label: string;
  progress: number;
}
