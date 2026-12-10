import type { DocumentReference } from "firebase-admin/firestore";

import { readPointer, snapshotSource } from "@/data/snapshotPointer";
import { currentEventRecords } from "@/events/liveRecords";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { checkDataFreshness, sendFreshnessAlert } from "@/ops/dataFreshness";
import {
  checkDeployLag,
  fetchMainFromGitHub,
  sendDeployLagAlert,
  type DeployLagResult,
} from "@/ops/deployLag";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const ALERT_DOC = "systemState/dataFreshnessAlert";
const DEPLOY_ALERT_DOC = "systemState/deployLagAlert";

/** Each alert keeps its own last-sent time, so one can't silence the other. */
function throttle(doc: DocumentReference) {
  return {
    lastAlertAt: async () => {
      const snapshot = await doc.get();
      // SAFETY: recordAlert below is the only writer of lastSentAt (an ISO string).
      const value = snapshot.get("lastSentAt") as string | undefined;
      return value ? new Date(value) : null;
    },
    recordAlert: async (at: Date) => {
      await doc.set({ lastSentAt: at.toISOString() }, { merge: true });
    },
  };
}

/**
 * What the refresh last published, so a stale alert can say whether the
 * refresh or the deploy stopped. Unreadable means the alert keeps its
 * refresh-first advice.
 */
async function readPublished(): Promise<Record<string, string>> {
  try {
    const source = snapshotSource();
    if (source.kind !== "storage") {
      return {};
    }
    const { firebaseSnapshotBackend } =
      await import("@/data/snapshotStoreFirebase");
    const pointer = await readPointer(await firebaseSnapshotBackend(source));
    return pointer
      ? { jobs: pointer.jobsGeneratedAt, events: pointer.eventsGeneratedAt }
      : {};
  } catch (error) {
    console.warn("Data freshness: snapshot store pointer unreadable", error);
    return {};
  }
}

// Cloud Scheduler calls this daily (scripts/schedule-crons.sh) with the cron
// secret. Anyone else is refused before it syncs events or spends the GitHub
// token on the deploy check.
export async function GET(request: Request): Promise<Response> {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  await syncLiveEvents();
  const { adminDb } = await import("@/services/firebaseAdmin");
  const now = new Date();
  let deploy: DeployLagResult | { status: "error" };
  try {
    deploy = await checkDeployLag({
      now,
      // BUILD_SHA is inlined at build time (next.config.mjs), not a runtime variable.
      env: { ...process.env, BUILD_SHA: process.env.BUILD_SHA },
      fetchMain: (deployedSha, token) =>
        fetchMainFromGitHub(deployedSha, token),
      ...throttle(adminDb.doc(DEPLOY_ALERT_DOC)),
      sendAlert: (lag) => sendDeployLagAlert(lag),
    });
    if (deploy.status === "lagging") {
      console.error("Deploy lag: production is not serving main", deploy);
    } else if (deploy.status === "unchecked") {
      console.warn(`Deploy lag unchecked: ${deploy.reason}`);
    }
  } catch (error) {
    // The freshness check still runs; the error stays in the function logs.
    console.error("Deploy lag check failed", error);
    deploy = { status: "error" };
  }
  try {
    const result = await checkDataFreshness({
      now,
      snapshots: [
        { name: "jobs", generatedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt },
        { name: "events", generatedAt: currentEventRecords().generatedAt },
      ],
      published: await readPublished(),
      ...throttle(adminDb.doc(ALERT_DOC)),
      sendAlert: (stale) => sendFreshnessAlert(stale),
    });
    if (result.stale) {
      console.error("Data freshness: serving stale snapshots", result);
    }
    const unhealthy = result.stale || deploy.status === "lagging";
    return buildJson({ ...result, deploy }, unhealthy ? 503 : 200);
  } catch (error) {
    console.error("Data freshness check failed", error);
    return buildJson({ error: "Freshness check unavailable", deploy }, 500);
  }
}
