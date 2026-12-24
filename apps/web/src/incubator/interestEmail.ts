import { generateCohortInterestConfirmationToken } from "@/incubator/interestConfirmationToken";
import { renderCohortInterestVerification } from "@/incubator/interestEmailTemplates";
import { getSiteUrl } from "@/lib/siteOrigin";
import { mailProvider } from "@/services/mailConfig";
import { configuredMailer } from "@/services/mailer";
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
  confirmUrl: string,
): Promise<CohortInterestEmailResult> {
  const mailer = await configuredMailer();
  if (!mailer) {
    logger.info("Mail not configured; skipping cohort interest email");
    return { sent: false, error: "mail_not_configured" };
  }

  const rendered = renderCohortInterestVerification(confirmUrl);
  try {
    await mailer.send({
      to: email,
      subject: rendered.subject ?? "Buffalo Projects Tuesday nights",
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
 * Delivery failure returns a result rather than rejecting, so saving
 * interest does not become an API error when its verification email fails.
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
  return send(email, confirmUrl);
}
