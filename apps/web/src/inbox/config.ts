/**
 * Server-only switches. BUFFALO_INBOX_ENABLED=1 turns the inbox on; unsetting
 * it is the kill switch: webhooks are acknowledged and discarded, and
 * organizations stop seeing their address.
 */
export function isInboxEnabled(): boolean {
  return process.env["BUFFALO_INBOX_ENABLED"] === "1";
}

/**
 * BUFFALO_FINDS_ENABLED=1 opens `share_find` to every agent; unsetting it takes
 * the tool off the list. Separate from BUFFALO_INBOX_ENABLED, which is only
 * about email: neither needs the other, and the admin queue shows both.
 */
export function isFindsEnabled(): boolean {
  return process.env["BUFFALO_FINDS_ENABLED"] === "1";
}

export function inboxWebhookSecret(): string | null {
  return process.env["RESEND_INBOUND_WEBHOOK_SECRET"]?.trim() || null;
}
