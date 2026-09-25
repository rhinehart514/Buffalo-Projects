import { after } from "next/server";

import {
  countRecords,
  demandSignal,
  mayRecordDemand,
  publicVocabulary,
  SEARCH_DEMAND_COLLECTION,
} from "./signal";

import { ipIdentifier } from "@/lib/rateLimit";
import type { PublicSearchResponse } from "@/map/searchContract";
import type { PublicMapItem } from "@/map/types";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

function warn(error: unknown): void {
  logger.warn("Search demand was not recorded", {
    error: error instanceof Error ? error.message : "Unknown error",
  });
}

/**
 * Logs one public search's typed interpretation and result count after the
 * response is sent. Never blocks or fails a search.
 */
export function recordSearchDemand(
  request: Request,
  search: {
    response: PublicSearchResponse;
    items: readonly PublicMapItem[];
  },
): void {
  const { response } = search;
  if (
    !response.query ||
    !mayRecordDemand(request.headers) ||
    !isFirebaseAdminConfigured()
  ) {
    return;
  }
  try {
    const signal = demandSignal({
      filters: response.filters,
      mode: response.mode,
      layers: response.layers,
      resultCount: countRecords(response.results),
      vocabulary: publicVocabulary(search.items),
      connection: `${ipIdentifier(request)}|${request.headers.get("user-agent") ?? ""}`,
      day: new Date().toISOString().slice(0, 10),
    });
    after(() =>
      adminDb
        .collection(SEARCH_DEMAND_COLLECTION)
        .add(signal)
        .then(
          () => undefined,
          (error: unknown) => warn(error),
        ),
    );
  } catch (error) {
    warn(error);
  }
}
