import { rankPublicMapItems } from "./publicSearch";
import { RERANK } from "./publicSearchJev";
import type { PublicSearchIntent } from "./searchContract";
import { checkHits, searchCatalog } from "./searchResults";
import type { PublicMapItem, PublicMapLayer } from "./types";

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
          RERANK.pool * RERANK.perOrganization,
        ),
        intent,
      )
    : [];
  return { catalog, precise, widened };
}
