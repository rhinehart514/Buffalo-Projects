import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  OrganizationPublicView,
  type AlsoComing,
  type RunsFunding,
} from "./OrganizationPublicView";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { employerCollectionJobs } from "@/composition/employerOrganization";
import { collectPastEventEntries } from "@/events/history";
import {
  organizationEventHistory,
  organizationEventMonths,
  type EventMonth,
} from "@/events/hostHistory";
import { getIndexableEvents } from "@/events/publicIndex";
import { type EventReadContext, readEventContext } from "@/events/readContext";
import {
  listEventSeries,
  MIN_SERIES_OCCURRENCES,
  seriesPath,
} from "@/events/series";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import { FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingAward, fundingWhen } from "@/funding/display";
import { programsRunBy } from "@/funding/organizers";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { breadcrumbList, serializeJsonLd } from "@/lib/jsonLd";
import { employerJobsPath, eventPath } from "@/lib/pagePaths";
import { lastPathSegment } from "@/lib/pathSegment";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { organizationRecordEvents } from "@/organizations/activity";
import { employerPageFolds } from "@/organizations/employerPage";
import { loadOrganizationPage } from "@/organizations/pageRead";
import {
  readOrganizationPageReads,
  readPublishedAnswers,
  type ReadRoleAnswers,
} from "@/organizations/pageReads";
import {
  isIndexableOrganization,
  organizationTitle,
} from "@/organizations/search";
import { organizationDescription } from "@/organizations/summary";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/publicData/organizationPage";
import {
  type BuffaloNowProjection,
  buffaloNowProjection,
} from "@/queries/buffaloNow";
import {
  employerHiringFacts,
  hiringAnswers,
  hiringFaqPage,
} from "@/queries/employerCareers";
import { EmployerHiring } from "@/queries/EmployerHiring";
import { employerRolesSentence } from "@/queries/employerRoles";
import { EmployerWork } from "@/queries/EmployerWork";
import {
  getJobCollectionProjection,
  type JobCollectionProjection,
} from "@/queries/jobCollections";

interface Props {
  params: Promise<{ slug: string }>;
}

const loadOrganization = loadOrganizationPage;

/**
 * The employer job collection these roles belong to. `here` when this page
 * lists every opening in it, so this is the employer's one page; otherwise the
 * collection keeps its own page and this one links there.
 */
async function employerJobs(
  projection: OrganizationPublicProjectionV1,
  published: BuffaloNowProjection,
): Promise<{
  readonly href: string | null;
  readonly here: JobCollectionProjection | null;
}> {
  const hrefs = new Set(projection.jobs.map((job) => job.href));
  const path = published.data.jobs.find((job) =>
    hrefs.has(job.detailPath),
  )?.employerPath;
  if (!path) {
    return { href: null, here: null };
  }
  return employerPageFolds(await employerCollectionJobs(path), projection)
    ? {
        href: null,
        here: getJobCollectionProjection(
          "employer",
          lastPathSegment(path),
          published,
        ),
      }
    : { href: path, here: null };
}

/** What kinds of work it hires for, for its search description. */
async function hiringSentence(
  projection: OrganizationPublicProjectionV1,
): Promise<string | null> {
  if (projection.jobs.length === 0) {
    return null;
  }
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const { here } = await employerJobs(
    projection,
    buffaloNowProjection(jobs, events),
  );
  return here
    ? employerRolesSentence(projection.organization.displayName, here.data.jobs)
    : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const projection = await loadOrganization(slug);
  if (!projection) {
    return publicPageMetadata({
      title: "Organization not found",
      robots: { index: false, follow: false },
    });
  }
  const url = organizationPageUrl(projection.organization.slug);
  const description = metaDescription(
    projection.organization.authoredDescription
      ? organizationDescription(projection)
      : ((await hiringSentence(projection)) ??
          organizationDescription(projection)),
  );
  const title = pageTitle(organizationTitle(projection));
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: isIndexableOrganization(projection), follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title, description },
  });
}

/**
 * A page with little of its own still leaves the reader somewhere to go: the
 * next few events in Buffalo from other hosts, soonest first.
 */
function alsoComingUp(
  projection: OrganizationPublicProjectionV1,
  events: EventReadContext,
): AlsoComing[] {
  if (projection.jobs.length + projection.events.length >= 3) {
    return [];
  }
  const own = projection.organization.displayName.trim().toLowerCase();
  const seen = new Set<string>();
  return getIndexableEvents(events)
    .flatMap((event) =>
      event.startDate && event.host.trim().toLowerCase() !== own
        ? [{ event, date: event.startDate }]
        : [],
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter(({ event }) => {
      // One line per host, so the list is four places, not one host four times.
      if (seen.has(event.host)) {
        return false;
      }
      seen.add(event.host);
      return true;
    })
    .slice(0, 4)
    .map(({ event, date }) => ({
      name: event.name,
      host: event.host,
      date,
      venue: event.venue ?? null,
      href: eventPath(event.id),
    }));
}

function organizationEventRecord(
  organizationId: string,
  context: EventReadContext,
): {
  readonly line: string | null;
  readonly months: readonly EventMonth[];
} | null {
  try {
    const past = collectPastEventEntries(
      context.today,
      context.records,
      context.firstSeen,
    );
    return {
      line: organizationEventHistory(
        organizationId,
        context.events,
        context.today,
        past,
      ),
      months: organizationEventMonths(
        organizationId,
        context.events,
        context.today,
        past,
      ),
    };
  } catch (error) {
    console.error("[organizations] event history unavailable", error);
    return null;
  }
}

/**
 * The open funding programs this Organization runs: those whose organizer's
 * address is its own website. Organizers who opted out are already gone.
 */
function runsFunding(
  projection: OrganizationPublicProjectionV1,
): RunsFunding[] {
  return programsRunBy(
    projection.organization.canonicalWebsite,
    listOpenFunding(),
  ).map((program) => {
    const when = fundingWhen(program);
    return {
      id: program.id,
      name: program.name,
      href: fundingProgramPath(program.id),
      kind: FUNDING_KIND_LABELS[program.kind],
      when: program.status === "deadline" ? `Apply by ${when}` : when,
      award: fundingAward(program),
    };
  });
}

/** The page that lists every date of a repeated event, by each date's id. */
function seriesHrefs(
  events: EventReadContext,
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    listEventSeries(events.events, events.today).flatMap((series) =>
      series.upcoming.length >= MIN_SERIES_OCCURRENCES
        ? series.members.map((event) => [event.id, seriesPath(series.slug)])
        : [],
    ),
  );
}

/** Each listed event's own cover, by its record id; null shows the host's letter. */
function eventCovers(
  projection: OrganizationPublicProjectionV1,
  events: EventReadContext,
): Readonly<Record<string, string | null>> {
  const ids = new Set(projection.events.map((event) => event.recordId));
  return Object.fromEntries(
    getIndexableEvents(events)
      .filter((event) => ids.has(event.id))
      .map((event) => [event.id, event.imagePath ?? null]),
  );
}

export function createOrganizationPage(
  readAnswers: ReadRoleAnswers = readPublishedAnswers,
  listedJobs: (
    employerPath: string,
  ) => Promise<readonly unknown[]> = employerCollectionJobs,
) {
  return async function OrganizationPage({ params }: Props) {
    const { slug } = await params;
    const projection = await loadOrganization(slug);
    if (!projection) {
      // An employer whose Organization record is gone still has its jobs
      // page; the address searches found (geico, northwest-bank) moves there
      // instead of ending in a 404. Temporary: once the record is back, that
      // page leads here, and a remembered redirect would loop.
      const employerPath = employerJobsPath(slug);
      if ((await listedJobs(employerPath)).length > 0) {
        redirect(employerPath);
      }
      notFound();
    }

    const { organization } = projection;
    const pageUrl = organizationPageUrl(organization.slug);
    // Observed labels only, one place each; "Remote" describes a role, not a
    // place served.
    const places = [
      ...new Set(
        projection.observedLocations.flatMap((label) =>
          label.split(";").map((name) => name.trim()),
        ),
      ),
    ].filter((name) => name && !/\bremote\b/iu.test(name));
    const description = organizationDescription(projection);
    const [jobs, events] = await Promise.all([
      readJobsSnapshot(),
      readEventContext(),
    ]);
    // The host's past events on record are additive.
    const eventRecord =
      projection.events.length > 0
        ? organizationEventRecord(organization.id, events)
        : null;
    const { offerings, benchmarks, changes, openRoles, newRecordIds } =
      await readOrganizationPageReads(
        projection,
        { jobs, events },
        readAnswers,
      );
    const sinceEvents = organizationRecordEvents(
      changes,
      projection.events,
      FIRST_SEEN_LEDGER,
    );
    const hiring = await employerJobs(
      projection,
      buffaloNowProjection(jobs, events),
    );
    const structuredData = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: organization.displayName,
          description,
          inLanguage: "en-US",
        },
        {
          "@type": "Organization",
          "@id": organizationEntityId(organization.slug),
          name: organization.displayName,
          url: organization.canonicalWebsite ?? pageUrl,
          description,
          mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
          areaServed:
            places.length > 0
              ? places.map((name) => ({ "@type": "Place", name }))
              : undefined,
          sameAs: [
            ...(organization.canonicalWebsite
              ? [organization.canonicalWebsite]
              : []),
            ...organization.authoredLinks.map((link) => link.url),
          ],
        },
        breadcrumbList([
          { name: "Buffalo Projects", url: PUBLIC_SITE_URL },
          {
            name: "Organizations",
            url: `${PUBLIC_SITE_URL}/organizations`,
          },
          { name: organization.displayName, url: pageUrl },
        ]),
        ...(hiring.here
          ? [
              hiringFaqPage(
                hiringAnswers(employerHiringFacts(hiring.here)),
                pageUrl,
              ),
            ]
          : []),
      ],
    };

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
        <OrganizationPublicView
          aroundTheReader
          alsoComing={alsoComingUp(projection, events)}
          funding={runsFunding(projection)}
          projection={projection}
          offerings={offerings}
          benchmarks={benchmarks}
          employerJobsHref={hiring.href}
          changes={changes}
          newRecordIds={newRecordIds}
          openRoles={openRoles}
          sinceEvents={sinceEvents}
          eventRecord={eventRecord?.line ?? null}
          eventMonths={eventRecord?.months ?? []}
          work={hiring.here ? <EmployerWork projection={hiring.here} /> : null}
          seriesHrefs={seriesHrefs(events)}
          eventCovers={eventCovers(projection, events)}
          nowMs={Date.now()}
        >
          {/* How long postings stay up is already said under the name. */}
          {hiring.here ? <EmployerHiring projection={hiring.here} /> : null}
        </OrganizationPublicView>
      </>
    );
  };
}
