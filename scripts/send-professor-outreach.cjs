#!/usr/bin/env node

/**
 * Send professor outreach email for Buffalo Projects.
 *
 * Usage:
 *   node scripts/send-professor-outreach.cjs "Professor Miller" miller@buffalo.edu
 *   node scripts/send-professor-outreach.cjs "Professor Smith" smith@buffalo.edu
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

const name = process.argv[2];
const recipient = process.argv[3];

if (!name || !recipient) {
  console.error(
    'Usage: node scripts/send-professor-outreach.cjs "Professor Miller" miller@buffalo.edu',
  );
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

// Send as Jacob, not "Buffalo Projects" — personal outreach gets better responses
const from = process.env.OUTREACH_FROM || `"Jacob Rhinehart" <${user}>`;

const textBody = `Hi ${name},

My name is Jacob Rhinehart — I'm a UB student and former Panasci finalist, and I'm launching Buffalo Projects this spring: a free, 5-week program where students build something real using AI tools and present at Demo Day in April with investors and local founders in the room.

It's not just for students starting companies. It's for anyone who wants to differentiate themselves — a startup, a workflow, a community tool, anything real they can point to. In a market where a degree alone isn't enough anymore, that's what actually sets students apart.

If you'd be open to sharing this with your students, I'd be really grateful. I'd also love to come speak in a class if that's ever something you'd be interested in — happy to answer any questions and work around whatever works best for you.

Applications close March 15. buffaloprojects.com

Jacob Rhinehart`;

const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <p>Hi ${name},</p>

    <p>My name is Jacob Rhinehart &mdash; I'm a UB student and former Panasci finalist, and I'm launching <strong>Buffalo Projects</strong> this spring: a free, 5-week program where students build something real using AI tools and present at Demo Day in April with investors and local founders in the room.</p>

    <p>It's not just for students starting companies. It's for anyone who wants to differentiate themselves &mdash; a startup, a workflow, a community tool, anything real they can point to. In a market where a degree alone isn't enough anymore, that's what actually sets students apart.</p>

    <p>If you'd be open to sharing this with your students, I'd be really grateful. I'd also love to come speak in a class if that's ever something you'd be interested in &mdash; happy to answer any questions and work around whatever works best for you.</p>

    <p>Applications close March 15. <a href="https://buffaloprojects.com" style="color:#0070f3;text-decoration:none;">buffaloprojects.com</a></p>

    <p>Jacob Rhinehart</p>
  </div>
</body>
</html>
`.trim();

async function main() {
  console.log(`\nSending outreach to ${name} <${recipient}>...\n`);

  try {
    const info = await transporter.sendMail({
      from,
      to: recipient,
      subject: "Free student builder program — Buffalo Projects",
      text: textBody,
      html,
    });
    console.log(`Sent! Message ID: ${info.messageId}\n`);
  } catch (err) {
    console.error("Failed to send:", err.message);
    process.exit(1);
  }
}

main();
