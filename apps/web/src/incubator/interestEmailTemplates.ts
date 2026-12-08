import { EMAIL_THEME as EMAIL } from "@/tokens/email";

interface RenderedCohortInterestEmail {
  subject: string;
  html: string;
  text: string;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const emailWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Buffalo Projects Tuesday nights</title>
  <style>
    a:focus { outline: 2px solid ${EMAIL.text.primary}; outline-offset: 4px; }
    @media screen and (max-width: 600px) {
      .email-outer { padding: 24px !important; }
      .email-content { padding: 32px 0 !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; color: ${EMAIL.text.primary}; font-family: Arial, Helvetica, sans-serif; -webkit-text-size-adjust: 100%;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${EMAIL.background};">
    <tr>
      <td class="email-outer" align="center" style="padding: 48px 24px;">
        <!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; table-layout: fixed;">
          <tr>
            <td style="padding: 0 0 24px; border-bottom: 1px solid ${EMAIL.border};">
              <p style="margin: 0; font-size: 16px; line-height: 24px; font-weight: 600;">Buffalo Projects</p>
              <p style="margin: 4px 0 0; color: ${EMAIL.text.secondary}; font-size: 14px; line-height: 20px;">Tuesday nights</p>
            </td>
          </tr>
          <tr>
            <td class="email-content" style="padding: 48px 0; font-size: 16px; line-height: 24px; overflow-wrap: anywhere;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 0 0; border-top: 1px solid ${EMAIL.border}; color: ${EMAIL.text.secondary}; font-size: 14px; line-height: 20px;">
              <p style="margin: 0;">Buffalo Projects &bull; Buffalo, NY</p>
              <p style="margin: 8px 0 0;">Tuesday night communications only.</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;

const headingStyle = `color: ${EMAIL.text.primary}; margin: 0 0 24px; font-size: 32px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em;`;
const buttonStyle = `display: inline-block; padding: 12px 24px; background-color: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; text-decoration: none; border-radius: 12px; font-size: 16px; line-height: 24px; font-weight: 600; mso-padding-alt: 12px 24px;`;
const consentStyle = `color: ${EMAIL.text.secondary}; margin: 24px 0 0; font-size: 14px; line-height: 20px;`;

export function renderCohortInterestVerification(
  confirmUrl: string,
): RenderedCohortInterestEmail {
  return {
    subject: "Confirm your interest — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="${headingStyle}">Confirm your interest</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">Confirm that this email address belongs to you before Buffalo Projects registers your interest.</p>

      <p style="margin: 24px 0 0;"><a href="${escapeHtml(confirmUrl)}" style="${buttonStyle}">Confirm my interest</a></p>
      <p style="${consentStyle}">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <p style="color: ${EMAIL.text.tertiary}; margin: 16px 0 0; font-size: 14px; line-height: 20px;">If you did not request this, ignore this message. Your address will not be activated.</p>
    `),
    text: `Confirm that this email address belongs to you before Buffalo Projects registers your interest: ${confirmUrl} We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. If you did not request this, ignore this message.`,
  };
}
