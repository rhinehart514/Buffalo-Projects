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
  sourceIdsByItem?: Map<string, readonly string[]>,
): PublicMapItem[] {
  return buildPublicMapItems({
    jobs: projection.data.jobs,
    events: projection.data.events,
    spacesByPlaceId,
    sourceIdsByItem,
  });
}

/** Build the compact, public-safe payload consumed by the accountless map. */
export function getPublicMapItems(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
): PublicMapItem[] {
  return [...createPublicMapContext(today, generatedAt).items];
}

/** Compile the compact public field sent across the initial RSC boundary. */
export function getPublicMapFieldProjection(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
  additionalEvents: readonly BuffaloNowEvent[] = [],
): PublicMapFieldProjection {
  return projectMapField(
    createPublicMapContext(
      today,
      generatedAt,
      spacesByPlaceId,
      additionalEvents,
    ),
  );
}

function projectMapField(context: PublicMapContext): PublicMapFieldProjection {
  const { buffaloNow, items: mapItems } = context;
  const { generatedAt } = buffaloNow;
  const today = context.buffaloNow.data.asOf;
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
  return projectMapInspectors(
    createPublicMapContext(
      today,
      generatedAt,
      spacesByPlaceId,
      additionalEvents,
    ),
    itemIds,
  );
}

function projectMapInspectors(
  context: PublicMapContext,
  itemIds: readonly string[],
): ReadonlyMap<string, PublicMapObjectInspectorProjection | null> {
  const { buffaloNow } = context;
  const { generatedAt } = buffaloNow;
  const wanted = new Set(itemIds);
  const itemsById = new Map(
    context.items
      .filter((item) => wanted.has(item.id))
      .map((item) => [item.id, item]),
  );
  const inspect = (itemId: string) => {
    const item = itemsById.get(itemId);
    if (!item) {
      return null;
    }

    const sourceIds = new Set(context.sourceIdsByItem.get(item.id) ?? []);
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

export interface PublicMapContext {
  readonly buffaloNow: BuffaloNowProjection;
  readonly sourceProjection: BuffaloNowProjection;
  readonly sourceIdsByItem: ReadonlyMap<string, readonly string[]>;
  readonly items: readonly PublicMapItem[];
  field(): PublicMapFieldProjection;
  inspectors(
    itemIds: readonly string[],
  ): ReadonlyMap<string, PublicMapObjectInspectorProjection | null>;
}

export function createPublicMapContext(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  spacesByPlaceId?: ReadonlyMap<string, PublicMapSpaceReference>,
  additionalEvents: readonly BuffaloNowEvent[] = [],
): PublicMapContext {
  const buffaloNow = getBuffaloNowProjection(
    today,
    generatedAt,
    additionalEvents,
  );
  const sourceEvents = additionalEvents.length
    ? buffaloNow.data.events.slice(0, -additionalEvents.length)
    : buffaloNow.data.events;
  const sourceIds = new Set([
    ...buffaloNow.data.jobs.map((job) => job.sourceId),
    ...sourceEvents.map((event) => event.sourceId),
  ]);
  const sourceProjection: BuffaloNowProjection = {
    ...buffaloNow,
    evidence: buffaloNow.evidence.filter((entry) =>
      sourceIds.has(entry.sourceId),
    ),
    data: {
      ...buffaloNow.data,
      events: sourceEvents,
      counts: {
        ...buffaloNow.data.counts,
        upcomingEvents: new Set(
          sourceEvents.map((event) => event.seriesKey || event.id),
        ).size,
      },
    },
  };
  const sourceIdsByItem = new Map<string, readonly string[]>();
  const items = renderBuffaloNowMap(
    buffaloNow,
    spacesByPlaceId,
    sourceIdsByItem,
  );
  const context: PublicMapContext = {
    buffaloNow,
    sourceProjection,
    sourceIdsByItem,
    items,
    field: () => projectMapField(context),
    inspectors: (itemIds) => projectMapInspectors(context, itemIds),
  };
  return context;
}
