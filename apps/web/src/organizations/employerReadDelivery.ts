import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { FirstAskDependencies } from "./employerReadComposition";
import { createEmployerReadStore } from "./employerReadStore";
import { loadOrganizationPage } from "./pageRead";
import { isOrganizationGrantActive } from "./policy";
import { parseGrantSnapshot } from "./repository";
import {
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "./storagePaths";

import { jobHistory } from "@/changes/jobHistoryLedger";
import { answerPooledAsks, listPooledAsks } from "@/exchanges/poolStore";
import { getPublicJobs } from "@/jobs/read";
import { escapeHtml } from "@/services/emailHtml";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { configuredMailer, type Mailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

type Env = Readonly<Record<string, string | undefined>>;

/** EMPLOYER_REPLY_EMAILS=1 lets a first ask email the reply link. Off, nothing is sent. */
export function employerReplySending(env: Env = process.env): boolean {
  return env["EMPLOYER_REPLY_EMAILS"]?.trim() === "1";
}

/**
 * The verified emails of the people who hold an Organization's page (owners
 * and stewards with an active grant), owners first. Nobody, for a page no one
 * has claimed.
 */
export async function organizationContacts(
  organizationId: string,
  options: {
    db?: Firestore;
    emailOf?: (uid: string) => Promise<string | null>;
  } = {},
): Promise<string[]> {
  const db = options.db ?? adminDb;
  const emailOf =
    options.emailOf ??
    (async (uid: string) => {
      const user = await adminAuth.getUser(uid);
      return user.emailVerified && user.email ? user.email : null;
    });
  const snapshot = await db
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(organizationId)
    .collection(ORGANIZATION_GRANTS_SUBCOLLECTION)
    .get();
  const holders = snapshot.docs
    .flatMap((document) => {
      try {
        const grant = parseGrantSnapshot(document, organizationId);
        return grant ? [grant] : [];
      } catch {
        return [];
      }
    })
    .filter(
      (grant) =>
        grant.subjectKind === "person" &&
        (grant.role === "owner" || grant.role === "steward") &&
        isOrganizationGrantActive(grant),
    )
    .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"));
  const emails = await Promise.all(
    holders.map((grant) => emailOf(grant.subjectId).catch(() => null)),
  );
  return [...new Set(emails.filter((email): email is string => !!email))];
}

/** The email that carries a reply link. The link is the whole secret, so it is never logged. */
export async function sendEmployerReadEmail(
  input: {
    readonly to: string;
    readonly organizationName: string;
    readonly path: string;
    readonly expiresAt: string;
  },
  mailer?: Mailer | null,
): Promise<"sent" | "failed" | "not_configured"> {
  try {
    const transport = mailer === undefined ? await configuredMailer() : mailer;
    if (!transport) {
      return "not_configured";
    }
    const url = new URL(input.path, getSiteUrl()).href;
    const until = new Date(input.expiresAt).toLocaleDateString("en-US", {
      timeZone: "America/New_York",
      dateStyle: "long",
    });
    const paragraphs = [
      `People in Buffalo are asking whether one of ${input.organizationName}'s openings is still open.`,
      "One tap per role answers all of them, and the answer shows on your job pages with today's date.",
      `Answer: ${url}`,
      `The link works until ${until}. Nobody who asked is named, and no account is needed.`,
    ];
    await transport.send({
      to: input.to,
      subject: `People in Buffalo are asking about your openings`,
      text: paragraphs.join("\n\n"),
      html: paragraphs
        .map((text, index) =>
          index === 2
            ? `<p><a href="${escapeHtml(url)}">Answer</a></p>`
            : `<p>${escapeHtml(text)}</p>`,
        )
        .join("\n"),
    });
    return "sent";
  } catch {
    logger.error("Employer reply email failed", {
      organization: input.organizationName,
    });
    return "failed";
  }
}

export const firstAskDependencies = (): FirstAskDependencies => ({
  store: createEmployerReadStore(),
  loadPage: loadOrganizationPage,
  history: jobHistory,
  jobs: getPublicJobs,
  pooled: (slug) => listPooledAsks(undefined, slug),
  tellAskers: (askIds, note, now) => answerPooledAsks(askIds, note, { now }),
  now: () => new Date(),
  contacts: (organizationId) => organizationContacts(organizationId),
  deliver: (input) => sendEmployerReadEmail(input),
  sending: () => employerReplySending(),
});
