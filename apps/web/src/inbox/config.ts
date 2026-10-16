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

export function resendApiKey(): string | null {
  return process.env["RESEND_API_KEY"]?.trim() || null;
}
