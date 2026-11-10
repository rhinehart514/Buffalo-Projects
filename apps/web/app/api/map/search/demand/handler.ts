import { z } from "zod";

import { recordSearchDemand, type RecordSearchDemand } from "@/demand/record";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { nextResponse } from "@/lib/http/response";
import {
  filterPublicMapFieldItems,
  projectPublicMapFieldItem,
} from "@/map/projections";
import { LOCAL_ONLY_JEV, searchPublicMap } from "@/map/publicSearchJev";
import { PublicMapLayerSchema } from "@/map/searchContract";
import { observePublicMapSearch } from "@/map/searchObservation";
import type { PublicMapItem } from "@/map/types";

const MAX_BODY_BYTES = 1_024;

/** What the board's search box shows after the visitor stops typing. */
const FilterSearchSchema = z
  .object({
    query: z.string().trim().min(2).max(240),
    layers: z
      .array(PublicMapLayerSchema)
      .min(1)
      .max(PublicMapLayerSchema.options.length)
      .transform((layers) => [...new Set(layers)])
      .default([...PublicMapLayerSchema.options]),
  })
  .strict();

interface SearchDemandBeaconDependencies {
  /** True when this connection may record another search now. */
  admit: (request: Request) => Promise<boolean>;
  getItems: () => readonly PublicMapItem[] | Promise<readonly PublicMapItem[]>;
  record?: RecordSearchDemand;
}

/**
 * POST /api/map/search/demand
 *
 * Most people search the board by typing into the box and reading the
 * filtered list; they never press Enter, so `/api/map/search` never sees
 * them. Once the typed text settles, the box reports it here. The server
 * reads it with the same local interpreter Ask falls back to and records the
 * same typed demand signal, marked `filter`. Answers 204 with no body either
 * way: the visitor's page never waits on or reacts to measurement.
 */
export function createSearchDemandBeaconHandler({
  admit,
  getItems,
  record = recordSearchDemand,
}: SearchDemandBeaconDependencies) {
  return async function handleSearchDemandBeacon(request: Request) {
    const done = nextResponse(null, {
      status: 204,
      headers: { "Cache-Control": CACHE_CONTROL.noStore },
    });
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return done;
    }
    let rawBody: unknown;
    try {
      rawBody = await readJsonBody(request);
    } catch {
      return done;
    }
    const parsed = FilterSearchSchema.safeParse(rawBody);
    if (!parsed.success || !(await admit(request))) {
      return done;
    }
    const items = await getItems();
    const response = await searchPublicMap(
      { ...parsed.data, history: [], limit: 200 },
      items,
      // A filter search never spends Jev.
      LOCAL_ONLY_JEV,
    );
    const observation = observePublicMapSearch(response, items, "filter");
    const visible = filterPublicMapFieldItems(
      items.map(projectPublicMapFieldItem),
      parsed.data,
    );
    record(request, {
      ...observation,
      resultCount: visible.reduce((total, item) => total + item.recordCount, 0),
    });
    return done;
  };
}
