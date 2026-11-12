import "server-only";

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
  type EmployerReadStore,
} from "./employerReadStore";
import { organizationOpenRoles, type OpenRoleJob } from "./openRoles";
import type { OpenRolesRead } from "./openRolesRead";
import { loadOrganizationPage } from "./pageRead";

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
}

const defaults = (): EmployerReadDependencies => ({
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
  dependencies: EmployerReadDependencies = defaults(),
): Promise<CreateOutcome> {
  const projection = await dependencies.loadPage(input.organizationSlug);
  if (!projection) {
    return { kind: "no-organization" };
  }
  const { organization } = projection;
  const now = dependencies.now();
  const [answers, pooled] = await Promise.all([
    dependencies.store.publicAnswers(organization.id, now),
    dependencies.pooled(organization.slug),
  ]);
  const read = organizationOpenRoles(projection, {
    history: dependencies.history(),
    changes: null,
    jobs: dependencies.jobs(),
    answers,
  });
  const questions = selectQuestions({
    roles: read.roles,
    pooled,
    freshKeys: new Set(answers.keys()),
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

async function viewOf(
  link: EmployerReadLink,
  dependencies: EmployerReadDependencies,
): Promise<EmployerReadView | null> {
  const read = await rolesOf(link, dependencies);
  return read ? employerReadView(link, read.roles, read.historyStart) : null;
}

/** The screen behind a link, or null when the link is closed or its Organization is gone. */
export async function openEmployerRead(
  token: string,
  dependencies: EmployerReadDependencies = defaults(),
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
  dependencies: EmployerReadDependencies = defaults(),
): Promise<PublishResult> {
  const now = dependencies.now();
  const outcome = await dependencies.store.publish(token, answers, now);
  if (outcome.kind === "closed") {
    return { kind: "closed" };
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
