# Buffalo Inbox

Organizations add `<their-slug>@in.buffaloprojects.com` to their newsletter list. Anyone can forward an event email to `tips@in.buffaloprojects.com`. Each email lands in the admin review queue (Admin, Events tab, "Inbox to review") with the events Jev read from it. Nothing is published until an admin approves one event. The approved event becomes an `eventRecords` entry credited to the organization, and the next daily `events:refresh` publishes it like any other admin event.

This is step 1: intake and review. The inbox never publishes on its own.

## How a message flows

1. Resend receives mail for `in.buffaloprojects.com` and posts `email.received` (metadata only) to `POST /api/inbox/email`.
2. The route verifies the Svix signature with `RESEND_INBOUND_WEBHOOK_SECRET`. It refuses everything while the secret is unset (503), and rejects bad or stale signatures (401, five-minute tolerance).
3. Routing reads the first `@in.buffaloprojects.com` recipient (envelope recipients first; `+tags` ignored):
   - `tips@`: a community tip.
   - `<slug>@`: that organization. It must exist and be active.
   - Anything else, including reserved role addresses (`postmaster`, `abuse` and others in `src/inbox/contracts.ts`), is acknowledged with 200, logged to system logs as a webhook warning, and discarded.
4. Opted-out routes are discarded. Each route is rate-limited (`api.webhook-inbound`, keyed `inbox:<route>`).
5. Dedupe: the Firestore document id in `inboxMessages` is a SHA-256 of the email's Message-ID (or the Resend email id when there is none). Retries, and the same newsletter sent to two inbox addresses, create one message.
6. The body comes from the Received Emails API (`GET /emails/receiving/{id}`, `RESEND_API_KEY`). It is reduced to Markdown: images and tracking pixels removed, click wrappers unwrapped or dropped, tracking parameters stripped, unsubscribe and footer blocks cut, a forwarder's note and the forwarded-message header removed, and email addresses and phone numbers redacted. Only the sender's domain, SPF/DKIM/DMARC results and an attachment count are kept, never the sender's address. Attachments are not read in this step.
7. Extraction uses the same Jev page reader as the daily refresh (`events/pageEvents.ts`). Every field quotes the email, and drafts that fail the quote check are dropped. Drafts are flagged `publicness` when the email gives no link and no public signal ("open to the public", tickets, register, RSVP), or says members-only or invite-only. They are flagged `link` when there is no event link, and `duplicate` when they resemble a published event. Without `TYPESAFE_API_KEY` the message waits as `pending_extraction`, and an admin can press "Read events now" once the key is available.
8. Raw content expires 30 days after receipt (`contentExpiresAt`). Drafted candidates and their quotes stay as the review record.

## Review rules

- An approval needs a reason and a public `https://` source link. A link to `in.buffaloprojects.com` is refused.
- An organization's event is always credited to that organization: the server overwrites `host` with its display name.
- A tip must name its real host before approval.
- Ids already published by the CSV or a feed are refused, the same rule as the admin event form.
- "Dismiss message" rejects the remaining drafts. "Stop this inbox" also writes `inboxOptOuts/<route>`, and later mail to that address is discarded.

## Trust rules

- **Credit always.** Every approved event names the organization and links to its own page.
- **Public only.** Approve an event only when the email or its link shows the public can attend. Members-only and invite-only events are rejected.
- **Instant opt-out.** When an organization asks to stop, press "Stop this inbox" on any of its messages, or unset the kill switch for everyone. Withdraw already-approved events from the One-off events list.
- **Never Slack.** Inbox content is never posted to Slack or any other channel, and never used for outreach. It exists only to list public events.
- **Minimum retention.** Sanitized content is kept for 30 days for review, then purged.

## Setup Jacob must do

None of this is done by the code change.

1. **DNS.** In Resend, add the domain `in.buffaloprojects.com` (a subdomain, so existing `buffaloprojects.com` mail is untouched), enable receiving, and copy the MX record Resend shows to the DNS provider for that subdomain. Resend's MX must be the lowest-priority MX for the subdomain. Wait until receiving shows as verified.
2. **Webhook.** In Resend, create a webhook for the event `email.received` pointing to `https://buffaloprojects.com/api/inbox/email`. Copy its signing secret (`whsec_...`).
3. **Vercel environment (Production).**
   - `RESEND_INBOUND_WEBHOOK_SECRET`: the webhook signing secret.
   - `RESEND_API_KEY`: a Resend API key that can read received emails.
   - `TYPESAFE_API_KEY`: already used by the events refresh. Without it, messages wait for extraction.
   - `BUFFALO_INBOX_ENABLED=1`: turns the inbox on and shows each organization its address on its manage page.
   - `CRON_SECRET`: only if the cleanup route is scheduled (below).
4. Redeploy, then send a test newsletter to an organization's address and to `tips@`, and confirm both appear under Admin, Events.

## Kill switch

Unset `BUFFALO_INBOX_ENABLED` (or set anything other than `1`) and redeploy. Webhooks are then acknowledged and discarded after signature checks, nothing is fetched or stored, and organizations stop seeing their address. To stop a single organization, use "Stop this inbox". To stop Resend from calling at all, disable the webhook in Resend.

## Content cleanup

`GET /api/cron/inbox-cleanup` purges content past `contentExpiresAt`. It requires `Authorization: Bearer $CRON_SECRET`. It is intentionally **not** in the Vercel cron config. To schedule it daily, add `{ "path": "/api/cron/inbox-cleanup", "schedule": "0 9 * * *" }` to `apps/web/vercel.json` crons and set `CRON_SECRET`. Until it is scheduled, run it by hand or expect content to outlive 30 days.

## Code map

| Concern                                     | Code                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| Contracts, address format, retention        | `apps/web/src/inbox/contracts.ts`                                       |
| Signature verification (no new dependency)  | `apps/web/src/inbox/signature.ts`                                       |
| Routing                                     | `apps/web/src/inbox/routing.ts`                                         |
| Sanitizing                                  | `apps/web/src/inbox/sanitize.ts`                                        |
| Extraction, publicness, duplicates          | `apps/web/src/inbox/extract.ts`                                         |
| Webhook flow                                | `apps/web/src/inbox/intake.ts`, `app/api/inbox/email/route.ts`          |
| Firestore (`inboxMessages`, `inboxOptOuts`) | `apps/web/src/inbox/store.ts`                                           |
| Admin review API and UI                     | `app/api/admin/inbox/`, `app/(authenticated)/admin/tabs/InboxQueue.tsx` |
| Organization address card                   | retired with `/manage` (ADR 0006); the inbox store and admin review stay |

## Known limits

- Attachments (PDF and image flyers) are counted, not read.
- Organization slugs longer than 64 characters cannot be email local parts.
- Anyone who knows an organization's address can send to it. Review, SPF/DKIM/DMARC results and the sender domain shown to the admin are the defense. Nothing auto-publishes.
- Extraction runs inside the webhook request (Jev, 15-second timeout). A failure leaves the message `pending_extraction` for a manual retry.
