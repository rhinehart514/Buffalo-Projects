#!/usr/bin/env node

/**
 * One-off script: Send Buffalo Projects marketing materials via email.
 *
 * Usage:
 *   node scripts/send-marketing-email.cjs <recipient-email>
 *
 * Requires SMTP_USER and SMTP_PASS in .env.local
 */

const nodemailer = require("nodemailer");
const path = require("path");
const fs = require("fs");

// Load .env.local
const envPath = path.resolve(__dirname, "../.env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) process.env[match[1].trim()] = match[2].trim();
  }
}

const SLIDES_DIR = path.resolve(__dirname, "../public/slides");

const recipient = process.argv[2];
if (!recipient) {
  console.error("Usage: node scripts/send-marketing-email.cjs <email>");
  process.exit(1);
}

const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const host = process.env.SMTP_HOST || "smtp.gmail.com";
const port = parseInt(process.env.SMTP_PORT || "587", 10);

if (!user || !pass) {
  console.error("SMTP_USER and SMTP_PASS must be set in .env.local");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: { user, pass },
});

const from = process.env.SMTP_FROM || `"Buffalo Projects" <${user}>`;

// Collect all PDF attachments
const pdfs = [
  "buffalo-projects-one-pager.pdf",
  "buffalo-projects-info-session.pdf",
  "buffalo-projects-presentation-deck.pdf",
  "buffalo-projects-linkedin-single.pdf",
  "buffalo-projects-linkedin-carousel.pdf",
];

const attachments = pdfs
  .map((f) => ({ filename: f, path: path.join(SLIDES_DIR, f) }))
  .filter((a) => fs.existsSync(a.path));

const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#000;padding:48px 24px;">
    <tr><td>
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
        <tr><td style="padding-bottom:8px;">
          <span style="font-family:monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(96,165,250,0.7);">Buffalo Projects</span>
        </td></tr>
        <tr><td style="padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,0.06);">
          <h1 style="margin:0;font-size:28px;font-weight:700;letter-spacing:-0.5px;color:#fff;">
            Marketing Materials — Spring 2026
          </h1>
        </td></tr>
        <tr><td style="padding-top:32px;padding-bottom:32px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.6);">
            Attached are all current marketing deliverables:
          </p>
          <ul style="margin:0;padding:0 0 0 20px;font-size:15px;line-height:2;color:rgba(255,255,255,0.5);">
            <li><strong style="color:#fff;">One-Pager</strong> — Letter-format program overview (PDF)</li>
            <li><strong style="color:#fff;">Info Session Deck</strong> — 11-slide presentation for March 13</li>
            <li><strong style="color:#fff;">Partner Presentation</strong> — 18-slide deep dive (1920x1080)</li>
            <li><strong style="color:#fff;">LinkedIn Single</strong> — Single post graphic (1080x1350)</li>
            <li><strong style="color:#fff;">LinkedIn Carousel</strong> — 4-slide carousel (1080x1350)</li>
          </ul>
        </td></tr>
        <tr><td style="padding-bottom:32px;">
          <p style="margin:0;font-size:14px;line-height:1.6;color:rgba(255,255,255,0.3);">
            Timeline: Apps close Mar 14 · Kickoff Mar 22 · Demo Day Apr 26
          </p>
        </td></tr>
        <tr><td style="border-top:1px solid rgba(255,255,255,0.06);padding-top:24px;">
          <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.2);">
            Generated from buffaloprojects.com slide pipeline
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
`.trim();

async function main() {
  console.log(`\nSending ${attachments.length} PDFs to ${recipient}...\n`);

  try {
    const info = await transporter.sendMail({
      from,
      to: recipient,
      subject: "Buffalo Projects — Marketing Materials (Spring 2026)",
      html,
      attachments,
    });
    console.log(`Done. Message ID: ${info.messageId}\n`);
  } catch (err) {
    console.error("Failed to send:", err.message);
    process.exit(1);
  }
}

main();
