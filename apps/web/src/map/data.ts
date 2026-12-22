import {
  projectPublicMapFieldItem,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import { buildPublicMapItems } from "./publicMap";
import type { PublicMapItem } from "./types";

import {
  getBuffaloNowProjection,
  type BuffaloNowProjection,
} from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

/** Render a Buffalo Now read model as the accountless geographic surface. */
export function renderBuffaloNowMap(
  projection: BuffaloNowProjection,
  sourceIdsByItem?: Map<string, readonly string[]>,
): PublicMapItem[] {
  return buildPublicMapItems({
    jobs: projection.data.jobs,
    events: projection.data.events,
    sourceIdsByItem,
  });
}

/** Every published job and every dated event, for agents' plain-language search. */
export function publicSearchItems(
  projection: BuffaloNowProjection = getBuffaloNowProjection(),
): PublicMapItem[] {
  return buildPublicMapItems({
    jobs: projection.data.jobs,
    events: projection.data.events,
    eachDate: true,
  });
}

function projectMapField(context: PublicMapContext): PublicMapFieldProjection {
  const { sourceProjection: buffaloNow, items: mapItems } = context;
  const { generatedAt } = buffaloNow;
  const today = buffaloNow.data.asOf;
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
  return {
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
  };
}

function projectMapInspectors(
  context: PublicMapContext,
  itemIds: readonly string[],
): ReadonlyMap<string, PublicMapObjectInspectorProjection | null> {
  const { sourceProjection: buffaloNow } = context;
  const { generatedAt } = buffaloNow;
  const wanted = new Set(itemIds);
  const itemsById = new Map(
    context.items
      .filter((item) => wanted.has(item.id))
      .map((item) => [item.id, item]),
  );
  const inspect = (
    itemId: string,
  ): PublicMapObjectInspectorProjection | null => {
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

    return {
      contractVersion: "1.0.0",
      id: "public.object-inspector",
      kind: "object-inspector",
      version: "1.0.0",
      generatedAt,
      scope: { kind: "public" },
      evidence,
      data: { item },
    };
  };
  return new Map(itemIds.map((itemId) => [itemId, inspect(itemId)]));
}

export interface PublicMapContext {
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
  publishedEvents?: Parameters<typeof getBuffaloNowProjection>[3],
): PublicMapContext {
  const sourceProjection = getBuffaloNowProjection(
    today,
    generatedAt,
    [],
    publishedEvents,
  );
  const sourceIdsByItem = new Map<string, readonly string[]>();
  const items = renderBuffaloNowMap(sourceProjection, sourceIdsByItem);
  const context: PublicMapContext = {
    sourceProjection,
    sourceIdsByItem,
    items,
    field: () => projectMapField(context),
    inspectors: (itemIds) => projectMapInspectors(context, itemIds),
  };
  return context;
}
