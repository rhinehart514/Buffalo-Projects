import "server-only";

import type { OrganizationInvitationV1 } from "./contracts";

import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export type InvitationEmailDelivery = "sent" | "failed" | "not_configured";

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

/** The token stays in memory and the outgoing message; provider errors never enter logs. */
export async function sendOrganizationInvitationEmail(input: {
  organizationName: string;
  invitation: Pick<
    OrganizationInvitationV1,
    "id" | "organizationId" | "invitedAddress" | "intendedRole" | "expiresAt"
  >;
  token: string;
  inviterEmail: string;
}): Promise<InvitationEmailDelivery> {
  if (!process.env["SMTP_USER"] || !process.env["SMTP_PASS"]) {
    return "not_configured";
  }
  try {
    const { SMTP_FROM, transporter } =
      await import("@/services/emailTransport");
    const { invitation } = input;
    const url = new URL(
      `/manage/organizations/${encodeURIComponent(invitation.organizationId)}/invitation`,
      getSiteUrl(),
    );
    url.searchParams.set("invitation", invitation.id);
    url.hash = input.token;
    const role =
      invitation.intendedRole === "steward"
        ? "Editor"
        : invitation.intendedRole === "owner"
          ? "Owner"
          : "Viewer";
    const expires = new Date(invitation.expiresAt).toLocaleString("en-US", {
      timeZone: "America/New_York",
      dateStyle: "long",
      timeStyle: "short",
    });
    const paragraphs = [
      `${input.inviterEmail} invited you to join ${input.organizationName} on Buffalo Projects.`,
      `Your access: ${role}.`,
      `Sign in with ${invitation.invitedAddress} to accept this invitation. You must verify this email address before accepting.`,
      `This invitation expires in 7 days, on ${expires} Eastern time.`,
      `Accept invitation: ${url.href}`,
      "If you weren’t expecting this invitation, you can ignore this email.",
    ];
    const delivery = await transporter.sendMail({
      from: SMTP_FROM,
      to: invitation.invitedAddress,
      subject: `Invitation to join ${input.organizationName} on Buffalo Projects`,
      text: paragraphs.join("\n\n"),
      html: paragraphs
        .map((text, index) =>
          index === 4
            ? `<p><a href="${escapeHtml(url.href)}">Accept invitation</a></p>`
            : `<p>${escapeHtml(text)}</p>`,
        )
        .join("\n"),
    });
    if (delivery.rejected?.length) {
      throw new Error("Recipient rejected");
    }
    return "sent";
  } catch {
    // An SMTP error may contain the entire message, including the live token.
    logger.error("Organization invitation email failed", {
      organizationId: input.invitation.organizationId,
      invitationId: input.invitation.id,
    });
    return "failed";
  }
}
