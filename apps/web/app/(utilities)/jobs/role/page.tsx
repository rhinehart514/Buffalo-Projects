import type { Metadata } from "next";

import { getJobRoles } from "../_lib/roles";

import { Link } from "@/components/common/Link";
import {
  IndexGroup,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import type { JobRoleSummary } from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

const PATH = "/jobs/role";
const TITLE = "Buffalo Jobs by Role";

async function indexableRoles(): Promise<readonly JobRoleSummary[]> {
  return (await getJobRoles()).roles.filter((role) => role.indexable);
}

export async function generateMetadata(): Promise<Metadata> {
  const roles = await indexableRoles();
  const title = pageTitle(TITLE);
  const description = metaDescription(
    `Current Buffalo and WNY openings in ${roles.length} roles, including ${roles
      .slice(0, 3)
      .map((role) => role.title.toLowerCase())
      .join(", ")}. See who is hiring and the pay employers posted.`,
  );
  const url = `${SITE_URL}${PATH}`;
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: roles.length > 0, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_SHARE_IMAGE.url],
    },
  });
}

function byMajorGroup(roles: readonly JobRoleSummary[]) {
  const groups = new Map<string, { label: string; roles: JobRoleSummary[] }>();
  for (const role of roles) {
    const group = groups.get(role.majorGroup);
    if (group) {
      group.roles.push(role);
    } else {
      groups.set(role.majorGroup, {
        label: role.majorGroupLabel,
        roles: [role],
      });
    }
  }
  return [...groups.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  );
}

export default async function JobRolesPage() {
  const { checkedAt } = await getJobRoles();
  const roles = await indexableRoles();
  const openings = roles.reduce((total, role) => total + role.openings, 0);
  const url = `${SITE_URL}${PATH}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbList([
        { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
        { name: "Jobs by role", url },
      ]),
      {
        "@type": "ItemList",
        name: "Buffalo and WNY jobs by role",
        url,
        numberOfItems: roles.length,
        dateModified: checkedAt,
        itemListElement: roles.map((role, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${role.title} jobs in Buffalo`,
          url: `${SITE_URL}${role.path}`,
        })),
      },
    ],
  };
  const groups = byMajorGroup(roles);
  return (
    <IndexPage
      crumbs={[{ label: "Jobs", href: "/jobs" }]}
      title="Buffalo jobs by role"
      summary={`${openings.toLocaleString("en-US")} current openings across ${roles.length} roles with at least five openings each, as of ${formatBuffaloDate(checkedAt)}.`}
      actions={<Link href="/jobs/pay">Posted pay by role</Link>}
      jump={groups.map(([code, group]) => ({
        id: `group-${code}`,
        label: group.label,
        count: group.roles.length,
      }))}
      structuredData={structuredData}
      more={
        <>
          <IndexNote>
            Each role page lists the openings, the employers hiring, and the pay
            they posted. Roles are our automated reading of each posting into
            O*NET-SOC occupations. Only part of the jobs index is read so far,
            and a role with fewer than five current openings is left off this
            list.{" "}
            <Link href="/methodology/jobs-and-events">How the index works</Link>
          </IndexNote>
          <IndexNote>{ONET_ATTRIBUTION}</IndexNote>
        </>
      }
    >
      {groups.map(([code, group]) => (
        <IndexGroup
          key={code}
          id={`group-${code}`}
          title={group.label}
          count={group.roles.length}
          rows={group.roles.map((role) => (
            <IndexRow
              key={role.slug}
              href={role.path}
              title={role.title}
              side={`${role.openings.toLocaleString("en-US")} openings`}
            />
          ))}
        />
      ))}
    </IndexPage>
  );
}
