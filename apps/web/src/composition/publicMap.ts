import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { boundedRead } from "@/lib/boundedRead";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { createPublicMapContext } from "@/map/data";
import type { PublicMapSpaceReference } from "@/map/types";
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

export async function loadPublishedMapContext(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  sources: PublicMapSources = liveSources,
  eventContext?: EventReadContext,
) {
  await ensureOrganizationRecord();
  const capturedEvents = eventContext ?? (await readEventContext(today));
  const [spaces, sessions] = await Promise.all([
    loadPublicSpaceReferences(sources),
    loadSessions(sources),
  ]);
  return createPublicMapContext(
    today,
    generatedAt,
    spaces,
    sessions,
    capturedEvents.events,
  );
}

export async function getPublicMapFieldProjectionWithPublishedSpaces(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  sources: PublicMapSources = liveSources,
) {
  return (await loadPublishedMapContext(today, generatedAt, sources)).field();
}

export async function getPublicMapObjectInspectorWithPublishedSpaces(
  itemId: string,
  sources: PublicMapSources = liveSources,
) {
  return (
    (await loadPublishedMapContext(undefined, undefined, sources))
      .inspectors([itemId])
      .get(itemId) ?? null
  );
}

export async function getPublicMapObjectInspectorsWithPublishedSpaces(
  itemIds: readonly string[],
  sources: PublicMapSources = liveSources,
) {
  return (
    await loadPublishedMapContext(undefined, undefined, sources)
  ).inspectors(itemIds);
}

export async function getPublicMapItemsWithPublishedSessions(
  sources: PublicMapSources = liveSources,
) {
  return [
    ...(await loadPublishedMapContext(undefined, undefined, sources)).items,
  ];
}
