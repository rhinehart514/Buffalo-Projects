import { generateCohortInterestConfirmationToken } from "@/incubator/interestConfirmationToken";
import {
  renderCohortInterestEmail,
  type CohortInterestEmailTemplate,
} from "@/incubator/interestEmailTemplates";
import { mailProvider } from "@/services/mailConfig";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export interface CohortInterestEmailInput {
  id: string;
  email: string;
}

export interface CohortInterestEmailResult {
  sent: boolean;
  error?: string;
}

function canSendEmail(): boolean {
  return mailProvider() !== null;
}

async function send(
  email: string,
  template: CohortInterestEmailTemplate,
  data: Record<string, unknown>,
): Promise<CohortInterestEmailResult> {
  const mailer = await configuredMailer();
  if (!mailer) {
    logger.info("Mail not configured; skipping cohort interest email");
    return { sent: false, error: "mail_not_configured" };
  }

  const rendered = renderCohortInterestEmail(template, data);
  try {
    await mailer.send({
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
export async function sendCohortInterestVerification({
  id,
  email,
}: CohortInterestEmailInput): Promise<CohortInterestEmailResult> {
  if (!canSendEmail()) {
    logger.info("Mail not configured; skipping cohort interest email");
    return { sent: false, error: "mail_not_configured" };
  }

  let token: string;
  try {
    token = generateCohortInterestConfirmationToken(id);
  } catch (error) {
    logger.error(
      "Cohort interest confirmation link could not be signed",
      error,
    );
    return { sent: false, error: "signing_not_configured" };
  }
  const confirmUrl = `${getSiteUrl()}/api/cohort-interest/confirm/${token}`;
  return send(email, "cohort.interestVerify", { confirmUrl });
}
