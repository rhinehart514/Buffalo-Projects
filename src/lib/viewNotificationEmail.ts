// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — VIEW NOTIFICATION EMAIL TEMPLATE
// Generates inline-styled HTML email for weekly profile view alerts
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { EMAIL_THEME as EMAIL } from "@/tokens/email";

export interface ViewNotificationData {
  viewCount: number;
  topReferrers: Record<string, number>;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function viewNotificationSubject(viewCount: number): string {
  return `Your Buffalo profile got ${viewCount} views this week`;
}

function renderReferrers(referrers: Record<string, number>): string {
  const entries = Object.entries(referrers).sort(([, a], [, b]) => b - a);
  if (entries.length === 0) {
    return "";
  }

  const rows = entries
    .slice(0, 5)
    .map(
      ([source, count]) =>
        `<tr>
      <td style="padding: 8px 0; border-bottom: 1px solid ${EMAIL.divider}; color: ${EMAIL.text.primary}; font-size: 14px;">${escapeHtml(source)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid ${EMAIL.divider}; color: ${EMAIL.text.secondary}; font-size: 14px; text-align: right;">${count}</td>
    </tr>`,
    )
    .join("");

  return `
  <tr>
    <td style="padding: 0 0 32px 0;">
      <h2 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: ${EMAIL.text.tertiary}; text-transform: uppercase; letter-spacing: 0.05em;">Where they came from</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding: 8px 0; border-bottom: 1px solid ${EMAIL.border}; color: ${EMAIL.text.tertiary}; font-size: 12px;">Source</td>
          <td style="padding: 8px 0; border-bottom: 1px solid ${EMAIL.border}; color: ${EMAIL.text.tertiary}; font-size: 12px; text-align: right;">Views</td>
        </tr>
        ${rows}
      </table>
    </td>
  </tr>`;
}

export function generateViewNotificationEmail(
  data: ViewNotificationData,
  builder: { name: string; handle: string },
  siteUrl = "https://buffaloprojects.com",
): string {
  const firstName = escapeHtml(builder.name.split(" ")[0] || builder.name);
  const proofUrl = `${siteUrl}/b/${encodeURIComponent(builder.handle)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(viewNotificationSubject(data.viewCount))}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL.background}; font-family: 'Geist Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${EMAIL.background};">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%;">

          <!-- Header -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: ${EMAIL.text.primary};">Buffalo</h1>
              <p style="margin: 4px 0 0 0; font-size: 14px; color: ${EMAIL.text.tertiary};">Profile Activity</p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <p style="margin: 0; font-size: 16px; color: ${EMAIL.text.primary}; line-height: 1.5;">
                Hey ${firstName},
              </p>
              <p style="margin: 12px 0 0 0; font-size: 15px; color: ${EMAIL.text.secondary}; line-height: 1.5;">
                People are checking out your work.
              </p>
            </td>
          </tr>

          <!-- View Count -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 24px; background: ${EMAIL.surfaceElevated}; border-radius: 8px; text-align: center;">
                    <div style="font-size: 48px; font-weight: 700; color: ${EMAIL.text.primary};">${data.viewCount}</div>
                    <div style="font-size: 14px; color: ${EMAIL.text.tertiary}; margin-top: 4px;">views this week</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Top Referrers -->
          ${renderReferrers(data.topReferrers)}

          <!-- CTA -->
          <tr>
            <td style="padding: 0 0 32px 0; text-align: center;">
              <a href="${proofUrl}" style="display: inline-block; padding: 12px 24px; background: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 6px;">Share your profile</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 0 0 0; border-top: 1px solid ${EMAIL.divider};">
              <p style="margin: 0; font-size: 12px; color: ${EMAIL.text.tertiary}; line-height: 1.5;">
                You are receiving this email because someone viewed your Buffalo profile.
                To unsubscribe from view notifications, update your notification preferences in your
                <a href="${siteUrl}/app/settings" style="color: ${EMAIL.text.tertiary}; text-decoration: underline;">dashboard settings</a>.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
