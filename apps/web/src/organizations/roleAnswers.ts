/**
 * One answer per role. A team answers on its page; an employer answers from a
 * reply link; both write the role's Adjustment (`adjustments.answer`). This is
 * the one read of that answer, for the Organization page, the job page and the
 * reply screen alike. Client-safe and pure: storage is read by the callers.
 *
 * Answers published from a reply link before answers moved onto Adjustments
 * still live only in `employerReads`; they are read here as a fallback for a
 * role with no Adjustment answer, so nothing had to be migrated. They age out
 * of view after 30 days like every answer, after which the fallback reads
 * nothing (see ANSWER_FRESH_DAYS).
 */

import {
  adjustmentAnswer,
  type OrganizationAdjustment,
} from "./adjustmentContracts";
import {
  isFreshAnswer,
  type EmployerAnswer,
  type PublishedAnswer,
} from "./employerAnswer";
import { roleTitleKey } from "./roles";

export interface RoleAnswer {
  readonly answer: EmployerAnswer;
  /** When it was given. */
  readonly at: string;
  /** Whether it was given on the page by its team or from a reply link. */
  readonly via: "team" | "link";
  /** Within 30 days, so it is shown to job seekers. */
  readonly fresh: boolean;
  /** The role's title: as listed now, or as it was when it was answered. */
  readonly title: string;
}

export interface RoleAnswers {
  /** By the role's record id: what the page and job page show. */
  readonly byRecord: ReadonlyMap<string, RoleAnswer>;
  /** By `roleTitleKey`, newest across a title's openings: what a reply link shows. */
  readonly byKey: ReadonlyMap<string, RoleAnswer>;
}

export const NO_ROLE_ANSWERS: RoleAnswers = {
  byRecord: new Map(),
  byKey: new Map(),
};

/** A role as the page lists it, or as a filled role is remembered. */
export interface AnsweredRole {
  readonly recordId: string;
  readonly title: string;
}

function newer(one: RoleAnswer | undefined, other: RoleAnswer): boolean {
  return !one || Date.parse(other.at) > Date.parse(one.at);
}

export function mergeRoleAnswers(input: {
  readonly adjustments: readonly OrganizationAdjustment[];
  /** Fresh answers still held only by reply links, by `roleTitleKey`. */
  readonly legacy: ReadonlyMap<string, PublishedAnswer>;
  /** The roles the page lists now. */
  readonly roles: readonly AnsweredRole[];
  readonly nowMs: number;
}): RoleAnswers {
  const byRecord = new Map<string, RoleAnswer>();
  const byKey = new Map<string, RoleAnswer>();
  const keep = (recordId: string, title: string, answer: RoleAnswer) => {
    byRecord.set(recordId, answer);
    const key = roleTitleKey(title);
    if (newer(byKey.get(key), answer)) {
      byKey.set(key, answer);
    }
  };
  const titles = new Map(input.roles.map((role) => [role.recordId, role]));
  for (const adjustment of input.adjustments) {
    if (adjustment.recordType !== "jobs.opening") {
      continue;
    }
    const said = adjustmentAnswer(adjustment);
    const title = titles.get(adjustment.recordId)?.title ?? adjustment.label;
    if (!said || !title) {
      continue;
    }
    keep(adjustment.recordId, title, {
      ...said,
      via: adjustment.answeredBy?.startsWith("link:") ? "link" : "team",
      fresh: isFreshAnswer(said.at, input.nowMs),
      title,
    });
  }
  for (const role of input.roles) {
    const legacy = input.legacy.get(roleTitleKey(role.title));
    if (
      byRecord.has(role.recordId) ||
      !legacy ||
      !isFreshAnswer(legacy.at, input.nowMs)
    ) {
      continue;
    }
    keep(role.recordId, role.title, {
      ...legacy,
      via: "link",
      fresh: true,
      title: role.title,
    });
  }
  return { byRecord, byKey };
}

/** The fresh answers job seekers see, by record id. */
export function publicRoleAnswers(
  answers: RoleAnswers,
): ReadonlyMap<string, PublishedAnswer> {
  return new Map(
    [...answers.byRecord].flatMap(([recordId, answer]) =>
      answer.fresh
        ? [[recordId, { answer: answer.answer, at: answer.at }]]
        : [],
    ),
  );
}
