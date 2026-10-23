import { defineQueryProjection } from "@buffalo/projection-contracts";

import {
  projectPublicMapFieldItem,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import { buildPublicMapItems } from "./publicMap";
import type { PublicMapItem, PublicMapSpaceReference } from "./types";

import {
  getBuffaloNowProjection,
  type BuffaloNowProjection,
  type BuffaloNowEvent,
} from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

/** Render a Buffalo Now read model as the accountless geographic surface. */
export function renderBuffaloNowMap(
  projection: BuffaloNowProjection,
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
): PublicMapItem[] {
  return buildPublicMapItems({
    jobs: projection.data.jobs,
    events: projection.data.events,
    spacesByPlaceId,
  });
}

/** Build the compact, public-safe payload consumed by the accountless map. */
export function getPublicMapItems(today = todayIso()): PublicMapItem[] {
  return renderBuffaloNowMap(getBuffaloNowProjection(today));
}

/** Compile the compact public field sent across the initial RSC boundary. */
export function getPublicMapFieldProjection(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
  additionalEvents: readonly BuffaloNowEvent[] = [],
): PublicMapFieldProjection {
  const buffaloNow = getBuffaloNowProjection(
    today,
    generatedAt,
    additionalEvents,
  );
  const mapItems = renderBuffaloNowMap(buffaloNow, spacesByPlaceId);
  const items = mapItems.map(projectPublicMapFieldItem);
  // The map shows one item per event series, so it cites only the sources of
  // the occurrences it shows; every job source stays cited as before.
  const jobSources = new Set(buffaloNow.data.jobs.map((job) => job.sourceId));
  const shownSources = new Set(
    mapItems
      .filter((item) => item.kind === "event")
      .flatMap((item) => (item.sources ?? []).map((source) => source.id)),
  );
  const evidence = buffaloNow.evidence.filter(
    (entry) =>
      jobSources.has(entry.sourceId) || shownSources.has(entry.sourceId),
  );
  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "public.buffalo-field",
    kind: "buffalo-field",
    version: "1.0.0",
    generatedAt,
    scope: { kind: "public" },
    evidence,
    data: {
      asOf: today,
      counts: {
        jobs: items.reduce(
          (total, item) => total + (item.kind === "job" ? item.recordCount : 0),
          0,
        ),
        events: items.filter((item) => item.kind === "event").length,
        places: items.filter((item) => item.layers?.includes("place")).length,
      },
      items,
      jobsEvidence: buffaloNow.data.jobsEvidence,
    },
  });
}

/** Resolve one already-public Map identity into its full Inspector read model. */
export function getPublicMapObjectInspectorProjection(
  itemId: string,
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
  additionalEvents: readonly BuffaloNowEvent[] = [],
): PublicMapObjectInspectorProjection | null {
  return (
    getPublicMapObjectInspectorProjections(
      [itemId],
      today,
      generatedAt,
      spacesByPlaceId,
      additionalEvents,
    ).get(itemId) ?? null
  );
}

/** Resolve several Map identities against one compiled Buffalo Now read. */
export function getPublicMapObjectInspectorProjections(
  itemIds: readonly string[],
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
  additionalEvents: readonly BuffaloNowEvent[] = [],
): ReadonlyMap<string, PublicMapObjectInspectorProjection | null> {
  const buffaloNow = getBuffaloNowProjection(
    today,
    generatedAt,
    additionalEvents,
  );
  const wanted = new Set(itemIds);
  const itemsById = new Map(
    renderBuffaloNowMap(buffaloNow, spacesByPlaceId)
      .filter((candidate) => wanted.has(candidate.id))
      .map((candidate) => [candidate.id, candidate]),
  );
  const inspect = (itemId: string) => {
    const item = itemsById.get(itemId);
    if (!item) {
      return null;
    }

    const sourceIds = new Set(
      item.kind === "event"
        ? buffaloNow.data.events
            .filter((event) => `event:${event.id}` === item.id)
            .map((event) => event.sourceId)
        : buffaloNow.data.jobs
            .filter((job) => job.organizationId === item.id)
            .map((job) => job.sourceId),
    );
    const evidence = buffaloNow.evidence.filter((entry) =>
      sourceIds.has(entry.sourceId),
    );
    if (evidence.length === 0) {
      return null;
    }

    return defineQueryProjection({
      contractVersion: "1.0.0",
      id: "public.object-inspector",
      kind: "object-inspector",
      version: "1.0.0",
      generatedAt,
      scope: { kind: "public" },
      evidence,
      data: { item },
    });
  };
  return new Map(itemIds.map((itemId) => [itemId, inspect(itemId)]));
}
