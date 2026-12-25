import { initials } from "@/components/ui/initials";
import type { PublicMapFieldItem, PublicMapGeometry } from "@/search/types";

export function mapGeometryLocationKey(geometry: PublicMapGeometry): string {
  return [
    geometry.precision,
    geometry.coordinates[0].toFixed(5),
    geometry.coordinates[1].toFixed(5),
    geometry.precision === "area" ? geometry.label : "",
  ].join(":");
}

export function markerInitials(
  item: Pick<PublicMapFieldItem, "kind" | "title" | "organization">,
): string {
  const name = item.kind === "job" ? item.title : item.organization;
  return initials(name.replace(/^Hosted by\s+/i, "")) || "•";
}

export function itemGeometries(
  item: Pick<PublicMapFieldItem, "geometry" | "mapPlacements"> | undefined,
): PublicMapGeometry[] {
  if (!item) {
    return [];
  }
  if (item.mapPlacements?.length) {
    return item.mapPlacements.map((placement) => placement.geometry);
  }
  return item.geometry ? [item.geometry] : [];
}
