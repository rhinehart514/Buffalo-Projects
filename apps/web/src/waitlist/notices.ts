// The two moments a person on the waitlist is told something: they joined,
// and they were let in. Each sends one email (emails.ts), and only when
// WAITLIST_EMAILS is exactly "1"; otherwise nothing is sent and a debug line
// says so. Turning it on is the owner's call, because the product then emails
// people who signed up. A failure here never fails the join or the admission:
// it is caught, logged without the address, and the store carries on.

import type { WaitlistEntry } from "./contracts";
import { renderAdmittedEmail, renderJoinedEmail } from "./emails";
import { createWaitlistLeaveToken, waitlistLeavePath } from "./emailsLeave";

import { configuredMailer, type Mailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

type Env = Readonly<Record<string, string | undefined>>;

/** WAITLIST_EMAILS=1 sends the waitlist emails. Anything else, nothing is sent. */
export function waitlistEmailsOn(env: Env = process.env): boolean {
  return env["WAITLIST_EMAILS"] === "1";
}

/** The hooks the store calls; tests pass their own. */
export interface WaitlistNotices {
  readonly onJoined: (entry: WaitlistEntry) => Promise<void>;
  readonly onAdmitted: (entry: WaitlistEntry) => Promise<void>;
}

export interface WaitlistEmailDependencies {
  readonly enabled: () => boolean;
  /** Null when no mail provider is set up. */
  readonly mailer: () => Promise<Mailer | null>;
  /** The site, with no trailing slash. */
  readonly site: () => string;
  /** The full leave link for an entry. Throws when it cannot be signed. */
  readonly leaveUrl: (entryId: string) => string;
  /** True once per entry, ever (store.claimAdmittedNotice). */
  readonly claimAdmitted: (entryId: string) => Promise<boolean>;
}

/** The notices, sending through these dependencies. */
export function createWaitlistNotices(
  dependencies: WaitlistEmailDependencies,
): WaitlistNotices {
  async function mailerFor(moment: string): Promise<Mailer | null> {
    if (!dependencies.enabled()) {
      logger.debug(
        `[waitlist] ${moment} email not sent: WAITLIST_EMAILS is not 1`,
      );
      return null;
    }
    const mailer = await dependencies.mailer();
    if (!mailer) {
      logger.debug(
        `[waitlist] ${moment} email not sent: no mail provider is set up`,
      );
    }
    return mailer;
  }

  return {
    /** A person joined the line for the first time, or came back after leaving it. */
    async onJoined(entry) {
      try {
        const mailer = await mailerFor("joined");
        if (!mailer) {
          return;
        }
        const email = renderJoinedEmail({
          site: dependencies.site(),
          leaveUrl: dependencies.leaveUrl(entry.id),
        });
        await mailer.send({ to: entry.email, ...email });
      } catch (error) {
        logger.error("[waitlist] joined email failed", {
          error: error instanceof Error ? error.message : "unknown",
        });
      }
    },

    /**
     * The owner let a person in. Called on every admission, so an admission
     * undone and made again calls it again: the claim keeps it to one email.
     */
    async onAdmitted(entry) {
      try {
        const mailer = await mailerFor("admitted");
        if (!mailer) {
          return;
        }
        const email = renderAdmittedEmail({
          site: dependencies.site(),
          hasProject: entry.projectAt !== null,
        });
        if (
          entry.noticeAdmittedAt ||
          !(await dependencies.claimAdmitted(entry.id))
        ) {
          logger.debug("[waitlist] admitted email not sent: already sent once");
          return;
        }
        await mailer.send({ to: entry.email, ...email });
      } catch (error) {
        logger.error("[waitlist] admitted email failed", {
          error: error instanceof Error ? error.message : "unknown",
        });
      }
    },
  };
}

/** Production: the shared mailer, the site address, signed leave links. */
export const waitlistNotices: WaitlistNotices = createWaitlistNotices({
  enabled: () => waitlistEmailsOn(),
  mailer: () => configuredMailer(),
  site: () => getSiteUrl(),
  leaveUrl: (entryId) =>
    `${getSiteUrl()}${waitlistLeavePath(createWaitlistLeaveToken(entryId))}`,
  claimAdmitted: async (entryId) => {
    // Loaded when needed: the store imports this file.
    const { claimAdmittedNotice } = await import("./store");
    return claimAdmittedNotice(entryId);
  },
});

export const { onJoined, onAdmitted } = waitlistNotices;
