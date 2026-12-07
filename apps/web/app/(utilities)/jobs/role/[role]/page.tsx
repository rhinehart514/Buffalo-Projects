import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import { RoleFindings } from "../../_components/RoleFindings";
import {
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";
import { getJobRoles, roleSearchName, roleTitle } from "../../_lib/roles";

import { roleDaysListed } from "@/changes/jobHistoryLedger";
import { publicPageMetadata } from "@/lib/publicPages";
import {
  formatPostedAmount,
  relatedRoleLinks,
  type JobRoleSummary,
} from "@/queries/jobRoles";
import { roleTitleWithPay } from "@/queries/roleTitles";

interface Props {
  params: Promise<{ role: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;
// Roles come only from the deployed snapshot, so every page is prebuilt and
// an unknown slug answers a real 404 (a streamed notFound() answers 200).
export const dynamicParams = true;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ role: string }> {
  return [];
}

function findRole(slug: string): JobRoleSummary | null {
  return getJobRoles().roles.find((role) => role.slug === slug) ?? null;
}

/** "Employers post $39.00–$59.58 an hour.", from the largest pay sample. */
function payClause(role: JobRoleSummary): string {
  const pay = [...role.pay].sort(
    (left, right) => right.postings - left.postings,
  )[0];
  if (!pay) {
    return "";
  }
  const unit = pay.period === "hour" ? "an hour" : "a year";
  return ` Employers post ${formatPostedAmount(pay.low, pay.period)}–${formatPostedAmount(pay.high, pay.period)} ${unit}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role: slug } = await params;
  const role = findRole(slug);
  const projection = getJobCollection("role", slug);
  if (!role || !projection) {
    return publicPageMetadata({
      title: "Role not found",
      robots: { index: false, follow: true },
    });
  }
  const searchName = roleSearchName(role);
  const named = searchName
    ? `${searchName} (${role.name.toLowerCase()})`
    : role.name.toLowerCase();
  const description = `${role.openings} current ${named} opening${role.openings === 1 ? "" : "s"} at ${role.employers} Buffalo and WNY employer${role.employers === 1 ? "" : "s"}.${payClause(role)} Apply through each original listing.`;
  // Robots follow role.indexable, as the sitemap does: the collection rule
  // (3 openings) would index 3–4 opening roles the sitemap leaves out.
  return publicPageMetadata({
    ...jobCollectionMetadata(
      projection,
      roleTitleWithPay(role, searchName, roleTitle(role)),
      description,
    ),
    robots: { index: role.indexable, follow: true },
  });
}

export default async function RoleJobsPage({ params }: Props) {
  const { role: slug } = await params;
  const role = findRole(slug);
  const projection = getJobCollection("role", slug);
  if (!role || !projection) {
    notFound();
  }
  const { roles, checkedAt } = getJobRoles();
  const related = relatedRoleLinks(role, roles);
  const searchName = roleSearchName(role);
  const withRelated = related.length
    ? {
        ...projection,
        data: {
          ...projection.data,
          relatedGroups: [
            ...projection.data.relatedGroups,
            {
              title: `Related ${role.majorGroupLabel.toLowerCase()} roles`,
              links: related,
            },
          ],
        },
      }
    : projection;
  return (
    <JobCollectionPage
      title={
        searchName
          ? `${searchName} (${role.name}) jobs in Buffalo and WNY`
          : `${role.name} jobs in Buffalo and WNY`
      }
      description={`Current openings coded as ${role.title} (SOC ${role.socCode}), from credited employer, public, and local sources.`}
      projection={withRelated}
      canonicalPath={role.path}
      trail={[
        { name: "Jobs by role", url: "https://buffaloprojects.com/jobs/role" },
      ]}
      daysListed={roleDaysListed(role.code)}
      more={<RoleFindings role={role} checkedAt={checkedAt} />}
    />
  );
}
