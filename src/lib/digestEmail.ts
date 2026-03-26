// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — WEEKLY DIGEST EMAIL TEMPLATE
// Generates inline-styled HTML email for Monday AM community digest
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DigestMilestone {
  builderName: string;
  handle: string;
  week: number;
  shipped: string;
}

export interface DigestOpportunity {
  title: string;
  organization: string;
  type: string;
}

export interface DigestData {
  weekOf: string;
  stats: {
    milestonesThisWeek: number;
    opportunitiesPosted: number;
    activeBuilders: number;
  };
  topMilestones: DigestMilestone[];
  topOpportunities: DigestOpportunity[];
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const truncate = (text: string, max: number): string =>
  text.length > max ? text.slice(0, max - 1) + "\u2026" : text;

function formatWeekOf(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z");
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function renderMilestones(
  milestones: DigestMilestone[],
  siteUrl: string,
): string {
  if (milestones.length === 0) {
    return `<p style="color: #9ca3af; font-size: 14px; margin: 8px 0 0 0;">No milestones this week yet. Be the first!</p>`;
  }

  return milestones
    .map(
      (m, i) =>
        `<tr>
      <td style="padding: 12px 0; border-bottom: 1px solid #1f2937;">
        <span style="color: #6b7280; font-size: 13px;">${i + 1}.</span>
        <strong style="color: #f9fafb;">${escapeHtml(m.builderName)}</strong>
        <span style="color: #9ca3af;"> shipped:</span>
        <span style="color: #d1d5db;"> &ldquo;${escapeHtml(truncate(m.shipped, 120))}&rdquo;</span>
        <br/>
        <a href="${siteUrl}/b/${encodeURIComponent(m.handle)}" style="color: #3b82f6; font-size: 13px; text-decoration: none;">View project page &rarr;</a>
      </td>
    </tr>`,
    )
    .join("");
}

function renderOpportunities(opportunities: DigestOpportunity[]): string {
  if (opportunities.length === 0) {
    return `<p style="color: #9ca3af; font-size: 14px; margin: 8px 0 0 0;">No new opportunities this week.</p>`;
  }

  return opportunities
    .map(
      (o, i) =>
        `<tr>
      <td style="padding: 12px 0; border-bottom: 1px solid #1f2937;">
        <span style="color: #6b7280; font-size: 13px;">${i + 1}.</span>
        <strong style="color: #f9fafb;">${escapeHtml(o.title)}</strong>
        <span style="color: #9ca3af;"> at ${escapeHtml(o.organization)}</span>
        <span style="display: inline-block; margin-left: 8px; padding: 2px 8px; background: #1f2937; color: #9ca3af; border-radius: 4px; font-size: 12px;">${escapeHtml(o.type)}</span>
      </td>
    </tr>`,
    )
    .join("");
}

export function generateDigestEmail(
  data: DigestData,
  builder: { name: string; handle: string },
  siteUrl = "https://buffaloprojects.com",
): string {
  const weekLabel = formatWeekOf(data.weekOf);
  const firstName = escapeHtml(builder.name.split(" ")[0] || builder.name);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Buffalo Projects - Week of ${escapeHtml(weekLabel)}</title>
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
              <p style="margin: 4px 0 0 0; font-size: 14px; color: #6b7280;">Week of ${escapeHtml(weekLabel)}</p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <p style="margin: 0; font-size: 16px; color: #d1d5db; line-height: 1.5;">
                Hey ${firstName},
              </p>
              <p style="margin: 12px 0 0 0; font-size: 15px; color: #9ca3af; line-height: 1.5;">
                This week in the community:
              </p>
            </td>
          </tr>

          <!-- Stats -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 16px; background: #111827; border-radius: 8px; text-align: center; width: 33%;">
                    <div style="font-size: 28px; font-weight: 700; color: #f9fafb;">${data.stats.milestonesThisWeek}</div>
                    <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">milestones shipped</div>
                  </td>
                  <td style="width: 12px;"></td>
                  <td style="padding: 16px; background: #111827; border-radius: 8px; text-align: center; width: 33%;">
                    <div style="font-size: 28px; font-weight: 700; color: #f9fafb;">${data.stats.opportunitiesPosted}</div>
                    <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">new opportunities</div>
                  </td>
                  <td style="width: 12px;"></td>
                  <td style="padding: 16px; background: #111827; border-radius: 8px; text-align: center; width: 33%;">
                    <div style="font-size: 28px; font-weight: 700; color: #f9fafb;">${data.stats.activeBuilders}</div>
                    <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">active builders</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Top Milestones -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <h2 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Top Milestones</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${renderMilestones(data.topMilestones, siteUrl)}
              </table>
            </td>
          </tr>

          <!-- New Opportunities -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <h2 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">New Opportunities</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${renderOpportunities(data.topOpportunities)}
              </table>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <p style="margin: 0 0 12px 0; font-size: 14px; color: #9ca3af;">
                Your project page: <a href="${siteUrl}/b/${encodeURIComponent(builder.handle)}" style="color: #3b82f6; text-decoration: none;">${escapeHtml(siteUrl)}/b/${escapeHtml(builder.handle)}</a>
              </p>
              <a href="${siteUrl}/dashboard" style="display: inline-block; padding: 12px 24px; background: #3b82f6; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 6px;">View your dashboard</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 0 0 0; border-top: 1px solid #1f2937;">
              <p style="margin: 0; font-size: 12px; color: #4b5563; line-height: 1.5;">
                You are receiving this email because you are a Buffalo Projects builder.
                To unsubscribe from weekly digests, update your notification preferences in your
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
