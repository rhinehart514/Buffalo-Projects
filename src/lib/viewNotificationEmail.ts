// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — VIEW NOTIFICATION EMAIL TEMPLATE
// Generates inline-styled HTML email for weekly project page view alerts
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
  return `Your project page got ${viewCount} views this week`;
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
      <td style="padding: 8px 0; border-bottom: 1px solid #1f2937; color: #d1d5db; font-size: 14px;">${escapeHtml(source)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #1f2937; color: #9ca3af; font-size: 14px; text-align: right;">${count}</td>
    </tr>`,
    )
    .join("");

  return `
  <tr>
    <td style="padding: 0 0 32px 0;">
      <h2 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Where they came from</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding: 8px 0; border-bottom: 1px solid #374151; color: #6b7280; font-size: 12px;">Source</td>
          <td style="padding: 8px 0; border-bottom: 1px solid #374151; color: #6b7280; font-size: 12px; text-align: right;">Views</td>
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
<body style="margin: 0; padding: 0; background-color: #0a0a0a; font-family: 'Geist Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #0a0a0a;">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%;">

          <!-- Header -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #f9fafb;">Buffalo Projects</h1>
              <p style="margin: 4px 0 0 0; font-size: 14px; color: #6b7280;">Project Page Activity</p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <p style="margin: 0; font-size: 16px; color: #d1d5db; line-height: 1.5;">
                Hey ${firstName},
              </p>
              <p style="margin: 12px 0 0 0; font-size: 15px; color: #9ca3af; line-height: 1.5;">
                People are checking out your work.
              </p>
            </td>
          </tr>

          <!-- View Count -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 24px; background: #111827; border-radius: 8px; text-align: center;">
                    <div style="font-size: 48px; font-weight: 700; color: #f9fafb;">${data.viewCount}</div>
                    <div style="font-size: 14px; color: #6b7280; margin-top: 4px;">views this week</div>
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
              <a href="${proofUrl}" style="display: inline-block; padding: 12px 24px; background: #3b82f6; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 6px;">Share your project page</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 0 0 0; border-top: 1px solid #1f2937;">
              <p style="margin: 0; font-size: 12px; color: #4b5563; line-height: 1.5;">
                You are receiving this email because someone viewed your Buffalo Projects project page.
                To unsubscribe from view notifications, update your notification preferences in your
                <a href="${siteUrl}/dashboard/settings" style="color: #6b7280; text-decoration: underline;">dashboard settings</a>.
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
