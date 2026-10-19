/**
 * Server-only switches. BUFFALO_INBOX_ENABLED=1 turns the inbox on; unsetting
 * it is the kill switch: webhooks are acknowledged and discarded, and
 * organizations stop seeing their address.
 */
export function isInboxEnabled(): boolean {
  return process.env["BUFFALO_INBOX_ENABLED"] === "1";
}

export function inboxWebhookSecret(): string | null {
  return process.env["RESEND_INBOUND_WEBHOOK_SECRET"]?.trim() || null;
}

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
