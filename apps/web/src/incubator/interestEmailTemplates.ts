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
  <title>Buffalo Projects cohorts</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; font-family: 'General Sans', system-ui, -apple-system, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${EMAIL.background};">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: ${EMAIL.surface}; border: 1px solid ${EMAIL.border}; border-radius: 20px;">
          <tr>
            <td style="padding: 32px;">
              ${content}
            </td>
          </tr>
        </table>
        <table role="presentation" width="600" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 24px 0; text-align: center; color: ${EMAIL.text.tertiary}; font-size: 12px;">
              Buffalo Projects &bull; Cohort event communications only
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const buttonStyle = `display: inline-block; padding: 12px 24px; background-color: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; text-decoration: none; border-radius: 12px; font-weight: 500;`;

const renderers: Record<
  CohortInterestEmailTemplate,
  (data: Record<string, unknown>) => RenderedCohortInterestEmail
> = {
  "cohort.interestVerify": (data) => ({
    subject: "Confirm your interest — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Confirm your interest</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">Confirm that this email address belongs to you before Buffalo Projects registers your interest.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${html(data, "confirmUrl")}" style="${buttonStyle}">Confirm my interest</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you did not request this, ignore this message. Your address will not be activated.</p>
    `),
    text: `Confirm that this email address belongs to you before Buffalo Projects registers your interest: ${text(data, "confirmUrl")} We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. If you did not request this, ignore this message.`,
  }),
  "cohort.interestConfirmed": (data) => ({
    subject: "Interest registered — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Thanks. Your interest is registered.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">When the schedule is ready, we’ll email you with the format, time, and next steps.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${html(data, "removeUrl")}" style="color: ${EMAIL.text.secondary}; text-decoration: underline;">Remove my interest</a>
    `),
    text: `Thanks. Your interest in a Buffalo Projects group is registered. If a schedule is confirmed, we’ll email you the details and next steps. We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals. Remove your interest: ${text(data, "removeUrl")}`,
  }),
  "cohort.interestResubscribed": (data) => ({
    subject: "Interest registered again — Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Your interest is registered again.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">If a schedule is confirmed, we’ll email you with the format, time, and next steps.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only about the group you registered interest in. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${html(data, "removeUrl")}" style="color: ${EMAIL.text.secondary}; text-decoration: underline;">Remove my interest</a>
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
