import { rankPublicMapItems } from "./publicSearch";
import type { PublicSearchIntent } from "./searchContract";
import { checkHits, searchCatalog } from "./searchResults";
import type { PublicMapItem, PublicMapLayer } from "./types";

/** How many hits a judge reads, and how many may come from one organization. */
export const SEARCH_RETRIEVAL = {
  pool: 40,
  perOrganization: 3,
} as const;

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
