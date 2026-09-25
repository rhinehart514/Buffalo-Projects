import { hasContent, type Digest } from "./digest";
import { renderDigestEmail } from "./email";
import type { AlertsStore } from "./store";

import { logger } from "@/utils/logger";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

/** The one thing delivery needs from a mail provider; tests pass a fake. */
export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/** Production mail through the shared nodemailer transport. */
export async function smtpMailer(): Promise<Mailer> {
  if (!process.env["SMTP_USER"] || !process.env["SMTP_PASS"]) {
    throw new Error("SMTP_USER and SMTP_PASS are required to send alerts.");
  }
  const { SMTP_FROM, transporter } = await import("@/services/emailTransport");
  return {
    async send(email) {
      await transporter.sendMail({ from: SMTP_FROM, ...email });
    },
  };
}

/** Recipient as written to a dry-run artifact: enough to recognize, not to mail. */
export function maskAddress(address: string): string {
  const [local = "", domain = ""] = address.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

export interface DeliveryReport {
  dryRun: boolean;
  /** People whose digest was due or who had a saved-event alert. */
  evaluated: number;
  sent: number;
  /** Due, but nothing new passed the filters and the judge. */
  empty: number;
  /** No verified address on the account. */
  noAddress: number;
  failed: number;
  /** Every saved search checked this run, with or without new matches. */
  checks: Array<{
    uid: string;
    query: string;
    candidates: number;
    judged: boolean;
    entries: number;
  }>;
  emails: Array<{
    uid: string;
    to: string;
    subject: string;
    /** The rendered body, in dry runs only: a real one holds a live unsubscribe link. */
    text: string | null;
    eventAlerts: number;
  }>;
}

/**
 * Sends one email per person with something to say, then records how far
 * their searches were checked. The report never carries a full address. A
 * dry run renders the same emails into the report and changes nothing.
 */
export async function deliverDigests(input: {
  digests: readonly Digest[];
  store: Pick<AlertsStore, "markChecked">;
  addresses: ReadonlyMap<string, string>;
  site: string;
  unsubscribeUrl: (uid: string) => string;
  mailer: Mailer | null;
}): Promise<DeliveryReport> {
  const dryRun = input.mailer === null;
  const report: DeliveryReport = {
    dryRun,
    evaluated: input.digests.length,
    sent: 0,
    empty: 0,
    noAddress: 0,
    failed: 0,
    checks: input.digests.flatMap((digest) =>
      digest.searches.map((search) => ({
        uid: digest.uid,
        query: search.query,
        candidates: search.candidates,
        judged: search.judged,
        entries: search.entries.length,
      })),
    ),
    emails: [],
  };
  for (const digest of input.digests) {
    let delivered = true;
    const address = input.addresses.get(digest.uid);
    if (!hasContent(digest)) {
      report.empty += 1;
    } else if (!address) {
      report.noAddress += 1;
    } else {
      const unsubscribe = input.unsubscribeUrl(digest.uid);
      const email = renderDigestEmail(digest, {
        site: input.site,
        unsubscribe,
      });
      report.emails.push({
        uid: digest.uid,
        to: maskAddress(address),
        subject: email.subject,
        text: dryRun ? email.text : null,
        eventAlerts: digest.eventAlerts.length,
      });
      if (input.mailer) {
        try {
          await input.mailer.send({
            to: address,
            ...email,
            headers: {
              "List-Unsubscribe": `<${unsubscribe}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          });
          report.sent += 1;
        } catch (error) {
          delivered = false;
          report.failed += 1;
          logger.error("Alert email failed", {
            uid: digest.uid,
            error: error instanceof Error ? error.message : "send_failed",
          });
        }
      }
    }
    // A failed send is retried on the next run: its window stays open.
    if (!dryRun && delivered && digest.checkedThrough) {
      await input.store.markChecked(digest.uid, digest.checkedThrough);
    }
  }
  return report;
}
