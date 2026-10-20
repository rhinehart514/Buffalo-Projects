import "server-only";

import { logger } from "@/utils/logger";

export type ProjectInviteEmailDelivery = "sent" | "failed" | "not_configured";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

/**
 * Email a Project invite link through the shared SMTP transport. The link is a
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
  if (!process.env["SMTP_USER"] || !process.env["SMTP_PASS"]) {
    return "not_configured";
  }
  try {
    const { SMTP_FROM, transporter } =
      await import("@/services/emailTransport");
    const access =
      input.kind === "co_owner"
        ? "as a co-owner, with equal editing rights"
        : "as a collaborator";
    const paragraphs = [
      `${input.inviterName} invited you to join ${input.projectTitle} on Buffalo Projects ${access}.`,
      "This link works once and expires in 14 days.",
      `Open invite: ${input.inviteUrl}`,
      "If you weren’t expecting this invite, you can ignore this email.",
    ];
    const delivery = await transporter.sendMail({
      from: SMTP_FROM,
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
    if (delivery.rejected?.length) {
      throw new Error("Recipient rejected");
    }
    return "sent";
  } catch {
    logger.error("Project invite email failed", { inviteId: input.inviteId });
    return "failed";
  }
}
