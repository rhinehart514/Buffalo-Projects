import "server-only";

import { createOrganizationAdjustments } from "./adjustments";
import { createEmployerReadStore } from "./employerReadStore";
import {
  mergeRoleAnswers,
  type AnsweredRole,
  type RoleAnswers,
} from "./roleAnswers";

export interface RoleAnswersReadDependencies {
  readonly adjustments: Pick<
    ReturnType<typeof createOrganizationAdjustments>,
    "list"
  >;
  readonly reads: Pick<
    ReturnType<typeof createEmployerReadStore>,
    "publicAnswers"
  >;
  readonly now: () => Date;
}

const defaults = (): RoleAnswersReadDependencies => ({
  adjustments: createOrganizationAdjustments(),
  reads: createEmployerReadStore(),
  now: () => new Date(),
});

/** Every answer an Organization's roles carry, from wherever it was given. */
export async function readRoleAnswers(
  organizationId: string,
  roles: readonly AnsweredRole[],
  dependencies: RoleAnswersReadDependencies = defaults(),
): Promise<RoleAnswers> {
  const now = dependencies.now();
  const [adjustments, legacy] = await Promise.all([
    dependencies.adjustments.list(organizationId),
    dependencies.reads.publicAnswers(organizationId, now),
  ]);
  return mergeRoleAnswers({
    adjustments,
    legacy,
    roles,
    nowMs: now.getTime(),
  });
}
