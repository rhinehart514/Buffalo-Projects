import { buildJson } from "@/building/http";
import { EVENTS_SOURCE_GENERATED_AT } from "@/data/buffalo-events";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { checkDataFreshness, sendFreshnessAlert } from "@/ops/dataFreshness";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const ALERT_DOC = "systemState/dataFreshnessAlert";

// Vercel Cron calls this daily. The response holds only public snapshot
// timestamps, and alerts are throttled, so it needs no secret.
export async function GET(): Promise<Response> {
  const { adminDb } = await import("@/services/firebaseAdmin");
  const doc = adminDb.doc(ALERT_DOC);
  try {
    const result = await checkDataFreshness({
      now: new Date(),
      snapshots: [
        { name: "jobs", generatedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt },
        { name: "events", generatedAt: EVENTS_SOURCE_GENERATED_AT },
      ],
      lastAlertAt: async () => {
        const snapshot = await doc.get();
        const value = snapshot.get("lastSentAt") as string | undefined;
        return value ? new Date(value) : null;
      },
      recordAlert: async (at) => {
        await doc.set({ lastSentAt: at.toISOString() }, { merge: true });
      },
      sendAlert: (stale) => sendFreshnessAlert(stale),
    });
    if (result.stale) {
      console.error("Data freshness: serving stale snapshots", result);
    }
    return buildJson(result, result.stale ? 503 : 200);
  } catch (error) {
    console.error("Data freshness check failed", error);
    return buildJson({ error: "Freshness check unavailable" }, 500);
  }
}
