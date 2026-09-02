import type {
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapItemKind,
} from "./types";

type PublicMapGeometryItem = PublicMapFieldItem | PublicMapItem;

function representedRecordCount(item: PublicMapGeometryItem): number {
  return "recordCount" in item
    ? item.recordCount
    : (item.openings?.length ?? 1);
}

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
  item: PublicMapGeometryItem,
  selectedId: string | null,
  hoveredId: string | null,
  geometry = item.geometry,
  count = representedRecordCount(item),
  featureId = item.id,
): PublicMapPointFeature | null {
  if (!geometry) {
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
    id: featureId,
    geometry: {
      type: "Point",
      coordinates: geometry.coordinates,
    },
    properties: {
      id: item.id,
      kind: item.kind,
      precision: geometry.precision,
      selected: item.id === selectedId,
      hovered: item.id === hoveredId,
      title: item.title,
      organization: item.organization,
      locationLabel: geometry.label,
      count,
      jobCount: item.kind === "job" ? count : 0,
      eventCount: item.kind === "event" ? 1 : 0,
      markerImage: item.markerImage
        ? publicMapMarkerImageId(item.markerImage.src)
        : "",
      initials: initials || "•",
    },
  };
}

function pointFeatures(
  item: PublicMapGeometryItem,
  selectedId: string | null,
  hoveredId: string | null,
): PublicMapPointFeature[] {
  if (!item.mapPlacements?.length) {
    const feature = pointFeature(item, selectedId, hoveredId);
    return feature ? [feature] : [];
  }
  return item.mapPlacements.flatMap((placement, index) => {
    const feature = pointFeature(
      item,
      selectedId,
      hoveredId,
      placement.geometry,
      placement.count,
      `${item.id}:placement:${index}`,
    );
    return feature ? [feature] : [];
  });
}

/**
 * A coarse location is one geographic claim. Keep it at its reviewed centroid
 * and account for every underlying record in the count instead of inventing
 * nearby coordinates for each identity.
 */
function aggregateAreaGroup(
  features: readonly PublicMapPointFeature[],
): PublicMapPointFeature {
  const sorted = [...features].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
  const first = sorted[0]!;
  return {
    ...first,
    properties: sorted.slice(1).reduce(
      (properties, feature) => ({
        ...properties,
        count: properties.count + feature.properties.count,
        jobCount: properties.jobCount + feature.properties.jobCount,
        eventCount: properties.eventCount + feature.properties.eventCount,
        selected: properties.selected || feature.properties.selected,
        hovered: properties.hovered || feature.properties.hovered,
      }),
      { ...first.properties, markerImage: "" },
    ),
  };
}

export function buildPublicMapFeatureCollections(
  items: readonly PublicMapGeometryItem[],
  selectedId: string | null,
  hoveredId: string | null = null,
): PublicMapFeatureCollections {
  const opportunityGroups = new Map<string, PublicMapPointFeature>();
  const anchors: PublicMapPointFeature[] = [];
  const areaGroups = new Map<string, PublicMapPointFeature[]>();
  const anchorLocations = new Set<string>();

  for (const item of items) {
    for (const feature of pointFeatures(item, selectedId, hoveredId)) {
      if (feature.properties.precision === "area") {
        const [longitude, latitude] = feature.geometry.coordinates;
        const key = `${longitude.toFixed(5)}:${latitude.toFixed(5)}:${feature.properties.locationLabel}`;
        const existing = areaGroups.get(key) ?? [];
        existing.push(feature);
        areaGroups.set(key, existing);
        continue;
      }
      if (item.kind === "venue") {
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
  }

  return {
    opportunities: collection([...opportunityGroups.values()]),
    anchors: collection(anchors),
    areas: collection([...areaGroups.values()].map(aggregateAreaGroup)),
  };
}
