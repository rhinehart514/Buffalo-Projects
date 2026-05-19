import { getBuilder } from "@/services/acceleratorService";
import { SMTP_FROM, transporter } from "@/services/emailTransport";
import { logger } from "@/utils/logger";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function canSendEmail(): boolean {
  return Boolean(process.env["SMTP_USER"] && process.env["SMTP_PASS"]);
}

export async function sendDiscoveryContactRequestEmail({
  builderId,
  orgName,
  orgType,
  message,
}: {
  builderId: string;
  orgName: string;
  orgType: string;
  message: string;
}): Promise<void> {
  if (!canSendEmail()) {
    logger.info("SMTP not configured; skipping discovery contact email");
    return;
  }

  const builder = await getBuilder(builderId);
  if (!builder?.email) {
    return;
  }

  await transporter.sendMail({
    from: SMTP_FROM,
    to: builder.email,
    subject: `${orgName} requested to contact you on Buffalo`,
    html: `
      <p>${escapeHtml(orgName)} (${escapeHtml(orgType)}) found your work through Buffalo Discovery.</p>
      <p>${escapeHtml(message)}</p>
      <p><a href="${process.env["NEXT_PUBLIC_APP_URL"] ?? "https://buffalobuilds.com"}/app/settings#discovery">Review the request</a></p>
    `,
  });
}

export async function sendDiscoverySearchImpressionEmail({
  builderId,
  orgName,
  orgType,
  query,
}: {
  builderId: string;
  orgName: string;
  orgType: string;
  query: string;
}): Promise<void> {
  if (!canSendEmail()) {
    logger.info("SMTP not configured; skipping discovery search email");
    return;
  }

  const builder = await getBuilder(builderId);
  if (!builder?.email) {
    return;
  }

  await transporter.sendMail({
    from: SMTP_FROM,
    to: builder.email,
    subject: `${orgName} found you in Buffalo Discovery`,
    html: `
      <p>${escapeHtml(orgName)} (${escapeHtml(orgType)}) matched with your public proof on Buffalo.</p>
      ${
        query.trim() ? `<p>Search query: "${escapeHtml(query.trim())}"</p>` : ""
      }
      <p><a href="${process.env["NEXT_PUBLIC_APP_URL"] ?? "https://buffalobuilds.com"}/app/settings#discovery">Review discovery activity</a></p>
    `,
  });
}
