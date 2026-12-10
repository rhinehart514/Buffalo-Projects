/**
 * Sends a notification plan to Google and IndexNow. Each engine is optional:
 * a missing credential logs one line and skips it, and an engine's failure is
 * reported rather than thrown so one never blocks the other.
 */
import {
  fetchAccessToken,
  GOOGLE_INDEXING_ENV,
  publishGoogleNotifications,
  readServiceAccount,
  type Fetch,
} from "./google";
import {
  buildIndexNowPayload,
  INDEXNOW_KEY_ENV,
  INDEXNOW_BATCH_LIMIT,
  readIndexNowKey,
  submitIndexNow,
  type KeyFileFetch,
} from "./indexNow";
import type { GoogleNotification } from "./notificationContract";
import type { SearchNotificationPlan } from "./plan";
import { scheduleGoogleBatch, type SentLog } from "./sentLog";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";

export interface NotifyDependencies {
  env: Readonly<Record<string, string | undefined>>;
  fetch: Fetch;
  fetchKeyFile: KeyFileFetch;
  log: (line: string) => void;
  now?: Date;
  /**
   * What Google has already accepted. With it, each run also works through
   * never-sent job pages and pending deletions; without it, only the diff.
   */
  sentLog?: SentLog;
  /** Google's publish quota per day, if raised above the default 200. */
  googleDailyLimit?: number;
}

export interface NotifyOutcome {
  google: "skipped" | "sent" | "failed" | "dry-run";
  indexNow: "skipped" | "sent" | "failed" | "dry-run";
}

async function notifyGoogle(
  plan: SearchNotificationPlan,
  dryRun: boolean,
  deps: NotifyDependencies,
): Promise<NotifyOutcome["google"]> {
  const sentLog = deps.sentLog;
  const changed = [...plan.google.notifications, ...plan.google.deferred];
  let pending: GoogleNotification[] = [];
  try {
    // Retain the diff even when missing credentials make this run skip delivery.
    if (!dryRun) {
      sentLog?.stageGoogle?.(changed);
    }
    pending = sentLog?.pendingGoogle?.() ?? [];
  } catch (error) {
    deps.log(`google: pending notification store failed: ${String(error)}`);
    return "failed";
  }
  const changes = [
    ...new Map(
      [...pending, ...changed].map((item) => [item.url, item]),
    ).values(),
  ];
  const batch = sentLog
    ? scheduleGoogleBatch(
        {
          changes,
          eligible: plan.google.eligible,
          indexable: new Set(plan.google.indexable),
          sent: sentLog.read(),
        },
        { now: deps.now, limit: deps.googleDailyLimit },
      )
    : null;
  const notifications = batch?.notifications ?? plan.google.notifications;
  const deferred = batch?.deferred ?? plan.google.deferred;
  if (batch) {
    deps.log(
      `google: sent log has ${batch.backlogRemaining + notifications.filter((item) => item.reason === "backlog").length} never-sent job pages; this run takes ${notifications.length}, ${batch.backlogRemaining} left after it`,
    );
  }
  if (dryRun) {
    deps.log(
      `google: would publish ${notifications.length} (${deferred.length} over the daily limit)`,
    );
    for (const { type, reason, url } of notifications) {
      deps.log(`  ${type} ${reason} ${url}`);
    }
    return "dry-run";
  }
  const read = readServiceAccount(deps.env[GOOGLE_INDEXING_ENV]);
  if (read.status === "invalid") {
    deps.log(`google: ${GOOGLE_INDEXING_ENV} is unreadable: ${read.message}`);
    return "failed";
  }
  if (read.status === "missing") {
    deps.log(`google: ${GOOGLE_INDEXING_ENV} is not set; skipping`);
    return "skipped";
  }
  if (notifications.length === 0) {
    deps.log("google: no job page changes to publish");
    return "sent";
  }
  try {
    const token = await fetchAccessToken(read.account, deps.fetch, deps.now);
    const result = await publishGoogleNotifications(
      notifications,
      token,
      deps.fetch,
      ({ url, type, postedAt, reason }) => {
        sentLog?.append([
          {
            url,
            type,
            sentAt: (deps.now ?? new Date()).toISOString(),
            postedAt,
            reason,
          },
        ]);
        sentLog?.acknowledgeGoogle?.(url);
      },
    );
    deps.log(
      `google: published ${result.sent}/${notifications.length}, ${result.failed.length} failed, ${deferred.length} over the daily limit`,
    );
    for (const failure of result.failed.slice(0, 5)) {
      deps.log(`  failed ${failure.status} ${failure.url}: ${failure.message}`);
    }
    if (result.stoppedBy) {
      deps.log(`google: stopped early, ${result.stoppedBy}`);
    }
    return result.failed.length === 0 ? "sent" : "failed";
  } catch (error) {
    deps.log(`google: ${String(error)}`);
    return "failed";
  }
}

async function notifyIndexNow(
  plan: SearchNotificationPlan,
  dryRun: boolean,
  deps: NotifyDependencies,
  siteUrl: string,
): Promise<NotifyOutcome["indexNow"]> {
  let urls: string[];
  try {
    if (!dryRun) {
      deps.sentLog?.stageIndexNow?.(plan.indexNow);
    }
    urls = [
      ...new Set([
        ...(deps.sentLog?.pendingIndexNow?.() ?? []),
        ...plan.indexNow,
      ]),
    ];
  } catch (error) {
    deps.log(`indexnow: pending notification store failed: ${String(error)}`);
    return "failed";
  }
  const key = readIndexNowKey(deps.env[INDEXNOW_KEY_ENV]);
  if (dryRun) {
    deps.log(`indexnow: would submit ${urls.length} URLs`);
    for (const url of urls) {
      deps.log(`  ${url}`);
    }
    return "dry-run";
  }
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
    const batch = urls.slice(offset, offset + INDEXNOW_BATCH_LIMIT);
    try {
      const payload = buildIndexNowPayload(batch, key, siteUrl);
      const result = await submitIndexNow(
        payload,
        deps.fetch,
        deps.fetchKeyFile,
      );
      deps.log(`indexnow: ${result.message}`);
      if (result.status !== null && result.status < 300) {
        deps.sentLog?.acknowledgeIndexNow?.(payload.urlList);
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

export async function notifySearchEngines(
  plan: SearchNotificationPlan,
  options: { dryRun: boolean; siteUrl?: string },
  deps: NotifyDependencies,
): Promise<NotifyOutcome> {
  return {
    google: await notifyGoogle(plan, options.dryRun, deps),
    indexNow: await notifyIndexNow(
      plan,
      options.dryRun,
      deps,
      options.siteUrl ?? PUBLIC_SITE_URL,
    ),
  };
}
