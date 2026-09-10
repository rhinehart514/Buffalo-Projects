import { listPublishedCohortSessions } from "@/cohorts/sessions";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { boundedRead } from "@/lib/boundedRead";
import {
  getPublicMapFieldProjection,
  renderBuffaloNowMap,
  getPublicMapObjectInspectorProjection,
} from "@/map/data";
import type { PublicMapSpaceReference } from "@/map/types";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getPublicSpacesIndex } from "@/spaces/publicIndex";

async function loadSessions() {
  const result = await boundedRead(listPublishedCohortSessions(), 1500);
  return result.status === "resolved" ? result.value : [];
}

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
    await loadSessions(),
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
    await loadSessions(),
  );
}

/** Search and initial Map discovery use the same published sessions and Space identities. */
export async function getPublicMapItemsWithPublishedSessions() {
  const now = new Date().toISOString();
  const [spaces, sessions] = await Promise.all([
    loadPublicSpaceReferences(),
    loadSessions(),
  ]);
  return renderBuffaloNowMap(
    getBuffaloNowProjection(now.slice(0, 10), now, sessions),
    spaces,
  );
}
