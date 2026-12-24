import { type SearchDemandSignal } from "./contracts";
import {
  demandSignal,
  mayRecordDemand,
  SEARCH_DEMAND_COLLECTION,
} from "./signal";

import { isLikelyBotRequest } from "@/lib/botTraffic";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { ipIdentifier } from "@/services/http/rateLimit";

interface RecorderDependencies {
  configured: () => boolean;
  /** Runs the write; a returned promise is awaited by the caller, bounded. */
  schedule: (task: () => Promise<void>) => Promise<void> | void;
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
) => Promise<void> | void;

/** The longest a search waits on its demand record. */
export const DEMAND_BUDGET_MS = 1500;

/**
 * Logs one public search's typed interpretation and result count. Never
 * fails a search; the caller waits on the returned promise at most
 * DEMAND_BUDGET_MS (`within`).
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
      isLikelyBotRequest(request.headers) ||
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
      return schedule(async () => {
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
  // Before the response: work left for `after()` never finishes on App
  // Hosting, which recorded no search from 2026-11-30 to 2026-12-19.
  schedule: (task) => task(),
  write: async (signal) => {
    await adminDb.collection(SEARCH_DEMAND_COLLECTION).add(signal);
  },
  // A tagged line, so a lost record can be found in the logs.
  warn: (message) => console.warn(`[search-demand] not recorded: ${message}`),
});
