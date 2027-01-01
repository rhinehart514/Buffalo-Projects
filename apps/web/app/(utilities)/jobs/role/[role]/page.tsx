import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import { RoleFindings } from "../../_components/RoleFindings";
import { StateFigures, WhereToTrain } from "../../_components/TradeFindings";
import {
  collectionHeading,
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";
import { getJobRoles, roleSearchName, roleTitle } from "../../_lib/roles";

import { citationKitFor } from "@/citations/live";
import { roleDaysListed } from "@/jobs/history/jobHistoryLedger";
import { counted } from "@/lib/counted";
import { publicPageUrl, publicPageMetadata } from "@/lib/publicPages";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  formatPostedAmount,
  relatedRoleLinks,
  type JobRoleSummary,
} from "@/queries/jobRoles";
import { roleTitleWithPay } from "@/queries/roleTitles";
import { todayIso } from "@/time/buffaloDate";
import { trainingFor } from "@/training/catalog";

interface Props {
  params: Promise<{ role: string }>;
}

// An hour: an apprenticeship opens and closes by the day. An Organization's
// edit clears every job page (organizationProjectionPaths).
export const revalidate = 3600;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ role: string }> {
  return [];
}

async function findRole(slug: string): Promise<JobRoleSummary | null> {
  const { roles } = await getJobRoles();
  return roles.find((role) => role.slug === slug) ?? null;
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
  const role = await findRole(slug);
  const projection = await getJobCollection("role", slug);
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
  const description = `${counted(role.openings, `current ${named} opening`)} at ${counted(role.employers, "Buffalo and WNY employer")}.${payClause(role)}${trainingFor(slug).length ? " Plus where to train for it here." : " Apply through each original listing."}`;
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
  const role = await findRole(slug);
  const projection = await getJobCollection("role", slug);
  if (!role || !projection) {
    notFound();
  }
  const { roles, checkedAt } = await getJobRoles();
  const related = relatedRoleLinks(role, roles);
  const today = todayIso();
  const training = trainingFor(slug, today);
  const kit = citationKitFor(role.socCode, await readBuffaloNowProjection());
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
      title={await collectionHeading(projection)}
      description={`Current openings coded as ${role.title} (SOC ${role.socCode}), from credited employer, public, and local sources.`}
      projection={withRelated}
      canonicalPath={role.path}
      trail={[{ name: "Jobs by role", url: publicPageUrl("/jobs/role") }]}
      daysListed={roleDaysListed(role.code)}
      jump={[
        { id: "openings", label: "Open jobs", count: role.openings },
        ...(training.length
          ? [
              {
                id: "training",
                label: "Where to train",
                count: training.length,
              },
            ]
          : []),
        { id: "posted-pay", label: "Pay" },
        ...(kit ? [{ id: "outlook", label: "Outlook" }] : []),
      ]}
      more={
        <>
          <WhereToTrain programs={training} today={today} />
          <RoleFindings role={role} checkedAt={checkedAt} />
          {kit ? <StateFigures kit={kit} /> : null}
        </>
      }
    />
  );
}
