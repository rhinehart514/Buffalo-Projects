// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NOTIFICATION TEMPLATES
// Template key union, per-key renderers, and the shared email wrapper.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Channel, TemplateKey } from "./types";

import { EMAIL_THEME as EMAIL } from "@/tokens/email";

// ── Rendered template shape ────────────────────────────────────────

export interface RenderedTemplate {
  subject?: string;
  html: string;
  text: string;
}

// ── Render helpers ─────────────────────────────────────────────────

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

const emailWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Buffalo Projects</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; font-family: 'Geist Sans', system-ui, -apple-system, sans-serif;">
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
              Buffalo Projects &bull; Build in public<br>
              <a href="https://buffaloprojects.com/app/settings" style="color: ${EMAIL.text.tertiary};">Manage notification preferences</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const cohortEmailWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Buffalo Projects cohorts</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; font-family: 'Geist Sans', system-ui, -apple-system, sans-serif;">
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

/** Safe accessor for template data - returns escaped string or empty */
const get = (data: Record<string, unknown>, key: string): string =>
  escapeHtml(data[key]);

/** Safe accessor for template data - returns raw value for text templates */
const raw = (data: Record<string, unknown>, key: string): string =>
  stringifyTemplateValue(data[key]);

/** Safe accessor for numbers */
const num = (data: Record<string, unknown>, key: string): number =>
  Number(data[key]) || 0;

// ── Template renderers ─────────────────────────────────────────────

const TEMPLATE_RENDERERS: Record<
  TemplateKey,
  (data: Record<string, unknown>) => RenderedTemplate
> = {
  // ── Transactional ────────────────────────────────────────────────
  "transactional.emailVerify": (data) => ({
    subject: "Verify your email for Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Verify your email</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Click below to verify your email address and get started.</p>
      <a href="${get(data, "verifyUrl")}" style="${buttonStyle}">Verify Email</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you didn't create an account, you can ignore this email.</p>
    `),
    text: `Verify your email for Buffalo Projects: ${raw(data, "verifyUrl")}`,
  }),

  "transactional.passwordReset": (data) => ({
    subject: "Reset your Buffalo Projects password",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Reset your password</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Click below to set a new password. This link expires in 1 hour.</p>
      <a href="${get(data, "resetUrl")}" style="${buttonStyle}">Reset Password</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you didn't request this, you can ignore this email.</p>
    `),
    text: `Reset your Buffalo Projects password: ${raw(data, "resetUrl")}`,
  }),

  "transactional.inviteOrg": (data) => ({
    subject: `You're invited to join ${get(data, "orgName")} on Buffalo Projects`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You're invited to ${get(data, "orgName")}</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">${get(data, "inviterName")} invited you to join their organization on Buffalo Projects.</p>
      <a href="${get(data, "acceptUrl")}" style="${buttonStyle}">Accept Invite</a>
    `),
    text: `${raw(data, "inviterName")} invited you to join ${raw(data, "orgName")}: ${raw(data, "acceptUrl")}`,
  }),

  // ── Vouch ────────────────────────────────────────────────────────
  "vouch.thankYou": (data) => ({
    subject: `Thanks for vouching for ${get(data, "builderName")}`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Thank you for your vouch</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your vouch for ${get(data, "builderName")} means a lot. Vouches help builders get seen by employers and collaborators.</p>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View ${get(data, "builderName")}'s Profile</a>
    `),
    text: `Thanks for vouching for ${raw(data, "builderName")}. View their profile: ${raw(data, "profileUrl")}`,
  }),

  "vouch.received": (data) => ({
    subject: `${get(data, "voucherName")} vouched for you`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">You received a vouch</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 8px;">${get(data, "voucherName")} vouched for your work:</p>
      <blockquote style="margin: 0 0 24px; padding: 16px; background: ${EMAIL.surfaceElevated}; border-left: 3px solid ${EMAIL.primary}; border-radius: 8px; color: ${EMAIL.text.primary}; font-style: italic;">
        "${get(data, "vouchMessage")}"
      </blockquote>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
    `),
    text: `${raw(data, "voucherName")} vouched for you: "${raw(data, "vouchMessage")}"`,
  }),

  // ── Views ────────────────────────────────────────────────────────
  "view.notification": (data) => ({
    subject: "Someone viewed your work on Buffalo Projects",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Your work is getting seen</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your Buffalo Projects work was viewed ${get(data, "viewCount")} time${num(data, "viewCount") === 1 ? "" : "s"} today.</p>
      <a href="${get(data, "profileUrl")}" style="${buttonStyle}">Open my work</a>
    `),
    text: `Your work on Buffalo Projects was viewed ${raw(data, "viewCount")} times today: ${raw(data, "profileUrl")}`,
  }),

  // ── Coach ────────────────────────────────────────────────────────
  "coach.draftsPending": (data) => ({
    subject: `${get(data, "draftCount")} draft${num(data, "draftCount") === 1 ? "" : "s"} ready for review`,
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Drafts ready for review</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Your AI coach prepared ${get(data, "draftCount")} communication draft${num(data, "draftCount") === 1 ? "" : "s"} for your review.</p>
      <a href="${get(data, "dashboardUrl")}" style="${buttonStyle}">Review Drafts</a>
    `),
    text: `${raw(data, "draftCount")} drafts ready for review: ${raw(data, "dashboardUrl")}`,
  }),

  // ── Digests ──────────────────────────────────────────────────────
  "digest.weeklyBuilder": (data) => {
    const viewCount = num(data, "viewCount");
    const vouchCount = num(data, "vouchCount");
    const viewSection =
      viewCount > 0
        ? `<p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "viewCount")}</strong> <span style="color: ${EMAIL.text.secondary};">profile view${viewCount === 1 ? "" : "s"}</span></p>`
        : "";
    const vouchSection =
      vouchCount > 0
        ? `<p style="color: ${EMAIL.text.primary}; margin: 0 0 8px;"><strong>${get(data, "vouchCount")}</strong> <span style="color: ${EMAIL.text.secondary};">new vouch${vouchCount === 1 ? "" : "es"}</span></p>`
        : "";

    return {
      subject: `Your week in review`,
      html: emailWrapper(`
        <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Hi ${get(data, "builderName")},</h1>
        <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Here's your Buffalo weekly summary:</p>
        <div style="padding: 16px; background: ${EMAIL.surfaceElevated}; border-radius: 12px; margin: 0 0 24px;">
          ${viewSection}
          ${vouchSection}
          ${!viewSection && !vouchSection ? `<p style="color: ${EMAIL.text.secondary}; margin: 0;">Keep building — your work will get noticed.</p>` : ""}
        </div>
        <a href="${get(data, "profileUrl")}" style="${buttonStyle}">View Your Profile</a>
      `),
      text: `Hi ${raw(data, "builderName")}, this week: ${raw(data, "viewCount")} views, ${raw(data, "vouchCount")} vouches. ${raw(data, "profileUrl")}`,
    };
  },

  // ── Cohort interest ─────────────────────────────────────────────
  "cohort.interestVerify": (data) => ({
    subject: "Confirm your Open Cohort interest — Buffalo Projects",
    html: cohortEmailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Confirm your interest</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">Confirm that this email address belongs to you before Buffalo Projects registers your interest.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${get(data, "confirmUrl")}" style="${buttonStyle}">Confirm my interest</a>
      <p style="color: ${EMAIL.text.tertiary}; margin: 24px 0 0; font-size: 13px;">If you did not request this, ignore this message. Your address will not be activated.</p>
    `),
    text: `Confirm that this email address belongs to you before Buffalo Projects registers your interest: ${raw(data, "confirmUrl")} We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals. If you did not request this, ignore this message.`,
  }),

  "cohort.interestConfirmed": (data) => ({
    subject: "Interest registered — Buffalo Projects",
    html: cohortEmailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Thanks. Your interest is registered.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">When the schedule is ready, we’ll email you with the format, time, and next steps.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${get(data, "removeUrl")}" style="color: ${EMAIL.text.secondary}; text-decoration: underline;">Remove my interest</a>
    `),
    text: `Thanks. Your interest in a Buffalo Projects cohort is registered. When the schedule is ready, we’ll email you the details and next steps. We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals. Remove your interest: ${raw(data, "removeUrl")}`,
  }),

  "cohort.interestResubscribed": (data) => ({
    subject: "Interest registered again — Buffalo Projects",
    html: cohortEmailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Your interest is registered again.</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 16px;">When the schedule is ready, we’ll email you with the format, time, and next steps.</p>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals.</p>
      <a href="${get(data, "removeUrl")}" style="color: ${EMAIL.text.secondary}; text-decoration: underline;">Remove my interest</a>
    `),
    text: `Your interest in a Buffalo Projects cohort is registered again. When the schedule is ready, we’ll email you the details and next steps. We will email you only with event communications about Buffalo Projects cohorts. You can remove your interest anytime. We will not use it for marketing or referrals. Remove your interest: ${raw(data, "removeUrl")}`,
  }),

  // ── Inbound ack ──────────────────────────────────────────────────
  "inbound.ack": (_data) => ({
    subject: "We got your message",
    html: emailWrapper(`
      <h1 style="color: ${EMAIL.text.primary}; margin: 0 0 16px;">Message received</h1>
      <p style="color: ${EMAIL.text.secondary}; margin: 0 0 24px;">Thanks for reaching out. We'll get back to you soon.</p>
    `),
    text: `Thanks for your message. We'll get back to you soon.`,
  }),
};

export function renderTemplate(
  template: TemplateKey,
  _channel: Channel,
  data: Record<string, unknown>,
): RenderedTemplate {
  const renderer = TEMPLATE_RENDERERS[template];
  return renderer(data);
}
