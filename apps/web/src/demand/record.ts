import { after } from "next/server";

import { type DemandSurface, type SearchDemandSignal } from "./contracts";
import {
  countRecords,
  demandSignal,
  mayRecordDemand,
  publicVocabulary,
  SEARCH_DEMAND_COLLECTION,
} from "./signal";

import { isLikelyBot } from "@/lib/botTraffic";
import { ipIdentifier } from "@/lib/http/rateLimit";
import type { PublicSearchResponse } from "@/map/searchContract";
import type { PublicMapItem } from "@/map/types";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";

interface RecorderDependencies {
  configured: () => boolean;
  schedule: (task: () => Promise<void>) => void;
  write: (signal: SearchDemandSignal) => Promise<void>;
  warn: (message: string) => void;
}

export interface SearchDemandInput {
  response: PublicSearchResponse;
  items: readonly PublicMapItem[];
  /** An explicit Ask, or the board's type-to-filter box. */
  surface: DemandSurface;
}

export type RecordSearchDemand = (
  request: Request,
  search: SearchDemandInput,
) => void;

/**
 * Logs one public search's typed interpretation and result count after the
 * response is sent. Never blocks or fails a search.
 */
export function createDemandRecorder({
  configured,
  schedule,
  write,
  warn,
}: RecorderDependencies): RecordSearchDemand {
  return function recordSearchDemand(request, search) {
    const { response } = search;
    if (
      !response.query ||
      !mayRecordDemand(request.headers) ||
      isLikelyBot(request.headers.get("user-agent")) ||
      !configured()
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
        surface: search.surface,
        query: response.query,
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
  // logger.warn is silent in production; a lost record must reach the logs.
  warn: (message) => console.warn(`[search-demand] not recorded: ${message}`),
});
