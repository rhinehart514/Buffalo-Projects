import { EMAIL_THEME as EMAIL } from "@/tokens/email";

export type CohortInterestEmailTemplate =
  | "cohort.interestVerify"
  | "cohort.interestConfirmed"
  | "cohort.interestResubscribed";

interface RenderedCohortInterestEmail {
  subject: string;
  html: string;
  text: string;
}

const stringifyTemplateValue = (value: unknown): string => {
  if (value == null) {
    return "";
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return "";
};

const escapeHtml = (value: unknown): string =>
  stringifyTemplateValue(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const html = (data: Record<string, unknown>, key: string): string =>
  escapeHtml(data[key]);

const text = (data: Record<string, unknown>, key: string): string =>
  stringifyTemplateValue(data[key]);

const emailWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Buffalo Projects cohorts</title>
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
              <p style="margin: 4px 0 0; color: ${EMAIL.text.secondary}; font-size: 14px; line-height: 20px;">Cohorts</p>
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
              <p style="margin: 8px 0 0;">Cohort event communications only.</p>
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

const renderers: Record<
  CohortInterestEmailTemplate,
  (data: Record<string, unknown>) => RenderedCohortInterestEmail
> = {
  "cohort.interestVerify": (data) => ({
    subject: "Confirm your interest — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="${headingStyle}">Confirm your interest</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">Confirm that this email address belongs to you before Buffalo Projects registers your interest.</p>

      <p style="margin: 24px 0 0;"><a href="${html(data, "confirmUrl")}" style="${buttonStyle}">Confirm my interest</a></p>
      <p style="${consentStyle}">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <p style="color: ${EMAIL.text.tertiary}; margin: 16px 0 0; font-size: 14px; line-height: 20px;">If you did not request this, ignore this message. Your address will not be activated.</p>
    `),
    text: `Confirm that this email address belongs to you before Buffalo Projects registers your interest: ${text(data, "confirmUrl")} We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. If you did not request this, ignore this message.`,
  }),
  "cohort.interestConfirmed": (data) => ({
    subject: "Interest registered — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="${headingStyle}">Thanks. Your interest is registered.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">If a schedule is confirmed, we’ll email you the details and next steps.</p>

      <p style="${consentStyle}">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${html(data, "removeUrl")}" style="display: inline-block; padding: 12px 0; margin-top: 12px; color: ${EMAIL.text.secondary}; font-size: 14px; line-height: 20px; text-decoration: underline;">Remove my interest</a>
    `),
    text: `Thanks. Your interest in a Buffalo Projects group is registered. If a schedule is confirmed, we’ll email you the details and next steps. We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. Remove your interest: ${text(data, "removeUrl")}`,
  }),
  "cohort.interestResubscribed": (data) => ({
    subject: "Interest registered again — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="${headingStyle}">Your interest is registered again.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">If a schedule is confirmed, we’ll email you with the format, time, and next steps.</p>

      <p style="${consentStyle}">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${html(data, "removeUrl")}" style="display: inline-block; padding: 12px 0; margin-top: 12px; color: ${EMAIL.text.secondary}; font-size: 14px; line-height: 20px; text-decoration: underline;">Remove my interest</a>
    `),
    text: `Your interest in a Buffalo Projects group is registered again. If a schedule is confirmed, we’ll email you the details and next steps. We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. Remove your interest: ${text(data, "removeUrl")}`,
  }),
};

export function renderCohortInterestEmail(
  template: CohortInterestEmailTemplate,
  data: Record<string, unknown>,
): RenderedCohortInterestEmail {
  return renderers[template](data);
}
