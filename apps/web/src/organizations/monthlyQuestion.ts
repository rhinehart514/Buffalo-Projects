import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { OrganizationRecordV1 } from "./contracts";
import { QUESTIONS_PER_READ } from "./employerRead";
import {
  createEmployerRead,
  type FirstAskDependencies,
} from "./employerReadComposition";
import { firstAskDependencies } from "./employerReadDelivery";
import { employerReadPath } from "./employerReadStore";
import { invalidateOrganizationProjection } from "./invalidation";
import { createOrganizationOfferings } from "./offerings";
import { isOrganizationGrantActive, isPublicOrganization } from "./policy";
import { DOWN_AFTER_DAYS, isDue } from "./postedJobs";
import { organizationFromSnapshot, parseGrantSnapshot } from "./repository";
import { roleTitleKey } from "./roles";
import {
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "./storagePaths";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const DAY_MS = 86_400_000;
/** A job that came down this lately has its pages read again: twice the cron's gap. */
const JUST_DOWN_MS = 2 * DAY_MS;

type Env = Readonly<Record<string, string | undefined>>;

/** EMPLOYER_MONTHLY_EMAILS=1 asks employers once a month. Off, nobody is asked and no job comes down. */
export function monthlyQuestionSending(env: Env = process.env): boolean {
  return env["EMPLOYER_MONTHLY_EMAILS"]?.trim() === "1";
}

export interface MonthlyQuestionDependencies extends Omit<
  FirstAskDependencies,
  "sending"
> {
  readonly sending: () => boolean;
  /** The public Organizations whose page someone keeps. */
  readonly kept: () => Promise<readonly OrganizationRecordV1[]>;
  readonly markAsked: (
    organizationId: string,
    offeringIds: readonly string[],
    now: Date,
  ) => Promise<void>;
  readonly refresh: (organization: OrganizationRecordV1) => void;
}

/** Every public Organization with a person's active grant on it. */
export async function keptOrganizations(
  db: Firestore = adminDb,
): Promise<OrganizationRecordV1[]> {
  const grants = await db
    .collectionGroup(ORGANIZATION_GRANTS_SUBCOLLECTION)
    .get();
  const ids = new Set(
    grants.docs.flatMap((document) => {
      const [root, id] = document.ref.path.split("/");
      if (root !== ORGANIZATIONS_COLLECTION || !id) {
        return [];
      }
      try {
        const grant = parseGrantSnapshot(document, id);
        return grant?.subjectKind === "person" &&
          grant.role !== "viewer" &&
          isOrganizationGrantActive(grant)
          ? [id]
          : [];
      } catch {
        return [];
      }
    }),
  );
  const records = await Promise.all(
    [...ids].map(async (id) => {
      try {
        return organizationFromSnapshot(
          await db.collection(ORGANIZATIONS_COLLECTION).doc(id).get(),
        );
      } catch {
        return null;
      }
    }),
  );
  return records.flatMap((record) =>
    record && isPublicOrganization(record) ? [record] : [],
  );
}

const defaults = (): MonthlyQuestionDependencies => {
  const offerings = createOrganizationOfferings();
  return {
    ...firstAskDependencies(),
    sending: () => monthlyQuestionSending(),
    kept: () => keptOrganizations(),
    markAsked: (id, offeringIds, now) =>
      offerings.markAsked(id, offeringIds, now),
    refresh: invalidateOrganizationProjection,
  };
};

type Outcome = "sent" | "asked-on-page" | "nothing" | "waiting" | "failed";

async function askOne(
  organization: OrganizationRecordV1,
  dependencies: MonthlyQuestionDependencies,
): Promise<Outcome> {
  const now = dependencies.now();
  const posted = await dependencies.posted(organization.id);
  if (
    posted.some(
      ({ standing }) =>
        standing.state === "down" &&
        now.getTime() - Date.parse(standing.at) < JUST_DOWN_MS,
    )
  ) {
    // Pages are cached for a day; a job that came down leaves them together.
    dependencies.refresh(organization);
  }
  if (!dependencies.sending()) {
    return "nothing";
  }
  const due = posted.filter((job) => isDue(job, now.getTime()));
  const { stoppedAt } = await dependencies.emails.get(organization.id);
  if (stoppedAt) {
    // They asked for no email, so the question waits on their page instead.
    if (due.length === 0) {
      return "nothing";
    }
    await dependencies.markAsked(
      organization.id,
      due.map((job) => job.offering.id),
      now,
    );
    return "asked-on-page";
  }
  const [recipient] = await dependencies.contacts(organization.id);
  if (!recipient) {
    return "nothing";
  }
  const turn = await dependencies.emails.take(organization.id, now);
  if (!turn) {
    return "waiting";
  }
  try {
    const made = await createEmployerRead(
      {
        organizationSlug: organization.slug,
        recipientEmail: recipient,
        createdBy: "monthly",
        due: due.map((job) => roleTitleKey(job.offering.title)),
      },
      dependencies,
    );
    if (made.kind !== "created") {
      await turn.release();
      return "nothing";
    }
    const asked = new Set(
      made.link.questions
        .slice(0, QUESTIONS_PER_READ)
        .map((question) => question.key),
    );
    const comingDown = due.filter((job) =>
      asked.has(roleTitleKey(job.offering.title)),
    );
    const delivery = await dependencies.deliver({
      to: recipient,
      organizationName: organization.displayName,
      path: employerReadPath(made.token),
      expiresAt: made.link.expiresAt,
      monthly: {
        roles: made.asked,
        comingDown: comingDown.map((job) => job.offering.title),
        on: new Date(now.getTime() + DOWN_AFTER_DAYS * DAY_MS).toISOString(),
      },
    });
    if (delivery !== "sent") {
      await turn.release();
      return "failed";
    }
    // Only a question that went out starts the week.
    if (comingDown.length > 0) {
      await dependencies.markAsked(
        organization.id,
        comingDown.map((job) => job.offering.id),
        now,
      );
    }
    return "sent";
  } catch (error) {
    logger.error("Monthly employer question failed", {
      reason: error instanceof Error ? error.name : "UnknownError",
    });
    return "failed";
  }
}

/** Asks each employer who keeps a page what is still open, at most once a month. */
export async function askEmployers(
  dependencies: MonthlyQuestionDependencies = defaults(),
): Promise<Record<Outcome, number>> {
  const counts: Record<Outcome, number> = {
    sent: 0,
    "asked-on-page": 0,
    nothing: 0,
    waiting: 0,
    failed: 0,
  };
  for (const organization of await dependencies.kept()) {
    counts[
      await askOne(organization, dependencies).catch((): Outcome => "failed")
    ] += 1;
  }
  return counts;
}
