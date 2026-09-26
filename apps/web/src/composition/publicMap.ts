import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { boundedRead } from "@/lib/boundedRead";
import {
  getPublicMapFieldProjection,
  renderBuffaloNowMap,
  getPublicMapObjectInspectorProjection,
  getPublicMapObjectInspectorProjections,
} from "@/map/data";
import type { PublicMapSpaceReference } from "@/map/types";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getPublicSpacesIndex } from "@/spaces/publicIndex";
import { todayIso } from "@/time/buffaloDate";

interface PublicMapSources {
  listSpaces: typeof listPublicSpaceProjections;
  listSessions: typeof listPublishedCohortSessions;
}

const liveSources: PublicMapSources = {
  listSpaces: listPublicSpaceProjections,
  listSessions: listPublishedCohortSessions,
};

async function loadSessions(sources: PublicMapSources) {
  const result = await boundedRead(sources.listSessions(), 1500);
  return result.status === "resolved" ? result.value : [];
}

async function loadPublicSpaceReferences(sources: PublicMapSources) {
  const spaces = await sources.listSpaces();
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
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  sources: PublicMapSources = liveSources,
) {
  return getPublicMapFieldProjection(
    today,
    generatedAt,
    await loadPublicSpaceReferences(sources),
    await loadSessions(sources),
  );
}

export async function getPublicMapObjectInspectorWithPublishedSpaces(
  itemId: string,
  sources: PublicMapSources = liveSources,
) {
  const generatedAt = new Date().toISOString();
  return getPublicMapObjectInspectorProjection(
    itemId,
    todayIso(),
    generatedAt,
    await loadPublicSpaceReferences(sources),
    await loadSessions(sources),
  );
}

/** Resolve several Map identities with one read of published Spaces and sessions. */
export async function getPublicMapObjectInspectorsWithPublishedSpaces(
  itemIds: readonly string[],
  sources: PublicMapSources = liveSources,
) {
  const [spaces, sessions] = await Promise.all([
    loadPublicSpaceReferences(sources),
    loadSessions(sources),
  ]);
  return getPublicMapObjectInspectorProjections(
    itemIds,
    todayIso(),
    new Date().toISOString(),
    spaces,
    sessions,
  );
}

/** Search and initial Map discovery use the same published sessions and Space identities. */
export async function getPublicMapItemsWithPublishedSessions(
  sources: PublicMapSources = liveSources,
) {
  const now = new Date().toISOString();
  const [spaces, sessions] = await Promise.all([
    loadPublicSpaceReferences(sources),
    loadSessions(sources),
  ]);
  return renderBuffaloNowMap(
    getBuffaloNowProjection(todayIso(), now, sessions),
    spaces,
  );
}
