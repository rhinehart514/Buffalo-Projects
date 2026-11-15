import { hasContent, type Digest, type InterestMark } from "./digest";
import { renderDigestEmail, type DigestLinks } from "./email";
import type { AlertsStore } from "./store";

import { oneClickUnsubscribeHeaders, type Mailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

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
    interestMatches: number;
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
  /** Remembers what "tell me" interests were told; absent in tests that don't need it. */
  interests?: {
    markNotified(uid: string, mark: InterestMark): Promise<void>;
  };
  addresses: ReadonlyMap<string, string>;
  site: string;
  /** Absolute unsubscribe and manage links for one recipient. */
  links: (uid: string) => Omit<DigestLinks, "site">;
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
    let outcome: "empty" | "no-address" | "sent" | "failed" = "empty";
    const address = input.addresses.get(digest.uid);
    if (!hasContent(digest)) {
      report.empty += 1;
    } else if (!address) {
      report.noAddress += 1;
      outcome = "no-address";
    } else {
      outcome = "sent";
      const links = input.links(digest.uid);
      const email = renderDigestEmail(digest, { site: input.site, ...links });
      report.emails.push({
        uid: digest.uid,
        to: maskAddress(address),
        subject: email.subject,
        text: dryRun ? email.text : null,
        eventAlerts: digest.eventAlerts.length,
        interestMatches: digest.interestMatches.length,
      });
      if (input.mailer) {
        try {
          await input.mailer.send({
            to: address,
            ...email,
            headers: oneClickUnsubscribeHeaders(links.unsubscribe),
          });
          report.sent += 1;
        } catch (error) {
          outcome = "failed";
          report.failed += 1;
          logger.error("Alert email failed", {
            uid: digest.uid,
            error: error instanceof Error ? error.message : "send_failed",
          });
        }
      }
    }
    // A failed send is retried on the next run: its window stays open.
    if (!dryRun && (outcome === "empty" || outcome === "sent")) {
      if (digest.checkedThrough) {
        await input.store.markChecked(digest.uid, digest.checkedThrough);
      }
      if (digest.interestMark) {
        await input.interests?.markNotified(digest.uid, digest.interestMark);
      }
    }
  }
  return report;
}
