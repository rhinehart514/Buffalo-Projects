import { generateCohortInterestRemovalToken } from "@/lib/cohortInterestToken";
import { SMTP_FROM, transporter } from "@/services/emailTransport";
import { renderTemplate } from "@/services/notifications/templates";
import type { TemplateKey } from "@/services/notifications/types";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export interface CohortInterestEmailInput {
  id: string;
  email: string;
}

export interface CohortInterestConfirmationInput extends CohortInterestEmailInput {
  resubscribed?: boolean;
}

export interface CohortInterestEmailResult {
  sent: boolean;
  error?: string;
}

function canSendEmail(): boolean {
  return Boolean(process.env["SMTP_USER"] && process.env["SMTP_PASS"]);
}

async function send(
  email: string,
  template: TemplateKey,
  data: Record<string, unknown>,
): Promise<CohortInterestEmailResult> {
  if (!canSendEmail()) {
    logger.info("SMTP not configured; skipping cohort interest email");
    return { sent: false, error: "smtp_not_configured" };
  }

  const rendered = renderTemplate(template, "email", data);
  try {
    await transporter.sendMail({
      from: SMTP_FROM,
      to: email,
      subject: rendered.subject ?? "Buffalo cohort interest",
      html: rendered.html,
      text: rendered.text,
    });
    return { sent: true };
  } catch (error) {
    logger.error("Cohort interest email failed", error);
    return {
      sent: false,
      error: error instanceof Error ? error.message : "send_failed",
    };
  }
}

/**
 * Send the direct intake acknowledgment. Delivery failure is reported but does
 * not reject, so a saved interest is never converted into a public API error.
 */
export async function sendCohortInterestConfirmation({
  id,
  email,
  resubscribed = false,
}: CohortInterestConfirmationInput): Promise<CohortInterestEmailResult> {
  if (!canSendEmail()) {
    logger.info("SMTP not configured; skipping cohort interest email");
    return { sent: false, error: "smtp_not_configured" };
  }

  let token: string;
  try {
    token = generateCohortInterestRemovalToken(id);
  } catch (error) {
    logger.error("Cohort interest removal link could not be signed", error);
    return { sent: false, error: "signing_not_configured" };
  }
  const removeUrl = `${getSiteUrl()}/api/cohort-interest/unsubscribe/${token}`;
  return send(
    email,
    resubscribed ? "cohort.interestResubscribed" : "cohort.interestConfirmed",
    { removeUrl },
  );
}
