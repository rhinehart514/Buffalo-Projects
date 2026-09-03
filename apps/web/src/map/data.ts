import { defineQueryProjection } from "@buffalo/projection-contracts";

import {
  projectPublicMapFieldItem,
  type PublicMapFieldProjection,
  type PublicMapObjectInspectorProjection,
} from "./projections";
import { buildPublicMapItems } from "./publicMap";
import type { PublicMapItem } from "./types";
import type { PublicMapSpaceReference } from "./types";

import {
  getBuffaloNowProjection,
  type BuffaloNowProjection,
} from "@/queries/buffaloNow";
import { listPublicSpaceProjections } from "@/spaces/publicResolver";

/** Render a Buffalo Now read model as the accountless geographic surface. */
export function renderBuffaloNowMap(
  projection: BuffaloNowProjection,
): PublicMapItem[] {
  return buildPublicMapItems({
    jobs: projection.data.jobs,
    events: projection.data.events,
  });
}

/** Build the compact, public-safe payload consumed by the accountless map. */
export function getPublicMapItems(
  today = new Date().toISOString().slice(0, 10),
): PublicMapItem[] {
  return renderBuffaloNowMap(getBuffaloNowProjection(today));
}

/** Compile the compact public field sent across the initial RSC boundary. */
export function getPublicMapFieldProjection(
  today = new Date().toISOString().slice(0, 10),
  generatedAt = new Date().toISOString(),
): PublicMapFieldProjection {
  const buffaloNow = getBuffaloNowProjection(today, generatedAt);
  const items = renderBuffaloNowMap(buffaloNow).map(projectPublicMapFieldItem);
  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "public.buffalo-field",
    kind: "buffalo-field",
    version: "1.0.0",
    generatedAt,
    scope: { kind: "public" },
    evidence: buffaloNow.evidence,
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
    },
  });
}

/** Load persisted public Spaces before building Event-to-Place map links. */
export async function getPublicMapFieldProjectionWithPublishedSpaces(
  today = new Date().toISOString().slice(0, 10),
  generatedAt = new Date().toISOString(),
): Promise<PublicMapFieldProjection> {
  const buffaloNow = getBuffaloNowProjection(today, generatedAt);
  const spaces = await listPublicSpaceProjections();
  const spacesByPlaceId = new Map<string, PublicMapSpaceReference>(
    spaces.map((space) => [
      space.placeId,
      {
        slug: space.slug,
        name: space.displayName,
        status: "active",
        statusLabel: "Active Space",
        href: space.links.detail,
      },
    ]),
  );
  const items = buildPublicMapItems({
    jobs: buffaloNow.data.jobs,
    events: buffaloNow.data.events,
    spacesByPlaceId,
  }).map(projectPublicMapFieldItem);
  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "public.buffalo-field",
    kind: "buffalo-field",
    version: "1.0.0",
    generatedAt,
    scope: { kind: "public" },
    evidence: buffaloNow.evidence,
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
    },
  });
}

/** Resolve one already-public Map identity into its full Inspector read model. */
export function getPublicMapObjectInspectorProjection(
  itemId: string,
  today = new Date().toISOString().slice(0, 10),
  generatedAt = new Date().toISOString(),
): PublicMapObjectInspectorProjection | null {
  const buffaloNow = getBuffaloNowProjection(today, generatedAt);
  const item = renderBuffaloNowMap(buffaloNow).find(
    (candidate) => candidate.id === itemId,
  );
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
}
