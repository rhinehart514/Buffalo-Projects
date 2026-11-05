import { after } from "next/server";

import { type SearchDemandSignal } from "./contracts";
import {
  demandSignal,
  mayRecordDemand,
  SEARCH_DEMAND_COLLECTION,
} from "./signal";

import { isLikelyBot } from "@/lib/botTraffic";
import { ipIdentifier } from "@/lib/http/rateLimit";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";

interface RecorderDependencies {
  configured: () => boolean;
  schedule: (task: () => Promise<void>) => void;
  write: (signal: SearchDemandSignal) => Promise<void>;
  warn: (message: string) => void;
}

export type SearchDemandInput = Pick<
  Parameters<typeof demandSignal>[0],
  | "query"
  | "filters"
  | "mode"
  | "layers"
  | "resultCount"
  | "vocabulary"
  | "surface"
>;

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
    if (
      !search.query ||
      !mayRecordDemand(request.headers) ||
      isLikelyBot(request.headers.get("user-agent")) ||
      !configured()
    ) {
      return;
    }
    try {
      const signal = demandSignal({
        filters: search.filters,
        mode: search.mode,
        layers: search.layers,
        resultCount: search.resultCount,
        vocabulary: search.vocabulary,
        connection: `${ipIdentifier(request)}|${request.headers.get("user-agent") ?? ""}`,
        day: new Date().toISOString().slice(0, 10),
        surface: search.surface,
        query: search.query,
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
