import { after } from "next/server";

import { type SearchDemandSignal } from "./contracts";
import { countRecords, demandSignal, mayRecordDemand, publicVocabulary, SEARCH_DEMAND_COLLECTION } from "./signal";

import { ipIdentifier } from "@/lib/rateLimit";
import type { PublicSearchResponse } from "@/map/searchContract";
import type { PublicMapItem } from "@/map/types";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface RecorderDependencies {
  configured: () => boolean;
  schedule: (task: () => Promise<void>) => void;
  write: (signal: SearchDemandSignal) => Promise<void>;
  warn: (message: string) => void;
}

/**
 * Logs one public search's typed interpretation and result count after the
 * response is sent. Never blocks or fails a search.
 */
export function createDemandRecorder({
  configured,
  schedule,
  write,
  warn,
}: RecorderDependencies) {
  return function recordSearchDemand(
    request: Request,
    search: {
      response: PublicSearchResponse;
      items: readonly PublicMapItem[];
    },
  ): void {
    const { response } = search;
    if (!response.query || !mayRecordDemand(request.headers) || !configured()) {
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
      schedule(async () => {
        try {
          await write(signal);
        } catch (error) {
          warn(error instanceof Error ? error.message : "Unknown error");
        }
      });
    } catch (error) {
      warn(error instanceof Error ? error.message : "Unknown error");
    }
  };
}

export const recordSearchDemand = createDemandRecorder({
  configured: isFirebaseAdminConfigured,
  schedule: after,
  write: async (signal) => {
    await adminDb.collection(SEARCH_DEMAND_COLLECTION).add(signal);
  },
  warn: (message) =>
    logger.warn("Search demand was not recorded", { error: message }),
});
