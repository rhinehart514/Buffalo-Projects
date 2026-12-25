import "server-only";

import { claimOutcomeLine, type ClaimOutcome } from "./claimOutcomes";

import { getSiteUrl } from "@/lib/siteOrigin";
import { escapeHtml } from "@/services/emailHtml";
import { configuredMailer, type Mailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

type Env = Readonly<Record<string, string | undefined>>;

/**
 * ORGANIZATION_CLAIM_EMAILS=1. Off by default: the claimant learns the outcome
 * on the page and in their Team either way, and nothing is sent.
 */
export function claimOutcomeSending(env: Env = process.env): boolean {
  return env["ORGANIZATION_CLAIM_EMAILS"]?.trim() === "1";
}

/** Tell a claimant what came of their request, when sending is on. */
export async function sendClaimOutcomeEmail(
  input: { readonly to: string; readonly claim: ClaimOutcome },
  options: { readonly env?: Env; readonly mailer?: Mailer | null } = {},
): Promise<"sent" | "off" | "not_configured" | "failed"> {
  if (!claimOutcomeSending(options.env)) {
    return "off";
  }
  try {
    const transport =
      options.mailer === undefined ? await configuredMailer() : options.mailer;
    if (!transport) {
      return "not_configured";
    }
    const url = new URL(input.claim.pageHref, getSiteUrl()).href;
    const line = claimOutcomeLine(input.claim);
    await transport.send({
      to: input.to,
      subject: `${input.claim.organizationName}'s page on Buffalo Projects`,
      text: `${line}\n\n${url}`,
      html: `<p>${escapeHtml(line)}</p>\n<p><a href="${escapeHtml(url)}">Open the page</a></p>`,
    });
    return "sent";
  } catch {
    logger.error("Claim outcome email failed", {
      organization: input.claim.organizationName,
    });
    return "failed";
  }
}
