import "server-only";

import { newRoleIds } from "./activity";
import {
  organizationBenchmarks,
  type OrganizationBenchmarks,
} from "./benchmarks";
import { organizationChanges, type OrganizationChanges } from "./changes";
import { OrganizationTeamError } from "./managementErrors";
import { createOrganizationOfferings } from "./offerings";
import { organizationOpenRoles } from "./openRoles";
import type { OpenRolesRead } from "./openRolesRead";
import { organizationPulse, type OrganizationPulse } from "./pulse";
import { publicRoleAnswers } from "./roleAnswers";
import { readRoleAnswers } from "./roleAnswersRead";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { getIndexableEvents, type EventsRead } from "@/events/publicIndex";
import type { JobHistory } from "@/jobs/history/jobHistory";
import { jobHistory } from "@/jobs/history/jobHistoryLedger";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import type { PublishedAnswer } from "@/organizationRecord/employerAnswer";
import {
  publicOrganizationOffering,
  type PublicOrganizationOffering,
} from "@/organizationRecord/offeringContracts";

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
  published: {
    readonly jobs: PublishedJobsSnapshot;
    readonly events: EventsRead;
  },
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
    events: getIndexableEvents(published.events),
    today: published.events.today,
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
    jobs: getPublicJobs(new Date(nowMs), published.jobs),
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
      nowMs,
    }),
  };
}
