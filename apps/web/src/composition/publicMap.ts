import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import {
  getPublicMapFieldProjection,
  getPublicMapObjectInspectorProjection,
} from "@/map/data";
import type { PublicMapSpaceReference } from "@/map/types";
import { getPublicSpacesIndex } from "@/spaces/publicIndex";

async function loadPublicSpaceReferences() {
  const spaces = await listPublicSpaceProjections();
  const spacesByPlaceId = new Map<string, PublicMapSpaceReference>();
  for (const space of getPublicSpacesIndex()) {
    spacesByPlaceId.set(space.place.id, {
      slug: space.slug,
      name: space.displayName,
      status: space.status,
      statusLabel: space.statusLabel,
      href: space.links.detail,
    });
  }
  for (const space of spaces) {
    spacesByPlaceId.set(space.placeId, {
      slug: space.slug,
      name: space.displayName,
      status: "active",
      statusLabel: "Active Space",
      href: space.links.detail,
    });
  }
  return spacesByPlaceId;
}

/** Both public Map payloads resolve Space references through the same composition. */
export async function getPublicMapFieldProjectionWithPublishedSpaces(
  today = new Date().toISOString().slice(0, 10),
  generatedAt = new Date().toISOString(),
) {
  return getPublicMapFieldProjection(
    today,
    generatedAt,
    await loadPublicSpaceReferences(),
  );
}

export async function getPublicMapObjectInspectorWithPublishedSpaces(
  itemId: string,
) {
  const generatedAt = new Date().toISOString();
  return getPublicMapObjectInspectorProjection(
    itemId,
    generatedAt.slice(0, 10),
    generatedAt,
    await loadPublicSpaceReferences(),
  );
}
