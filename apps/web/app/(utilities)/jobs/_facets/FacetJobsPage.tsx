import "server-only";

import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import { CollectionAnswers } from "../_components/CollectionAnswers";
import { JobCollectionPage } from "../_components/JobCollectionPage";
import { jobCollectionMetadata } from "../_lib/collections";

import styles from "./FacetJobsPage.module.css";

import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import type { BreadcrumbStep } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { hiringFaqPage } from "@/queries/employerCareers";
import {
  getJobFacetPage,
  getPartTimeTownPage,
  JOB_FACETS,
  type JobFacet,
  type JobFacetPage,
  jobFacetAnswers,
  jobFacetBasis,
  jobFacetHeading,
  jobFacetSummary,
  jobFacetTitle,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";

// Share computation between metadata and rendering, without caching across requests.
export const getBuffaloNow = cache(() => getBuffaloNowProjection());
export const getFacetPage = cache((facet: JobFacet) =>
  getJobFacetPage(facet, getBuffaloNow()),
);
export const getPartTimeTown = cache((town: string) =>
  getPartTimeTownPage(town, getBuffaloNow()),
);

export interface HubLink {
  readonly href: string;
  readonly label: string;
  readonly count?: number;
}

/** A short list of links between job hubs, under a small heading. */
export function JobHubLinks({
  title,
  links,
}: {
  title: string;
  links: readonly HubLink[];
}) {
  if (!links.length) {
    return null;
  }
  return (
    <nav className={styles["links"]} aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}>
              {link.label}
              {link.count !== undefined ? (
                <span>{link.count.toLocaleString("en-US")}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Required wherever O*NET occupation titles are shown. */
export function OnetAttribution() {
  return <p className={styles["attribution"]}>{ONET_ATTRIBUTION}</p>;
}

const FACET_LINK_LABELS: Readonly<Record<JobFacet, string>> = {
  "part-time": "Part-time jobs",
  remote: "Remote and hybrid jobs",
  "no-degree": "Jobs without a degree",
  internships: "Internships",
};

/** The Buffalo-wide facet pages search engines may list, as links. */
export function indexableFacetLinks(
  except: JobFacet | null = null,
): readonly HubLink[] {
  return listIndexableJobFacetPages(getBuffaloNow())
    .filter((page) => page.town === null && page.facet !== except)
    .map((page) => ({
      href: page.path,
      label: FACET_LINK_LABELS[page.facet],
      count: page.projection.data.jobs.length,
    }));
}

/** Title, description and canonical; listed in search only above the page's minimum. */
export function facetMetadata(page: JobFacetPage): Metadata {
  const metadata = jobCollectionMetadata(
    page.projection,
    jobFacetTitle(page),
    `${jobFacetSummary(page)} Apply through each original listing.`,
    page.path,
  );
  return {
    ...metadata,
    robots: { index: page.projection.data.collection.indexable, follow: true },
  };
}

export function FacetJobsPage({
  page,
  links,
  linksTitle,
  trail = [],
}: {
  page: JobFacetPage;
  links: readonly HubLink[];
  linksTitle: string;
  trail?: readonly BreadcrumbStep[];
}) {
  const answers = jobFacetAnswers(page);
  const heading = jobFacetHeading(page);
  const namesRoles = page.projection.data.jobs.some((job) => job.occupation);
  return (
    <JobCollectionPage
      eyebrow={`Buffalo Projects / Jobs / ${JOB_FACETS[page.facet].heading}`}
      title={heading}
      description={`${jobFacetSummary(page)} ${jobFacetBasis(page.facet)}`}
      projection={page.projection}
      canonicalPath={page.path}
      trail={trail}
      intro={
        <>
          <CollectionAnswers
            title={`${heading}: common questions`}
            answers={answers}
          />
          <JobHubLinks title={linksTitle} links={links} />
        </>
      }
      after={namesRoles ? <OnetAttribution /> : null}
      structuredData={[hiringFaqPage(answers, `${SITE_URL}${page.path}`)]}
    />
  );
}
