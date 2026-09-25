import { after } from "next/server";

import {
  countRecords,
  demandSignal,
  mayRecordDemand,
  publicVocabulary,
  SEARCH_DEMAND_COLLECTION,
} from "./signal";

import { ipIdentifier } from "@/lib/rateLimit";
import type {
  PublicSearchIntent,
  PublicSearchMatch,
  PublicSearchMode,
} from "@/map/publicSearch";
import type { PublicMapItem, PublicMapLayer } from "@/map/types";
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
    intent: PublicSearchIntent;
    mode: PublicSearchMode;
    layers: readonly PublicMapLayer[];
    matches: readonly PublicSearchMatch[];
    items: readonly PublicMapItem[];
  },
): void {
  if (
    !search.intent.query ||
    !mayRecordDemand(request.headers) ||
    !isFirebaseAdminConfigured()
  ) {
    return;
  }
  try {
    const signal = demandSignal({
      intent: search.intent,
      mode: search.mode,
      layers: search.layers,
      resultCount: countRecords(search.matches, search.items),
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
