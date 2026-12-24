import { adminEmails } from "@/services/http/adminAuth";
import { configuredMailer } from "@/services/mailer";
import { HOUR_MS } from "@/time/duration";

/**
 * Emails ADMIN_EMAILS through the shared mailer (Resend, else SMTP). With
 * nobody to tell it only logs. It throws when admins exist but no provider
 * does, or when the send fails, so a cron reports the failure.
 */
export async function alertAdmins(
  source: string,
  message: { subject: string; text: string },
  env: Readonly<Record<string, string | undefined>>,
): Promise<"sent" | "no-recipients"> {
  const to = adminEmails(env["ADMIN_EMAILS"]);
  if (!to.length) {
    console.error(`${source}: ${message.subject}; no ADMIN_EMAILS to alert`);
    return "no-recipients";
  }
  const mailer = await configuredMailer(env);
  if (!mailer) {
    throw new Error(
      `${source}: no mail provider (RESEND_API_KEY or SMTP_USER/SMTP_PASS) to alert`,
    );
  }
  await mailer.send({ to, ...message });
  return "sent";
}

export async function sendAfterQuietPeriod(input: {
  now: Date;
  quietHours: number;
  lastAlertAt: () => Promise<Date | null>;
  recordAlert: (at: Date) => Promise<void>;
  send: () => Promise<void>;
}): Promise<"sent" | "already-sent"> {
  const last = await input.lastAlertAt();
  if (
    last &&
    input.now.getTime() - last.getTime() < input.quietHours * HOUR_MS
  ) {
    return "already-sent";
  }
  await input.recordAlert(input.now);
  await input.send();
  return "sent";
}
