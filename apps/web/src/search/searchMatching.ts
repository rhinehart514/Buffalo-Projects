import { renderBuffaloNowMap } from "./data";
import { rankPublicMapItems } from "./publicSearch";
import type { PublicSearchIntent } from "./searchContract";
import { SEARCH_RETRIEVAL } from "./searchPolicy";
import { checkHits, searchCatalog } from "./searchResults";
import type { PublicMapItem, PublicMapLayer } from "./types";

import type { BuffaloNowProjection } from "@/queries/buffaloNow";

export function matchPublicSearch(
  items: readonly PublicMapItem[],
  intent: PublicSearchIntent,
  layers: readonly PublicMapLayer[],
  includeBroad: boolean,
) {
  const catalog = searchCatalog(items);
  const precise = checkHits(
    catalog,
    rankPublicMapItems(items, intent, layers),
    intent,
  );
  const widened = includeBroad
    ? checkHits(
        catalog,
        rankPublicMapItems(items, intent, layers, "broad").slice(
          0,
          SEARCH_RETRIEVAL.pool * SEARCH_RETRIEVAL.perOrganization,
        ),
        intent,
      )
    : [];
  return { catalog, precise, widened };
}

export function publicSearchInventory(projection: BuffaloNowProjection) {
  return renderBuffaloNowMap(projection);
}
