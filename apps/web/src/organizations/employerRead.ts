import { z } from "zod";

import type { OpenRole } from "./openRolesRead";

import { shownAskers, type PooledAsk } from "@/exchanges/pool";
import { LONG_RUNNING_DAYS } from "@/jobs/history/reposts";
import {
  ANSWER_FRESH_DAYS,
  EMPLOYER_ANSWERS,
  shortDay,
  type EmployerAnswer,
} from "@/organizationRecord/employerAnswer";

/**
 * One private link puts a few questions about its roles to one employer. The
 * rules here are pure: which roles to ask about, how each is described, what
 * a link has done. Storage is `employerReadStore.ts`.
 */

/** No more than this many questions are asked. More is a survey. */
export const QUESTIONS_PER_READ = 8;
/** Beyond the asked ones, how many stay on the page for someone with a minute. */
export const OPTIONAL_QUESTIONS = 32;
/** How long a link opens. */
export const READ_LINK_DAYS = 30;

const timestamp = z.iso.datetime();

export const readQuestionSchema = z
  .object({
    /** `roleTitleKey` of the role asked about. */
    key: z.string().min(1).max(300),
    /** Pooled asks this question answers; the people behind them hear the answer. */
    askIds: z.array(z.string().min(1).max(300)).max(60),
    /** People waiting on it, counted and never named. */
    askers: z.number().int().nonnegative(),
  })
  .strict();
export type ReadQuestion = z.infer<typeof readQuestionSchema>;

const publishedAnswerSchema = z
  .object({ answer: z.enum(EMPLOYER_ANSWERS), at: timestamp })
  .strict();

export const employerReadLinkSchema = z
  .object({
    schemaVersion: z.literal(1),
    organizationId: z.string().min(1).max(200),
    organizationSlug: z.string().min(1).max(160),
    organizationName: z.string().min(1).max(300),
    /** The Organization's own site domain when the link was made, if it has one. */
    siteDomain: z.string().min(1).max(253).nullable(),
    recipientEmail: z.email(),
    createdBy: z.string().min(1).max(200),
    createdAt: timestamp,
    expiresAt: timestamp,
    revokedAt: timestamp.nullable(),
    firstOpenedAt: timestamp.nullable(),
    /** Fixed when the link is made, asked ones first. */
    questions: z
      .array(readQuestionSchema)
      .max(QUESTIONS_PER_READ + OPTIONAL_QUESTIONS),
    /** What the employer has published, by role key. Nothing here is a draft. */
    published: z.record(z.string().min(1).max(300), publishedAnswerSchema),
    lastPublishedAt: timestamp.nullable(),
  })
  .strict();
export type EmployerReadLink = z.infer<typeof employerReadLinkSchema>;

/** The roles of one title, summed up for choosing and describing a question. */
export interface RoleSummary {
  readonly key: string;
  readonly title: string;
  readonly openings: number;
  /** Days the longest-running opening has been up; null without history. */
  readonly days: number | null;
  /** That opening was already up when reading began, so `days` is a floor. */
  readonly floor: boolean;
  readonly returns: number;
  readonly jobIds: readonly string[];
}

export function summarizeRoles(roles: readonly OpenRole[]): RoleSummary[] {
  const byKey = new Map<string, OpenRole[]>();
  for (const role of roles) {
    byKey.set(role.key, [...(byKey.get(role.key) ?? []), role]);
  }
  return [...byKey].map(([key, members]) => {
    const oldest = members.reduce<OpenRole | null>(
      (best, role) =>
        role.days !== null && (best === null || role.days > (best.days ?? -1))
          ? role
          : best,
      null,
    );
    return {
      key,
      title: members[0]!.title,
      openings: members.length,
      days: oldest?.days ?? null,
      floor: oldest?.floor ?? false,
      returns: Math.max(...members.map((role) => role.returns)),
      jobIds: members.map((role) => role.jobId),
    };
  });
}

/** A role is worth a question when it came back, has no known start, or has run long. */
const isUncertain = (role: RoleSummary): boolean =>
  role.returns > 0 || role.floor || (role.days ?? 0) >= LONG_RUNNING_DAYS;

/**
 * Which roles to ask about. First the questions people are waiting on (most
 * people, then longest waiting), then the roles we are least sure about
 * (titles that came back, then longest up). The first `QUESTIONS_PER_READ` are
 * the ask; the rest wait behind "if you have a minute". A role the employer
 * already answered lately (`freshKeys`) is not asked again.
 */
export function selectQuestions(input: {
  readonly roles: readonly OpenRole[];
  readonly pooled: readonly PooledAsk[];
  readonly freshKeys: ReadonlySet<string>;
  /** Jobs posted here whose month is up; asked right after what people ask. */
  readonly due?: readonly string[];
}): ReadQuestion[] {
  const summaries = summarizeRoles(input.roles);
  const keyOfJob = new Map(
    summaries.flatMap((role) =>
      role.jobIds.map((id) => [id, role.key] as const),
    ),
  );

  const waiting = new Map<
    string,
    { askIds: string[]; askers: Set<string>; since: string }
  >();
  for (const ask of input.pooled) {
    const key = keyOfJob.get(ask.jobId);
    if (key === undefined || ask.answer !== null || ask.askers.length === 0) {
      continue;
    }
    const known = waiting.get(key) ?? {
      askIds: [],
      askers: new Set<string>(),
      since: ask.firstAskedAt,
    };
    known.askIds.push(ask.id);
    ask.askers.forEach((asker) => known.askers.add(asker.uid));
    known.since =
      known.since < ask.firstAskedAt ? known.since : ask.firstAskedAt;
    waiting.set(key, known);
  }

  const asked = [...waiting]
    .sort(
      ([, left], [, right]) =>
        right.askers.size - left.askers.size ||
        left.since.localeCompare(right.since),
    )
    .map(
      ([key, item]): ReadQuestion => ({
        key,
        askIds: item.askIds,
        askers: item.askers.size,
      }),
    );
  const due = new Set(input.due?.filter((key) => !waiting.has(key)));
  const unsure = summaries
    .filter(
      (role) =>
        !waiting.has(role.key) &&
        !due.has(role.key) &&
        !input.freshKeys.has(role.key) &&
        isUncertain(role),
    )
    .sort(
      (left, right) =>
        right.returns - left.returns ||
        (right.days ?? -1) - (left.days ?? -1) ||
        left.title.localeCompare(right.title),
    )
    .map((role): ReadQuestion => ({ key: role.key, askIds: [], askers: 0 }));
  const timely = [...due].map(
    (key): ReadQuestion => ({ key, askIds: [], askers: 0 }),
  );
  return [...asked, ...timely, ...unsure].slice(
    0,
    QUESTIONS_PER_READ + OPTIONAL_QUESTIONS,
  );
}

/** Why a role is asked about, in the facts we have. Never names or counts a single asker. */
export function whyLine(
  role: RoleSummary,
  askers: number,
  historyStart: string | null,
): string {
  const parts: string[] = [];
  if (askers > 0) {
    const shown = shownAskers(askers);
    parts.push(
      shown === null
        ? "People are waiting to hear"
        : `${shown} people are waiting to hear`,
    );
  }
  if (role.floor && historyStart) {
    parts.push(`up since before ${shortDay(historyStart)}`);
  } else if (role.days !== null) {
    parts.push(
      role.days < 1
        ? "up today"
        : `up ${role.days} ${role.days === 1 ? "day" : "days"}`,
    );
  }
  if (role.returns > 0) {
    parts.push(
      role.returns === 1
        ? "posted again after closing"
        : `posted again ${role.returns} times after closing`,
    );
  }
  if (role.openings > 1) {
    parts.push(`${role.openings} openings`);
  }
  const line = parts.join(" · ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

export interface EmployerReadQuestionView {
  readonly key: string;
  readonly title: string;
  readonly why: string;
  /** What the employer has published for this role; null if nothing. */
  readonly answer: EmployerAnswer | null;
  readonly answeredAt: string | null;
}

/** What the reply screen shows. It carries no asker, only counts above the floor. */
export interface EmployerReadView {
  readonly organizationName: string;
  /** How many of `questions` are the ask; the rest are optional. */
  readonly asked: number;
  readonly questions: readonly EmployerReadQuestionView[];
  readonly expiresAt: string;
  readonly askAgainDays: number;
}

/**
 * The link's questions against the roles the page lists now. A question whose
 * role has since closed is left out.
 */
export function employerReadView(
  link: EmployerReadLink,
  roles: readonly OpenRole[],
  historyStart: string | null,
  /** Said in place of the usual facts, by role key: when it came down. */
  whys: ReadonlyMap<string, string> = new Map(),
): EmployerReadView {
  const byKey = new Map(summarizeRoles(roles).map((role) => [role.key, role]));
  const questions = link.questions.flatMap((question) => {
    const role = byKey.get(question.key);
    if (!role) {
      return [];
    }
    const published = link.published[question.key];
    return [
      {
        key: question.key,
        title: role.title,
        why:
          whys.get(question.key) ??
          whyLine(role, question.askers, historyStart),
        answer: published?.answer ?? null,
        answeredAt: published?.at ?? null,
      },
    ];
  });
  return {
    organizationName: link.organizationName,
    asked: Math.min(QUESTIONS_PER_READ, questions.length),
    questions,
    expiresAt: link.expiresAt,
    askAgainDays: ANSWER_FRESH_DAYS,
  };
}

export type ReadStatus =
  | "revoked"
  | "expired"
  | "published"
  | "opened"
  | "unopened";

/** Where a link stands, for the operator. */
export function readStatus(link: EmployerReadLink, now: Date): ReadStatus {
  if (link.revokedAt !== null) {
    return "revoked";
  }
  if (Object.keys(link.published).length > 0) {
    return "published";
  }
  if (Date.parse(link.expiresAt) <= now.getTime()) {
    return "expired";
  }
  return link.firstOpenedAt === null ? "unopened" : "opened";
}

/** The host of an Organization's own website, without `www.`. */
export function websiteDomain(website: string | null): string | null {
  if (!website) {
    return null;
  }
  try {
    return (
      new URL(website).hostname.replace(/^www\./u, "").toLowerCase() || null
    );
  } catch {
    return null;
  }
}

/**
 * Site domains where an address on the domain says nothing about who speaks
 * for one Organization: schools and governments give every student or staff
 * member an address, and shared hosts give every customer a subdomain.
 */
const REVIEW_ONLY_SUFFIXES = [
  ".edu",
  ".gov",
  ".mil",
  ".k12.ny.us",
  ".ny.us",
  ".github.io",
  ".wixsite.com",
  ".squarespace.com",
  ".wordpress.com",
  ".myshopify.com",
  ".webflow.io",
  ".vercel.app",
  ".netlify.app",
  ".carrd.co",
  ".godaddysites.com",
  ".weebly.com",
  ".blogspot.com",
] as const;

/**
 * Whether an address on this domain may take the Organization's page with no
 * person reviewing it. Stricter than `recipientDomain`: the email must be on
 * the site's own domain or one of its subdomains (never a parent of it), and
 * the site must not be a school, government or shared host.
 */
export function grantsOnDomain(
  email: string,
  siteDomain: string | null,
): boolean {
  const domain = email.split("@").at(-1)?.trim().toLowerCase();
  const site = siteDomain?.trim().toLowerCase();
  if (!site || !domain || !domain.includes(".") || !site.includes(".")) {
    return false;
  }
  if (REVIEW_ONLY_SUFFIXES.some((suffix) => `.${site}`.endsWith(suffix))) {
    return false;
  }
  return domain === site || domain.endsWith(`.${site}`);
}

/**
 * The domain whose addresses take this page at once, to say so on the page.
 * Null when we hold no website or its addresses are always reviewed.
 */
export function instantClaimDomain(website: string | null): string | null {
  const domain = websiteDomain(website);
  return domain && grantsOnDomain(`anyone@${domain}`, domain) ? domain : null;
}

export type RecipientDomain = "same" | "different" | "unknown";

/**
 * Whether the recipient's email is on the Organization's own website domain
 * (a subdomain either way counts). Never the apply link's domain: many
 * employers apply through a shared hiring system. A fact for the operator, not
 * a grant of anything.
 */
export function recipientDomain(
  email: string,
  siteDomain: string | null,
): RecipientDomain {
  const domain = email.split("@").at(-1)?.toLowerCase();
  if (!siteDomain || !domain || !domain.includes(".")) {
    return "unknown";
  }
  const within = (child: string, parent: string) =>
    child === parent || child.endsWith(`.${parent}`);
  return within(domain, siteDomain) || within(siteDomain, domain)
    ? "same"
    : "different";
}
