import "server-only";

import { createOrganizationAdjustments } from "./adjustments";
import type { OrganizationPublicProjectionV1 } from "./contracts";
import { ANSWER_FOR_ASKER, type EmployerAnswer } from "./employerAnswer";
import {
  employerReadView,
  QUESTIONS_PER_READ,
  selectQuestions,
  websiteDomain,
  type EmployerReadLink,
  type EmployerReadView,
} from "./employerRead";
import {
  createEmployerReadStore,
  employerReadPath,
  type EmployerReadStore,
} from "./employerReadStore";
import { organizationOpenRoles, type OpenRoleJob } from "./openRoles";
import type { OpenRolesRead } from "./openRolesRead";
import { loadOrganizationPage } from "./pageRead";
import type { RoleAnswers } from "./roleAnswers";
import { readRoleAnswers } from "./roleAnswersRead";
import { roleTitleKey } from "./roles";

import type { JobHistory } from "@/changes/jobHistory";
import { jobHistory } from "@/changes/jobHistoryLedger";
import type { PooledAsk } from "@/exchanges/pool";
import { listPooledAsks, answerPooledAsks } from "@/exchanges/poolStore";
import { getPublicJobs } from "@/jobs/read";

export interface EmployerReadDependencies {
  readonly store: EmployerReadStore;
  readonly loadPage: (
    slug: string,
  ) => Promise<OrganizationPublicProjectionV1 | null>;
  readonly history: () => JobHistory;
  readonly jobs: () => readonly OpenRoleJob[];
  readonly pooled: (organizationSlug: string) => Promise<PooledAsk[]>;
  readonly tellAskers: (
    askIds: readonly string[],
    note: string,
    now: Date,
  ) => Promise<void>;
  readonly now: () => Date;
  /** The one answer each role carries, wherever it was given. */
  readonly roleAnswers: (
    organizationId: string,
    roles: readonly { readonly recordId: string; readonly title: string }[],
  ) => Promise<RoleAnswers>;
  /** The one write of a role answer (`adjustments.answer`), signed by a link. */
  readonly answerRoles: (
    organizationId: string,
    linkId: string,
    entries: readonly {
      readonly recordId: string;
      readonly label: string;
      readonly answer: EmployerAnswer | null;
    }[],
    now: Date,
  ) => Promise<void>;
}

/** The production wiring, shared with the first-ask delivery. */
export const employerReadDefaults = (): EmployerReadDependencies => ({
  roleAnswers: (organizationId, roles) =>
    readRoleAnswers(organizationId, roles),
  answerRoles: async (organizationId, linkId, entries, now) => {
    await createOrganizationAdjustments().answer(
      organizationId,
      { kind: "link", linkId },
      entries,
      now,
    );
  },
  store: createEmployerReadStore(),
  loadPage: loadOrganizationPage,
  history: jobHistory,
  jobs: getPublicJobs,
  pooled: (slug) => listPooledAsks(undefined, slug),
  tellAskers: (askIds, note, now) => answerPooledAsks(askIds, note, { now }),
  now: () => new Date(),
});

/** The Organization's roles as the reply screen reads them: ages, answers and all. */
async function rolesOf(
  link: EmployerReadLink,
  dependencies: EmployerReadDependencies,
): Promise<OpenRolesRead | null> {
  const projection = await dependencies.loadPage(link.organizationSlug);
  if (!projection || projection.organization.id !== link.organizationId) {
    return null;
  }
  return organizationOpenRoles(projection, {
    history: dependencies.history(),
    changes: null,
    jobs: dependencies.jobs(),
    answers: new Map(),
  });
}

export type CreateOutcome =
  | {
      readonly kind: "created";
      readonly token: string;
      readonly link: EmployerReadLink;
      readonly asked: number;
      readonly optional: number;
    }
  | { readonly kind: "no-organization" }
  | { readonly kind: "nothing-to-ask" };

/**
 * Makes a link for one Organization: the questions people are waiting on,
 * then the roles least certain, fixed now. Nothing is sent; the operator
 * passes the link on.
 */
export async function createEmployerRead(
  input: {
    readonly organizationSlug: string;
    readonly recipientEmail: string;
    readonly createdBy: string;
  },
  dependencies: EmployerReadDependencies = employerReadDefaults(),
): Promise<CreateOutcome> {
  const projection = await dependencies.loadPage(input.organizationSlug);
  if (!projection) {
    return { kind: "no-organization" };
  }
  const { organization } = projection;
  const now = dependencies.now();
  const [answers, pooled] = await Promise.all([
    dependencies.roleAnswers(organization.id, projection.jobs),
    dependencies.pooled(organization.slug),
  ]);
  const read = organizationOpenRoles(projection, {
    history: dependencies.history(),
    changes: null,
    jobs: dependencies.jobs(),
    answers: new Map(),
  });
  const questions = selectQuestions({
    roles: read.roles,
    pooled,
    freshKeys: new Set(
      [...answers.byKey].flatMap(([key, answer]) =>
        answer.fresh ? [key] : [],
      ),
    ),
  });
  if (questions.length === 0) {
    return { kind: "nothing-to-ask" };
  }
  const { token, link } = await dependencies.store.create({
    organizationId: organization.id,
    organizationSlug: organization.slug,
    organizationName: organization.displayName,
    siteDomain: websiteDomain(organization.canonicalWebsite),
    recipientEmail: input.recipientEmail,
    createdBy: input.createdBy,
    questions,
    now,
  });
  const asked = Math.min(questions.length, QUESTIONS_PER_READ);
  return {
    kind: "created",
    token,
    link,
    asked,
    optional: questions.length - asked,
  };
}

/**
 * The screen behind a link shows each role's one answer, whether it was given
 * here or by the team on its page, so the two never disagree.
 */
async function viewOf(
  link: EmployerReadLink,
  dependencies: EmployerReadDependencies,
): Promise<EmployerReadView | null> {
  const projection = await dependencies.loadPage(link.organizationSlug);
  const read = await rolesOf(link, dependencies);
  if (!read || !projection) {
    return null;
  }
  const answers = await dependencies.roleAnswers(
    link.organizationId,
    projection.jobs,
  );
  const published = Object.fromEntries(
    link.questions.flatMap((question) => {
      const answer = answers.byKey.get(question.key);
      return answer?.fresh
        ? [[question.key, { answer: answer.answer, at: answer.at }]]
        : [];
    }),
  );
  // A role answered Filled leaves the listings; its question stays on the
  // screen, named as it was, so the answer can still be changed.
  const listed = new Set(read.roles.map((role) => role.key));
  const filled = link.questions.flatMap((question) => {
    const answer = answers.byKey.get(question.key);
    return answer?.answer === "filled" && !listed.has(question.key)
      ? [
          {
            id: `filled:${question.key}`,
            key: question.key,
            title: answer.title,
            href: "",
            jobId: "",
            place: "",
            days: null,
            floor: false,
            returns: 0,
            pay: null,
            applyHref: null,
            said: null,
          },
        ]
      : [];
  });
  return employerReadView(
    { ...link, published },
    [...read.roles, ...filled],
    read.historyStart,
  );
}

/** The screen behind a link, or null when the link is closed or its Organization is gone. */
export async function openEmployerRead(
  token: string,
  dependencies: EmployerReadDependencies = employerReadDefaults(),
): Promise<EmployerReadView | null> {
  const link = await dependencies.store.open(token, {
    now: dependencies.now(),
    touch: true,
  });
  return link ? viewOf(link, dependencies) : null;
}

export type PublishResult =
  | { readonly kind: "published"; readonly view: EmployerReadView }
  | { readonly kind: "closed" };

/**
 * Publishes the employer's answers. Each new answer also goes to the people
 * who asked, in the words the employer chose.
 */
export async function publishEmployerRead(
  token: string,
  answers: Readonly<Record<string, EmployerAnswer | null>>,
  dependencies: EmployerReadDependencies = employerReadDefaults(),
): Promise<PublishResult> {
  const now = dependencies.now();
  const outcome = await dependencies.store.publish(token, answers, now);
  if (outcome.kind === "closed") {
    return { kind: "closed" };
  }
  // The answer itself lives on each opening of that title, the same place the
  // team's page writes it; the link keeps only its own receipt.
  const projection = await dependencies.loadPage(outcome.link.organizationSlug);
  if (
    projection &&
    projection.organization.id === outcome.link.organizationId
  ) {
    const asked = new Set(
      outcome.link.questions.map((question) => question.key),
    );
    const entries = projection.jobs.flatMap((job) => {
      const key = roleTitleKey(job.title);
      return asked.has(key) && Object.hasOwn(answers, key)
        ? [
            {
              recordId: job.recordId,
              label: job.title,
              answer: answers[key] ?? null,
            },
          ]
        : [];
    });
    if (entries.length > 0) {
      await dependencies.answerRoles(
        outcome.link.organizationId,
        outcome.id,
        entries,
        now,
      );
    }
  }
  for (const question of outcome.changed) {
    const answer = outcome.link.published[question.key]?.answer;
    if (answer && question.askIds.length > 0) {
      await dependencies.tellAskers(
        question.askIds,
        ANSWER_FOR_ASKER[answer],
        now,
      );
    }
  }
  const view = await viewOf(outcome.link, dependencies);
  return view ? { kind: "published", view } : { kind: "closed" };
}

/** Who can be sent an Organization's reply link, and how it reaches them. */
export interface FirstAskDependencies extends EmployerReadDependencies {
  /** Verified emails of the people who hold the Organization's page. */
  readonly contacts: (organizationId: string) => Promise<readonly string[]>;
  /** Sends the link. Only called when sending is switched on. */
  readonly deliver: (input: {
    readonly to: string;
    readonly organizationName: string;
    readonly path: string;
    readonly expiresAt: string;
  }) => Promise<"sent" | "failed" | "not_configured">;
  /** EMPLOYER_REPLY_EMAILS=1. Off by default: nothing is sent. */
  readonly sending: () => boolean;
}

export type FirstAskOutcome =
  | { readonly kind: "no-organization" }
  /** The role is no longer listed, so there is nothing to ask. */
  | { readonly kind: "closed" }
  /** A link already out asks about this role; the new asker hears with the rest. */
  | { readonly kind: "already-asked" }
  /** Nobody holds the page yet: the operator makes and passes on the link. */
  | { readonly kind: "no-contact" }
  | {
      readonly kind: "made";
      readonly recipientEmail: string;
      readonly delivery: "sent" | "failed" | "not_configured" | "off";
    };

/** Whether a role's posting is listed on the Organization's page now. */
export async function isRoleOpen(
  input: { readonly organizationSlug: string; readonly jobId: string },
  dependencies: EmployerReadDependencies = employerReadDefaults(),
): Promise<boolean | null> {
  const projection = await dependencies.loadPage(input.organizationSlug);
  if (!projection) {
    return null;
  }
  const read = organizationOpenRoles(projection, {
    history: dependencies.history(),
    changes: null,
    jobs: dependencies.jobs(),
    answers: new Map(),
  });
  return read.roles.some((role) => role.jobId === input.jobId);
}

/**
 * Someone asked about one of an Organization's roles. When nobody has been
 * asked about it yet and the Organization has someone on its page, a reply
 * link is made for them at once and, with sending on, emailed. Nobody on the
 * page leaves it to the operator, who sees the people waiting.
 */
export async function startEmployerReadOnAsk(
  input: { readonly organizationSlug: string; readonly jobId: string },
  dependencies: FirstAskDependencies,
): Promise<FirstAskOutcome> {
  const projection = await dependencies.loadPage(input.organizationSlug);
  if (!projection) {
    return { kind: "no-organization" };
  }
  const { organization } = projection;
  const now = dependencies.now();
  const read = organizationOpenRoles(projection, {
    history: dependencies.history(),
    changes: null,
    jobs: dependencies.jobs(),
    answers: new Map(),
  });
  const role = read.roles.find((item) => item.jobId === input.jobId);
  if (!role) {
    return { kind: "closed" };
  }
  const out = await dependencies.store.openFor(organization.id, now);
  if (
    out.some((link) =>
      link.questions.some((question) => question.key === role.key),
    )
  ) {
    return { kind: "already-asked" };
  }
  const [recipient] = await dependencies.contacts(organization.id);
  if (!recipient) {
    return { kind: "no-contact" };
  }
  const made = await createEmployerRead(
    {
      organizationSlug: organization.slug,
      recipientEmail: recipient,
      createdBy: FIRST_ASK_CREATOR,
    },
    dependencies,
  );
  if (made.kind !== "created") {
    return made.kind === "no-organization"
      ? { kind: "no-organization" }
      : { kind: "already-asked" };
  }
  const delivery = dependencies.sending()
    ? await dependencies.deliver({
        to: recipient,
        organizationName: organization.displayName,
        path: employerReadPath(made.token),
        expiresAt: made.link.expiresAt,
      })
    : "off";
  return { kind: "made", recipientEmail: recipient, delivery };
}

/** The `createdBy` of a link made by a first ask rather than by an operator. */
export const FIRST_ASK_CREATOR = "first-ask";
