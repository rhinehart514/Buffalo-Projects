// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — SCORE DECAY EMAIL
// Notifies builders when their standout score drops due to inactivity
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { transporter, SMTP_FROM } from "@/services/emailTransport";
import { EMAIL_THEME } from "@/tokens/email";

export interface ScoreDecayEmailData {
  to: string;
  name: string;
  handle: string;
  previousScore: number;
  currentScore: number;
  daysSinceActive: number;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function sendScoreDecayEmail(
  data: ScoreDecayEmailData,
): Promise<void> {
  const firstName = data.name.split(" ")[0] || data.name;
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "https://buffaloprojects.com";
  const logWorkUrl = `${siteUrl}/app`;
  const scoreDrop = data.previousScore - data.currentScore;

  const subject = `Your score dropped ${scoreDrop} points`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${EMAIL_THEME.background}; font-family: 'Geist Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${EMAIL_THEME.background};">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%;">

          <!-- Header -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: ${EMAIL_THEME.text.primary};">Buffalo Projects</h1>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <p style="margin: 0; font-size: 16px; color: ${EMAIL_THEME.text.primary}; line-height: 1.5;">
                Hey ${escapeHtml(firstName)},
              </p>
              <p style="margin: 12px 0 0 0; font-size: 15px; color: ${EMAIL_THEME.text.secondary}; line-height: 1.5;">
                Your standout score dropped because you haven't logged work in ${data.daysSinceActive} days.
              </p>
            </td>
          </tr>

          <!-- Score Display -->
          <tr>
            <td style="padding: 0 0 32px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 24px; background: ${EMAIL_THEME.surfaceElevated}; border-radius: ${EMAIL_THEME.radius.sm};">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="text-align: center; padding: 0 16px;">
                          <div style="font-size: 14px; color: ${EMAIL_THEME.text.tertiary}; margin-bottom: 4px;">Was</div>
                          <div style="font-size: 36px; font-weight: 700; color: ${EMAIL_THEME.text.secondary}; text-decoration: line-through;">${data.previousScore}</div>
                        </td>
                        <td style="text-align: center; padding: 0 16px;">
                          <div style="font-size: 24px; color: ${EMAIL_THEME.warning};">→</div>
                        </td>
                        <td style="text-align: center; padding: 0 16px;">
                          <div style="font-size: 14px; color: ${EMAIL_THEME.text.tertiary}; margin-bottom: 4px;">Now</div>
                          <div style="font-size: 36px; font-weight: 700; color: ${EMAIL_THEME.warning};">${data.currentScore}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Explanation -->
          <tr>
            <td style="padding: 0 0 24px 0;">
              <p style="margin: 0; font-size: 14px; color: ${EMAIL_THEME.text.secondary}; line-height: 1.6;">
                Your score reflects recent activity. The good news: a few work entries will bring it back up.
                Even small updates count — a commit, a design iteration, a user conversation.
              </p>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding: 0 0 32px 0; text-align: center;">
              <a href="${logWorkUrl}" style="display: inline-block; padding: 14px 28px; background: ${EMAIL_THEME.primary}; color: ${EMAIL_THEME.text.inverse}; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: ${EMAIL_THEME.radius.sm};">Log work now</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 0 0 0; border-top: 1px solid ${EMAIL_THEME.divider};">
              <p style="margin: 0; font-size: 12px; color: ${EMAIL_THEME.text.tertiary}; line-height: 1.5;">
                You're receiving this because your score dropped significantly.
                We send at most one decay notification per week.
                <a href="${siteUrl}/app/settings" style="color: ${EMAIL_THEME.text.secondary}; text-decoration: underline;">Manage notifications</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: SMTP_FROM,
    to: data.to,
    subject,
    html,
  });
}
