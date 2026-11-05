import { configuredMailer } from "@/services/mailer";

export function adminEmails(
  value: string | undefined = process.env["ADMIN_EMAILS"],
): string[] {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

export async function prepareOperationalAlert(
  message: { subject: string; text: string },
  env: Readonly<Record<string, string | undefined>>,
) {
  const to = adminEmails(env["ADMIN_EMAILS"]);
  if (!to.length) {
    return { status: "no-recipients" as const };
  }
  const mailer = await configuredMailer(env);
  if (!mailer) {
    return { status: "no-provider" as const };
  }
  return {
    status: "ready" as const,
    send: () => mailer.send({ to, ...message }),
  };
}

export async function sendOperationalAlert(
  message: { subject: string; text: string },
  env: Readonly<Record<string, string | undefined>>,
) {
  const delivery = await prepareOperationalAlert(message, env);
  if (delivery.status !== "ready") {
    return delivery.status;
  }
  await delivery.send();
  return "sent" as const;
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
    input.now.getTime() - last.getTime() < input.quietHours * 3_600_000
  ) {
    return "already-sent";
  }
  await input.recordAlert(input.now);
  await input.send();
  return "sent";
}
