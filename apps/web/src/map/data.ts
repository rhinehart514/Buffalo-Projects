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

function projectMapField(context: PublicMapContext): PublicMapFieldProjection {
  const { buffaloNow, items: mapItems } = context;
  const { generatedAt } = buffaloNow;
  const today = context.buffaloNow.data.asOf;
  const items = mapItems.map(projectPublicMapFieldItem);
  // The map shows one item per event series, so cite only the sources of
  // displayed occurrences while retaining attribution for every job source.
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
  publishedEvents?: Parameters<typeof getBuffaloNowProjection>[3],
): PublicMapContext {
  const sourceProjection = getBuffaloNowProjection(
    today,
    generatedAt,
    [],
    publishedEvents,
  );
  const events = [
    ...sourceProjection.data.events,
    ...additionalEvents.map((event) => ({ ...event })),
  ];
  const evidence = [
    ...sourceProjection.evidence,
    ...additionalEvents.map((event) => ({
      sourceId: event.sourceId,
      observedAt: event.checkedAt.includes("T")
        ? event.checkedAt
        : new Date(`${event.checkedAt}T00:00:00.000Z`).toISOString(),
    })),
  ];
  const buffaloNow: BuffaloNowProjection = defineQueryProjection({
    ...sourceProjection,
    evidence: [
      ...new Map(
        evidence.map((entry) => [
          `${entry.sourceId}:${entry.observedAt}`,
          entry,
        ]),
      ).values(),
    ],
    data: {
      ...sourceProjection.data,
      events,
      counts: {
        ...sourceProjection.data.counts,
        upcomingEvents: new Set(
          events.map((event) => event.seriesKey || event.id),
        ).size,
      },
    },
  });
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
