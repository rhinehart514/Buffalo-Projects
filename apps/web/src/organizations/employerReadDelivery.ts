import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { createEmployerEmailStore } from "./employerEmailStore";
import {
  employerReadDefaults,
  type FirstAskDependencies,
} from "./employerReadComposition";

import { getSiteUrl } from "@/lib/siteOrigin";
import { isOrganizationGrantActive } from "@/organizationRecord/policy";
import { parseGrantSnapshot } from "@/organizationRecord/repository";
import {
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "@/organizationRecord/storagePaths";
import { escapeHtml } from "@/services/emailHtml";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import {
  configuredMailer,
  oneClickUnsubscribeHeaders,
  type Mailer,
} from "@/services/mailer";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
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

/** "Line Cook", "Line Cook and Host", "Line Cook, Host and 2 more". */
function named(titles: readonly string[]): string {
  const [first, second, ...rest] = titles;
  return rest.length > 0
    ? `${first}, ${second} and ${rest.length} more`
    : [first, second].filter(Boolean).join(" and ");
}

const longDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    dateStyle: "long",
  });

/** What each email says before its link: the monthly question, or that people are asking. */
function opening(input: Parameters<FirstAskDependencies["deliver"]>[0]): {
  subject: string;
  lines: string[];
} {
  const { organizationName, monthly } = input;
  if (!monthly) {
    return {
      subject: "People in Buffalo are asking about your openings",
      lines: [
        `People in Buffalo are asking whether one of ${organizationName}'s openings is still open.`,
        "One tap per role answers all of them, and the answer shows on your job pages with today's date.",
      ],
    };
  }
  const { roles, comingDown, on } = monthly;
  return {
    subject:
      roles === 1
        ? `Is this ${organizationName} job still open?`
        : `Are these ${organizationName} jobs still open?`,
    lines: [
      `Tell people in Buffalo what ${organizationName} still has open. It's one tap per role: still hiring, filled or always hiring. Your answer shows on each job with today's date.`,
      ...(comingDown.length > 0
        ? [
            `${named(comingDown)} ${comingDown.length === 1 ? "comes" : "come"} down on ${longDay(on)} if we don't hear from you. One tap puts ${comingDown.length === 1 ? "it" : "them"} back.`,
          ]
        : []),
    ],
  };
}

/** The email that carries a reply link. The link is the whole secret, so it is never logged. */
export async function sendEmployerReadEmail(
  input: Parameters<FirstAskDependencies["deliver"]>[0],
  mailer?: Mailer | null,
): Promise<"sent" | "failed" | "not_configured"> {
  try {
    const transport = mailer === undefined ? await configuredMailer() : mailer;
    if (!transport) {
      return "not_configured";
    }
    const answer = new URL(input.path, getSiteUrl()).href;
    const stop = new URL(`/api${input.path}/stop`, getSiteUrl()).href;
    const { subject, lines } = opening(input);
    const until = `The link works until ${longDay(input.expiresAt)}. ${
      input.monthly ? "No" : "Nobody who asked is named, and no"
    } account is needed.`;
    const rule = "We email about your jobs once a month at most.";
    const link = (url: string, label: string) =>
      `<a href="${escapeHtml(url)}">${label}</a>`;
    await transport.send({
      to: input.to,
      subject,
      text: [
        ...lines,
        `Answer: ${answer}`,
        until,
        `${rule} Stop these emails: ${stop}`,
      ].join("\n\n"),
      html: [
        ...lines.map(escapeHtml),
        link(answer, "Answer"),
        escapeHtml(until),
        `${escapeHtml(rule)} ${link(stop, "Stop these emails")}`,
      ]
        .map((html) => `<p>${html}</p>`)
        .join("\n"),
      headers: oneClickUnsubscribeHeaders(stop),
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
  ...employerReadDefaults(),
  contacts: (organizationId) => organizationContacts(organizationId),
  deliver: (input) => sendEmployerReadEmail(input),
  sending: () => employerReplySending(),
  emails: createEmployerEmailStore(),
});
