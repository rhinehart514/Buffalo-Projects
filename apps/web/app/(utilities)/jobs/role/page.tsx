import type { Metadata } from "next";
import Link from "next/link";

import pageStyles from "../_components/JobCollectionPage.module.css";
import styles from "../_components/RoleFindings.module.css";
import { getJobRoles } from "../_lib/roles";

import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { breadcrumbList, serializeJsonLd } from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import type { JobRoleSummary } from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const revalidate = 3600;

const PATH = "/jobs/role";
const TITLE = "Buffalo Jobs by Role";

function indexableRoles(): readonly JobRoleSummary[] {
  return getJobRoles().roles.filter((role) => role.indexable);
}

export function generateMetadata(): Metadata {
  const roles = indexableRoles();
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

export default function JobRolesPage() {
  const { checkedAt } = getJobRoles();
  const roles = indexableRoles();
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
  return (
    <main className={`${pageStyles["page"]} bp-system`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <div className={pageStyles["wrap"]}>
        <Link href="/jobs" className={pageStyles["back"]}>
          ← All jobs
        </Link>
        <header className={pageStyles["heading"]}>
          <p className={pageStyles["eyebrow"]}>
            Buffalo Projects / Jobs / Role
          </p>
          <h1>Buffalo jobs by role</h1>
          <p className={pageStyles["description"]}>
            {openings.toLocaleString("en-US")} current openings across{" "}
            {roles.length} roles with at least five openings each, as of{" "}
            {formatBuffaloDate(checkedAt)}. Each role page lists the openings,
            the employers hiring, and the pay they posted.
          </p>
          <div className={styles["actions"]}>
            <Link href="/jobs/pay">Posted pay by role →</Link>
          </div>
        </header>
        <div className={styles["findings"]}>
          {byMajorGroup(roles).map(([code, group]) => (
            <section key={code} aria-labelledby={`group-${code}`}>
              <h2 id={`group-${code}`}>{group.label}</h2>
              <ul className={styles["roleList"]}>
                {group.roles.map((role) => (
                  <li key={role.slug}>
                    <Link href={role.path}>{role.title}</Link>
                    <span>{role.openings}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className={styles["note"]}>
            Roles come from the O*NET-SOC occupation a model coded from each
            posting. Only part of the jobs index is coded, and a role with fewer
            than five current openings is left off this list.{" "}
            <Link href="/methodology/jobs-and-events">How the index works</Link>
          </p>
          <p className={styles["attribution"]}>{ONET_ATTRIBUTION}</p>
        </div>
      </div>
    </main>
  );
}
