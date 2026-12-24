/**
 * The daily refresh runs on a maintainer's machine, so nothing else notices
 * when it stops. Production checks the age of the snapshots it is serving and
 * emails the maintainers once they are older than the limit. An alert is sent
 * at most once per quiet period, so repeated calls can't flood an inbox.
 */
import { sendOperationalAlert, sendAfterQuietPeriod } from "./alerts";

import { HOUR_MS } from "@/time/duration";

export const STALE_AFTER_HOURS = 36;
export const ALERT_QUIET_HOURS = 20;

export interface SnapshotAge {
  name: "jobs" | "events";
  generatedAt: string;
  ageHours: number;
  stale: boolean;
  /**
   * The snapshot store holds a newer version than production serves: the
   * refresh did its job and the deploy didn't (11/5-11/8).
   */
  publishedGeneratedAt: string | null;
}

export interface FreshnessDependencies {
  now: Date;
  snapshots: { name: SnapshotAge["name"]; generatedAt: string }[];
  /** generatedAt per snapshot in the store's current pointer, when readable. */
  published?: Partial<Record<SnapshotAge["name"], string>>;
  lastAlertAt: () => Promise<Date | null>;
  sendAlert: (stale: SnapshotAge[]) => Promise<void>;
  recordAlert: (at: Date) => Promise<void>;
}

export interface FreshnessResult {
  snapshots: SnapshotAge[];
  stale: boolean;
  alert: "not-needed" | "sent" | "already-sent";
}

export async function checkDataFreshness(
  deps: FreshnessDependencies,
): Promise<FreshnessResult> {
  const snapshots = deps.snapshots.map(({ name, generatedAt }) => {
    const parsed = Date.parse(generatedAt);
    const ageHours = Number.isNaN(parsed)
      ? Number.POSITIVE_INFINITY
      : (deps.now.getTime() - parsed) / HOUR_MS;
    const published = deps.published?.[name];
    const newer =
      published !== undefined &&
      Date.parse(published) > (Number.isNaN(parsed) ? 0 : parsed);
    return {
      name,
      generatedAt,
      ageHours: Math.round(ageHours * 10) / 10,
      stale: ageHours > STALE_AFTER_HOURS,
      publishedGeneratedAt: newer ? published : null,
    };
  });
  const stale = snapshots.filter((snapshot) => snapshot.stale);
  if (stale.length === 0) {
    return { snapshots, stale: false, alert: "not-needed" };
  }

  const alert = await sendAfterQuietPeriod({
    ...deps,
    quietHours: ALERT_QUIET_HOURS,
    send: () => deps.sendAlert(stale),
  });
  return { snapshots, stale: true, alert };
}

/**
 * Emails ADMIN_EMAILS through the shared mailer (Resend, else SMTP). Throws
 * when a provider is set up but the send fails, or when admins exist but no
 * provider does, so the cron reports the failure.
 */
export async function sendFreshnessAlert(
  stale: SnapshotAge[],
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<void> {
  const result = await sendOperationalAlert(
    {
      subject: "Buffalo Projects data is stale",
      text: freshnessAlertText(stale),
    },
    env,
  );
  if (result === "no-recipients") {
    console.error(
      "Data freshness: stale snapshots and no ADMIN_EMAILS to alert",
    );
    return;
  }
  if (result === "no-provider") {
    throw new Error(
      "Data freshness: no mail provider (RESEND_API_KEY or SMTP_USER/SMTP_PASS) to alert",
    );
  }
}

export function freshnessAlertText(stale: SnapshotAge[]): string {
  const lines = stale.map(
    (snapshot) =>
      `- ${snapshot.name}: generated ${snapshot.generatedAt} (${Math.floor(snapshot.ageHours)} hours ago)`,
  );
  const undeployed = stale.filter((snapshot) => snapshot.publishedGeneratedAt);
  if (undeployed.length > 0) {
    return [
      `buffaloprojects.com is serving data older than ${STALE_AFTER_HOURS} hours:`,
      "",
      ...lines,
      "",
      "The refresh is publishing; production isn't deploying it. The snapshot store has:",
      ...undeployed.map(
        (snapshot) =>
          `- ${snapshot.name}: generated ${snapshot.publishedGeneratedAt}`,
      ),
      "",
      "Check the latest rollout's build log: Firebase console, App Hosting,",
      "backend web (project buffalo-projects-4ca32).",
      "",
      "Jobs drop off the board 14 days after their last successful check.",
    ].join("\n");
  }
  return [
    `buffaloprojects.com is serving data older than ${STALE_AFTER_HOURS} hours:`,
    "",
    ...lines,
    "",
    "The daily refresh runs from scripts/refresh-data-local.sh on a maintainer's Mac.",
    "Check ~/Library/Logs/buffalo-projects/ and run:",
    "launchctl kickstart gui/$(id -u)/com.buffaloprojects.refresh",
    "",
    "Jobs drop off the board 14 days after their last successful check.",
  ].join("\n");
}
