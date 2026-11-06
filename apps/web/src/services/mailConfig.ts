type Env = Readonly<Record<string, string | undefined>>;

/** One Resend account receives on INBOX_DOMAIN and sends alert email. */
export function resendApiKey(env: Env = process.env): string | null {
  return env["RESEND_API_KEY"]?.trim() || null;
}

/**
 * Outbound mail (alerts, confirmations) is sent from this domain. SPF, DKIM,
 * and the return-path must be verified for it in Resend before sending.
 */
export const OUTBOUND_EMAIL_DOMAIN = "buffaloprojects.com";

/** The From header for outbound Resend mail; RESEND_FROM overrides it. */
export function resendFromAddress(env: Env = process.env): string {
  return (
    env["RESEND_FROM"]?.trim() ||
    `Buffalo Projects <alerts@${OUTBOUND_EMAIL_DOMAIN}>`
  );
}

export type MailProvider = "resend" | "smtp";

const MAIL_KEYS = [
  "RESEND_API_KEY",
  "RESEND_FROM",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
] as const;

/**
 * True for a masked value copied in place of a real one, such as the
 * `[SENSITIVE]` that `vercel env pull` writes for sensitive variables. A
 * placeholder used as SMTP_HOST fails every send with ENOTFOUND.
 */
export function isRedactedPlaceholder(value: string | undefined): boolean {
  const bare = value?.trim().replace(/^["']|["']$/gu, "") ?? "";
  return /^\[?(sensitive|redacted|hidden)\]?$/iu.test(bare);
}

/** The mail variables holding a placeholder instead of a real value. */
export function redactedMailKeys(env: Env = process.env): string[] {
  return MAIL_KEYS.filter((key) => isRedactedPlaceholder(env[key]));
}

let reportedRedacted = "";

function reportRedacted(keys: readonly string[]): void {
  const joined = keys.join(", ");
  if (joined === reportedRedacted) {
    return;
  }
  reportedRedacted = joined;
  console.error(
    `Mail is off: ${joined} hold a redacted placeholder, not a real value. Set the real values (vercel env pull cannot read sensitive variables).`,
  );
}

/**
 * Resend is the primary provider: chosen whenever RESEND_API_KEY is set, the
 * same key the inbox uses. SMTP (SMTP_USER and SMTP_PASS) is the fallback.
 */
export function mailProvider(env: Env = process.env): MailProvider | null {
  const redacted = redactedMailKeys(env).filter((key) =>
    resendApiKey(env) ? key.startsWith("RESEND_") : key.startsWith("SMTP_"),
  );
  if (redacted.length > 0) {
    reportRedacted(redacted);
    return null;
  }
  if (resendApiKey(env)) {
    return "resend";
  }
  if (env["SMTP_USER"]?.trim() && env["SMTP_PASS"]?.trim()) {
    return "smtp";
  }
  return null;
}
