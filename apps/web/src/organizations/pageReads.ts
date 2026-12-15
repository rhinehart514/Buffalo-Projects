import "server-only";

import { newRoleIds } from "./activity";
import {
  organizationBenchmarks,
  type OrganizationBenchmarks,
} from "./benchmarks";
import { organizationChanges, type OrganizationChanges } from "./changes";
import type { OrganizationPublicProjectionV1 } from "./contracts";
import type { PublishedAnswer } from "./employerAnswer";
import { OrganizationTeamError } from "./managementErrors";
import {
  publicOrganizationOffering,
  type PublicOrganizationOffering,
} from "./offeringContracts";
import { createOrganizationOfferings } from "./offerings";
import { organizationOpenRoles } from "./openRoles";
import type { OpenRolesRead } from "./openRolesRead";
import { organizationPulse, type OrganizationPulse } from "./pulse";
import { publicRoleAnswers } from "./roleAnswers";
import { readRoleAnswers } from "./roleAnswersRead";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import type { JobHistory } from "@/changes/jobHistory";
import { jobHistory } from "@/changes/jobHistoryLedger";
import { getIndexableEvents } from "@/events/publicIndex";
import { getPublicJobs } from "@/jobs/read";
import { todayIso } from "@/time/buffaloDate";

export type ReadRoleAnswers = (
  organizationId: string,
  roles: readonly { readonly recordId: string; readonly title: string }[],
) => Promise<ReadonlyMap<string, PublishedAnswer>>;

/** The one answer each role carries, by record id, while it is fresh. */
export const readPublishedAnswers: ReadRoleAnswers = async (
  organizationId,
  roles,
) => publicRoleAnswers(await readRoleAnswers(organizationId, roles));

/**
 * What an Organization page reads beyond the projection: its published
 * offerings, its open roles with their ages, pay and the employer's own dated
 * answers, what changed, and the pulse lines on top. The page and the
 * public MCP's get_organization read it here, so both say the same.
 */
export interface OrganizationPageReads {
  readonly offerings: readonly PublicOrganizationOffering[];
  readonly benchmarks: OrganizationBenchmarks;
  readonly history: JobHistory | null;
  readonly changes: OrganizationChanges | null;
  readonly openRoles: OpenRolesRead;
  readonly newRecordIds: readonly string[];
  readonly pulse: OrganizationPulse;
}

export async function readOrganizationPageReads(
  projection: OrganizationPublicProjectionV1,
  readAnswers: ReadRoleAnswers = readPublishedAnswers,
  nowMs: number = Date.now(),
): Promise<OrganizationPageReads> {
  const { organization } = projection;
  const [offerings, answers] = await Promise.all([
    createOrganizationOfferings()
      .list(organization.id)
      .catch((error) => {
        if (error instanceof OrganizationTeamError && error.status === 404) {
          return [];
        }
        throw error;
      }),
    // The employer's own dated answers are additive.
    readAnswers(organization.id, projection.jobs).catch(
      (error): ReadonlyMap<string, PublishedAnswer> => {
        console.error("[organizations] employer answers unavailable", error);
        return new Map();
      },
    ),
  ]);
  const benchmarks = organizationBenchmarks(projection, {
    jobs: getPublicJobs(),
    events: getIndexableEvents(),
    today: todayIso(),
  });
  // What changed is additive: the page reads the same without it.
  let history: JobHistory | null = null;
  let changes: OrganizationChanges | null = null;
  try {
    history = jobHistory();
    changes = organizationChanges(history, organization.id);
  } catch (error) {
    history = null;
    console.error("[organizations] job history unavailable", error);
  }
  const openRoles = organizationOpenRoles(projection, {
    history,
    changes,
    jobs: getPublicJobs(),
    answers,
  });
  const newRecordIds = [...newRoleIds(projection.jobs, FIRST_SEEN_LEDGER)];
  const publicOfferings = offerings.map(publicOrganizationOffering);
  return {
    offerings: publicOfferings,
    benchmarks,
    history,
    changes,
    openRoles,
    newRecordIds,
    pulse: organizationPulse({
      projection,
      offerings: publicOfferings,
      changes,
      pay: benchmarks.pay ?? null,
      newRoleCount: new Set(newRecordIds).size,
      nowMs,
    }),
  };
}
