/**
 * Sends a plan to IndexNow. A missing key skips it and a failure is reported
 * rather than thrown, so it never stops the refresh.
 */
import {
  buildIndexNowPayload,
  INDEXNOW_BATCH_LIMIT,
  INDEXNOW_KEY_ENV,
  readIndexNowKey,
  submitIndexNow,
  type Fetch,
  type KeyFileFetch,
} from "./indexNow";
import type { PendingPages } from "./pendingPages";
import type { SearchNotificationPlan } from "./plan";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

export interface NotifyDependencies {
  env: Readonly<Record<string, string | undefined>>;
  fetch: Fetch;
  fetchKeyFile: KeyFileFetch;
  log: (line: string) => void;
  /** Pages an earlier run couldn't send. Without it, only this plan's go. */
  pending?: PendingPages;
}

export type NotifyOutcome = "skipped" | "sent" | "failed" | "dry-run";

export async function notifySearchEngines(
  plan: Pick<SearchNotificationPlan, "indexNow">,
  options: { dryRun: boolean; siteUrl?: string },
  deps: NotifyDependencies,
): Promise<NotifyOutcome> {
  let urls: string[];
  try {
    // Kept even when a missing key makes this run skip delivery.
    if (!options.dryRun) {
      deps.pending?.add(plan.indexNow);
    }
    urls = [...new Set([...(deps.pending?.read() ?? []), ...plan.indexNow])];
  } catch (error) {
    deps.log(`indexnow: pending pages file failed: ${String(error)}`);
    return "failed";
  }
  if (options.dryRun) {
    deps.log(`indexnow: would submit ${urls.length} URLs`);
    for (const url of urls) {
      deps.log(`  ${url}`);
    }
    return "dry-run";
  }
  const key = readIndexNowKey(deps.env[INDEXNOW_KEY_ENV]);
  if (!key) {
    deps.log(`indexnow: ${INDEXNOW_KEY_ENV} is not set or invalid; skipping`);
    return "skipped";
  }
  if (!urls.length) {
    deps.log("indexnow: no changed URLs to submit");
    return "sent";
  }
  let failed = false;
  for (let offset = 0; offset < urls.length; offset += INDEXNOW_BATCH_LIMIT) {
    try {
      const payload = buildIndexNowPayload(
        urls.slice(offset, offset + INDEXNOW_BATCH_LIMIT),
        key,
        options.siteUrl ?? PUBLIC_SITE_URL,
      );
      const result = await submitIndexNow(
        payload,
        deps.fetch,
        deps.fetchKeyFile,
      );
      deps.log(`indexnow: ${result.message}`);
      if (result.status !== null && result.status < 300) {
        deps.pending?.accepted(payload.urlList);
      } else {
        failed = true;
      }
    } catch (error) {
      deps.log(`indexnow: ${String(error)}`);
      failed = true;
    }
  }
  return failed ? "failed" : "sent";
}
