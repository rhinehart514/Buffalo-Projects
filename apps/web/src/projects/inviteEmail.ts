import "server-only";

import { PROJECT_INVITE_EXPIRY_DAYS } from "@/domain/projectContract";
import { escapeHtml } from "@/services/emailHtml";
import { configuredMailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

export type ProjectInviteEmailDelivery =
  | "sent"
  | "failed"
  | "not_configured"
  | "not_enabled";

/** PROJECT_INVITE_EMAILS=1 lets a Project invite email its link. Off, nothing is sent. */
export function projectInviteEmailsEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env["PROJECT_INVITE_EMAILS"]?.trim() === "1";
}

/**
 * Email a Project invite link through the shared mail transport. The link is a
 * bearer credential, so provider errors (which can echo the message) never
 * reach the logs; only the invite id does.
 */
export async function sendProjectInviteEmail(input: {
  to: string;
  inviteId: string;
  inviteUrl: string;
  inviterName: string;
  projectTitle: string;
  kind: "collaborator" | "co_owner";
}): Promise<ProjectInviteEmailDelivery> {
  if (!projectInviteEmailsEnabled()) {
    return "not_enabled";
  }
  try {
    const mailer = await configuredMailer();
    if (!mailer) {
      return "not_configured";
    }
    const access =
      input.kind === "co_owner"
        ? "as a co-owner, with equal editing rights"
        : "as a collaborator";
    const paragraphs = [
      `${input.inviterName} invited you to join ${input.projectTitle} on Buffalo Projects ${access}.`,
      `This link works once and expires in ${PROJECT_INVITE_EXPIRY_DAYS} days.`,
      `Open invite: ${input.inviteUrl}`,
      "If you weren’t expecting this invite, you can ignore this email.",
    ];
    await mailer.send({
      to: input.to,
      subject: `${input.inviterName} invited you to ${input.projectTitle} on Buffalo Projects`,
      text: paragraphs.join("\n\n"),
      html: paragraphs
        .map((text, index) =>
          index === 2
            ? `<p><a href="${escapeHtml(input.inviteUrl)}">Open invite</a></p>`
            : `<p>${escapeHtml(text)}</p>`,
        )
        .join("\n"),
    });
    return "sent";
  } catch {
    logger.error("Project invite email failed", { inviteId: input.inviteId });
    return "failed";
  }
}
