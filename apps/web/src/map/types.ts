import type { LocalEventTiming } from "@/events/eventTiming";

export type PublicMapItemKind = "job" | "event" | "venue";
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
  opportunityKind: string;
  sector: string;
  workMode: string;
  employmentType: string;
  annualMinimumPay: number | null;
}

export interface PublicMapPlacement {
  geometry: PublicMapGeometry;
  /** Number of current source-owned records that name this geography. */
  count: number;
}

export interface PublicMapItem {
  id: string;
  kind: PublicMapItemKind;
  /** Layers that can surface this record without duplicating its map identity. */
  layers?: readonly PublicMapLayer[];
  title: string;
  organization: string;
  summary: string;
  locationLabel: string;
  facts: readonly string[];
  sourceName: string;
  sourceUrl: string | null;
  detailPath: string | null;
  image: PublicMapImage | null;
  markerImage: PublicMapImage | null;
  date: string | null;
  /** Buffalo-local host-published timing when the source provides a date. */
  eventTiming?: LocalEventTiming | null;
  freshnessLabel: string;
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
