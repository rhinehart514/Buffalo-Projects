import type { PublicMapItem, PublicMapItemKind } from "./types";

export interface PublicMapPointProperties {
  id: string;
  kind: PublicMapItemKind;
  precision: "address" | "area";
  selected: boolean;
  hovered: boolean;
  title: string;
  organization: string;
  locationLabel: string;
  count: number;
  jobCount: number;
  eventCount: number;
  markerImage: string;
  initials: string;
}

export interface PublicMapPointFeature {
  type: "Feature";
  id: string;
  geometry: {
    type: "Point";
    coordinates: readonly [number, number];
  };
  properties: PublicMapPointProperties;
}

export interface PublicMapPointCollection {
  type: "FeatureCollection";
  features: PublicMapPointFeature[];
}

export interface PublicMapFeatureCollections {
  opportunities: PublicMapPointCollection;
  anchors: PublicMapPointCollection;
  areas: PublicMapPointCollection;
}

const GOLDEN_ANGLE_RADIANS = Math.PI * (3 - Math.sqrt(5));
const AREA_SPACING_DEGREES = 0.0045;

function collection(
  features: PublicMapPointFeature[],
): PublicMapPointCollection {
  return { type: "FeatureCollection", features };
}

export function publicMapMarkerImageId(source: string): string {
  let hash = 2_166_136_261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `bp-marker-${(hash >>> 0).toString(36)}`;
}

function pointFeature(
  item: PublicMapItem,
  selectedId: string | null,
  hoveredId: string | null,
): PublicMapPointFeature | null {
  if (!item.geometry) {
    return null;
  }
  const identityWords = (item.kind === "job" ? item.title : item.organization)
    .replace(/^Hosted by\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  const initials = identityWords
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase() ?? "")
    .join("");
  return {
    type: "Feature",
    id: item.id,
    geometry: {
      type: "Point",
      coordinates: item.geometry.coordinates,
    },
    properties: {
      id: item.id,
      kind: item.kind,
      precision: item.geometry.precision,
      selected: item.id === selectedId,
      hovered: item.id === hoveredId,
      title: item.title,
      organization: item.organization,
      locationLabel: item.geometry.label,
      count: item.openings?.length ?? 1,
      jobCount: item.openings?.length ?? (item.kind === "job" ? 1 : 0),
      eventCount: item.kind === "event" ? 1 : 0,
      markerImage: item.markerImage
        ? publicMapMarkerImageId(item.markerImage.src)
        : "",
      initials: initials || "•",
    },
  };
}

/**
 * Coarse locations are not exact pins, so give each stable identity a nearby
 * position inside the named area. The deterministic golden-angle layout keeps
 * every circle visible without implying a more precise source location.
 */
function spreadAreaGroup(
  features: readonly PublicMapPointFeature[],
): PublicMapPointFeature[] {
  if (features.length < 2) {
    return [...features];
  }

  const sorted = [...features].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
  const [originLongitude, originLatitude] = sorted[0]!.geometry.coordinates;
  const longitudeScale = Math.max(
    Math.cos((originLatitude * Math.PI) / 180),
    0.25,
  );

  return sorted.map((feature, index) => {
    const radius = AREA_SPACING_DEGREES * Math.sqrt(index + 0.5);
    const angle = index * GOLDEN_ANGLE_RADIANS;
    return {
      ...feature,
      geometry: {
        ...feature.geometry,
        coordinates: [
          originLongitude + (Math.cos(angle) * radius) / longitudeScale,
          originLatitude + Math.sin(angle) * radius,
        ],
      },
    };
  });
}

export function buildPublicMapFeatureCollections(
  items: readonly PublicMapItem[],
  selectedId: string | null,
  hoveredId: string | null = null,
): PublicMapFeatureCollections {
  const opportunityGroups = new Map<string, PublicMapPointFeature>();
  const anchors: PublicMapPointFeature[] = [];
  const areaGroups = new Map<string, PublicMapPointFeature[]>();
  const anchorLocations = new Set<string>();

  for (const item of items) {
    const feature = pointFeature(item, selectedId, hoveredId);
    if (!feature) {
      continue;
    }
    if (feature.properties.precision === "area") {
      const [longitude, latitude] = feature.geometry.coordinates;
      const key = `${longitude.toFixed(5)}:${latitude.toFixed(5)}:${feature.properties.locationLabel}`;
      const existing = areaGroups.get(key) ?? [];
      existing.push(feature);
      areaGroups.set(key, existing);
      continue;
    }
    if (item.kind === "venue" || item.kind === "cohort") {
      const anchorKey = feature.geometry.coordinates.join(":");
      if (anchorLocations.has(anchorKey)) {
        continue;
      }
      anchorLocations.add(anchorKey);
      anchors.push(feature);
    } else {
      const [longitude, latitude] = feature.geometry.coordinates;
      const opportunityKey = `${longitude.toFixed(5)}:${latitude.toFixed(5)}`;
      const existing = opportunityGroups.get(opportunityKey);
      if (existing) {
        existing.properties.count += feature.properties.count;
        existing.properties.jobCount += feature.properties.jobCount;
        existing.properties.eventCount += feature.properties.eventCount;
        existing.properties.selected ||= feature.properties.selected;
        existing.properties.hovered ||= feature.properties.hovered;
        if (
          !existing.properties.markerImage &&
          feature.properties.markerImage
        ) {
          existing.properties.markerImage = feature.properties.markerImage;
        }
      } else {
        opportunityGroups.set(opportunityKey, feature);
      }
    }
  }

  return {
    opportunities: collection([...opportunityGroups.values()]),
    anchors: collection(anchors),
    areas: collection([...areaGroups.values()].flatMap(spreadAreaGroup)),
  };
}
