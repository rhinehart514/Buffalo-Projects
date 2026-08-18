export type PublicMapItemKind = "job" | "event" | "venue" | "cohort";
export type PublicMapPrecision = "address" | "area";
export type PublicMapLayer = "job" | "event" | "place" | "cohort";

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
  detailPath: string;
  sourceUrl: string | null;
  locationLabel: string;
  compensation: string | null;
  deadline: string | null;
  freshnessLabel: string;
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
