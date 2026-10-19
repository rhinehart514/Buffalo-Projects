/**
 * The daily refresh runs on a maintainer's machine, so nothing else notices
 * when it stops. Production checks the age of the snapshots it is serving and
 * emails the maintainers once they are older than the limit. An alert is sent
 * at most once per quiet period, so repeated calls can't flood an inbox.
 */
import { adminEmails } from "./refreshRunner";

import { configuredMailer } from "@/services/mailer";

export const STALE_AFTER_HOURS = 36;
export const ALERT_QUIET_HOURS = 20;

const HOUR = 60 * 60 * 1000;

export interface SnapshotAge {
  name: "jobs" | "events";
  generatedAt: string;
  ageHours: number;
  stale: boolean;
}

export interface FreshnessDependencies {
  now: Date;
  snapshots: { name: SnapshotAge["name"]; generatedAt: string }[];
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
      : (deps.now.getTime() - parsed) / HOUR;
    return {
      name,
      generatedAt,
      ageHours: Math.round(ageHours * 10) / 10,
      stale: ageHours > STALE_AFTER_HOURS,
    };
  });
  const stale = snapshots.filter((snapshot) => snapshot.stale);
  if (stale.length === 0) {
    return { snapshots, stale: false, alert: "not-needed" };
  }

  const last = await deps.lastAlertAt();
  if (last && deps.now.getTime() - last.getTime() < ALERT_QUIET_HOURS * HOUR) {
    return { snapshots, stale: true, alert: "already-sent" };
  }
  // Record first: a failed send is retried tomorrow rather than in a loop.
  await deps.recordAlert(deps.now);
  await deps.sendAlert(stale);
  return { snapshots, stale: true, alert: "sent" };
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
  const to = adminEmails(env["ADMIN_EMAILS"]);
  if (to.length === 0) {
    console.error(
      "Data freshness: stale snapshots and no ADMIN_EMAILS to alert",
    );
    return;
  }
  const mailer = await configuredMailer(env);
  if (!mailer) {
    throw new Error(
      "Data freshness: no mail provider (RESEND_API_KEY or SMTP_USER/SMTP_PASS) to alert",
    );
  }
  await mailer.send({
    to,
    subject: "Buffalo Projects data is stale",
    text: freshnessAlertText(stale),
  });
}

export function freshnessAlertText(stale: SnapshotAge[]): string {
  const lines = stale.map(
    (snapshot) =>
      `- ${snapshot.name}: generated ${snapshot.generatedAt} (${Math.floor(snapshot.ageHours)} hours ago)`,
  );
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
