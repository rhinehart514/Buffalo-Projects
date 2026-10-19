import nodemailer from "nodemailer";

import { logger } from "@/utils/logger";

/**
 * SMTP fallback transport. Senders use `configuredMailer()` in ./mailer,
 * which picks Resend when RESEND_API_KEY is set and this transport otherwise.
 * Credentials come from environment variables — never hardcode.
 *
 * Required env vars:
 *   SMTP_HOST (default: smtp.gmail.com)
 *   SMTP_PORT (default: 587)
 *   SMTP_USER
 *   SMTP_PASS
 *   SMTP_FROM (default: "Buffalo Projects" <{SMTP_USER}>)
 */

const env = process.env;
const host = env["SMTP_HOST"] || "smtp.gmail.com";
const port = parseInt(env["SMTP_PORT"] || "587", 10);
const user = env["SMTP_USER"];
const pass = env["SMTP_PASS"];

if (!user || !pass) {
  logger.warn(
    "SMTP_USER or SMTP_PASS not set — emails will fail. Add them to .env.local or Vercel env vars.",
  );
}

/** A slow SMTP server must fail the send, not hold the request open. */
const SMTP_TIMEOUT_MS = 10_000;

export const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: { user: user || "", pass: pass || "" },
  connectionTimeout: SMTP_TIMEOUT_MS,
  greetingTimeout: SMTP_TIMEOUT_MS,
  socketTimeout: SMTP_TIMEOUT_MS,
});

export const SMTP_FROM =
  env["SMTP_FROM"] || `"Buffalo" <${user || "noreply@buffaloprojects.com"}>`;
