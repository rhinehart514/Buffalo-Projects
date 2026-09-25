import type { z } from "zod";

import type { PublicJobAttributesSchema } from "@/jobs/publicJobSchema";
import type { BuffaloNowEvent } from "@/queries/buffaloNow";

type LocalEventTiming = BuffaloNowEvent["timing"];

export type PublicMapItemKind = "job" | "event" | "venue";
export type PublicMapObjectType = "organization" | "event" | "place";
export type PublicMapPrecision = "address" | "area";
export type PublicMapLayer = "job" | "event" | "place";

export interface PublicMapGeometry {
  coordinates: readonly [longitude: number, latitude: number];
  precision: PublicMapPrecision;
  label: string;
  provider: "openstreetmap-nominatim" | "us-census-geocoder" | "curated-area";
  confidence: number;
  verifiedAt: string;
}

export interface PublicMapImage {
  src: string;
  alt: string;
  sourceUrl: string | null;
}

/**
 * The job contract's filterable attributes: each value is stated in the
 * posting ("posting") or a Jev classification past its gate ("classified").
 */
export type PublicMapOpeningAttributes = Omit<
  z.infer<typeof PublicJobAttributesSchema>,
  "builderFit"
>;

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
  attributes: PublicMapOpeningAttributes;
  /** Accepted Jev builder fit from 0 to 1, or null when unknown. */
  builderFit: number | null;
  /** Skill, tool, and license tags read from the posting. */
  skills: readonly string[];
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

export interface PublicMapSpaceReference {
  readonly slug: string;
  readonly name: string;
  readonly status: "planned" | "active";
  readonly statusLabel: string;
  readonly href: string;
}

/** Compact, public-safe record used by the initial Map field and results rail. */
export interface PublicMapFieldItem {
  id: string;
  kind: PublicMapItemKind;
  /** Domain object represented by this renderer item; `kind` remains the layer key. */
  objectType?: PublicMapObjectType;
  /** Canonical object route for an Organization aggregate. */
  organizationPath?: string;
  layers?: readonly PublicMapLayer[];
  title: string;
  organization: string;
  locationLabel: string;
  markerImage: PublicMapImage | null;
  date: string | null;
  eventTiming?: LocalEventTiming;
  eventDateLabel: string | null;
  /** Reviewed Buffalo Projects relationship at the canonical Event Place. */
  space?: PublicMapSpaceReference;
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
  /** Precompiled public facts used by accountless field filtering. */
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
  /** Buffalo-local host-published timing when the source provides a date. */
  eventTiming?: LocalEventTiming;
  freshnessLabel: string;
  /** Builder fit from 0 to 1, the same scale as jobs; orders results. */
  builderFit?: number;
  /** Reviewed Buffalo Projects relationship at the canonical Event Place. */
  space?: PublicMapSpaceReference;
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
