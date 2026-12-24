import "server-only";

import { normalizedRoleTitle } from "@/jobs/organizationRecord";
import { organizationPath } from "@/lib/pagePaths";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { organizationNamed } from "@/organizations/employerPost";
import type { EmployerContext } from "@/organizations/employerPostContracts";
import { instantClaimDomain } from "@/organizations/employerRead";
import { listedMatches, sameRole } from "@/organizations/listedRole";
import {
  readBuffaloNowProjection,
  type BuffaloNowJob,
} from "@/queries/buffaloNow";
import { MIN_PAY_SAMPLE, summarizePostedPay } from "@/queries/jobRoles";

/**
 * What someone writing a job at `/employers` should know: whether we already
 * list the employer and the role, and what local postings for it state. Public
 * data only, and never a suggested number: the figures are what others posted.
 */
export function employerContextFrom(
  asked: { readonly employer: string; readonly title: string },
  projections: readonly OrganizationPublicProjectionV1[],
  jobs: readonly Pick<BuffaloNowJob, "title" | "postedPay" | "employer">[],
): EmployerContext {
  const found = organizationNamed(projections, asked.employer);
  const wanted = normalizedRoleTitle(asked.title);
  const matches = found ? listedMatches(asked.title, found.jobs) : [];
  const exact = matches.filter(
    (job) => normalizedRoleTitle(job.title) === wanted,
  );
  const [pay] = [
    ...summarizePostedPay(
      jobs.filter((job) => sameRole(asked.title, job.title)),
    ),
  ].sort((a, b) => b.postings - a.postings);
  return {
    organization: found
      ? {
          name: found.organization.displayName,
          href: organizationPath(found.organization.slug),
          domain: instantClaimDomain(found.organization.canonicalWebsite),
          kept: !["unclaimed", "pending"].includes(
            found.organization.stewardship,
          ),
          listed: matches.slice(0, 3).map((job) => ({
            title: job.title,
            href: job.href,
            same: exact.length === 1 && exact[0] === job,
          })),
        }
      : null,
    market:
      pay &&
      pay.postings >= MIN_PAY_SAMPLE &&
      pay.medianLow !== null &&
      pay.medianHigh !== null
        ? {
            period: pay.period,
            low: pay.medianLow,
            high: pay.medianHigh,
            postings: pay.postings,
            employers: pay.employers,
          }
        : null,
  };
}

export async function readEmployerContext(asked: {
  readonly employer: string;
  readonly title: string;
}): Promise<EmployerContext> {
  const [projections, projection] = await Promise.all([
    listPublicOrganizationProjections(),
    readBuffaloNowProjection(),
  ]);
  return employerContextFrom(asked, projections, projection.data.jobs);
}
