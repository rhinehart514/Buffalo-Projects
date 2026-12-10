import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import {
  OrganizationPublicView,
  type AlsoComing,
  type RunsFunding,
} from "./OrganizationPublicView";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import type { JobHistory } from "@/changes/jobHistory";
import { jobHistory } from "@/changes/jobHistoryLedger";
import { employerCollectionJobs } from "@/composition/employerOrganization";
import { collectPastEventEntries } from "@/events/history";
import {
  organizationEventHistory,
  organizationEventMonths,
  type EventMonth,
} from "@/events/hostHistory";
import { eventPath, getIndexableEvents } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import { FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingAward, fundingWhen } from "@/funding/display";
import { programsRunBy } from "@/funding/organizers";
import { getPublicJobs } from "@/jobs/read";
import { breadcrumbList, serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { newRoleIds, organizationRecordEvents } from "@/organizations/activity";
import { organizationBenchmarks } from "@/organizations/benchmarks";
import {
  organizationChanges,
  type OrganizationChanges,
} from "@/organizations/changes";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import type { PublishedAnswer } from "@/organizations/employerAnswer";
import { employerPageFolds } from "@/organizations/employerPage";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { publicOrganizationOffering } from "@/organizations/offeringContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { organizationOpenRoles } from "@/organizations/openRoles";
import { loadOrganizationPage } from "@/organizations/pageRead";
import { publicRoleAnswers } from "@/organizations/roleAnswers";
import { readRoleAnswers } from "@/organizations/roleAnswersRead";
import {
  isIndexableOrganization,
  organizationEntityId,
  organizationPageUrl,
  organizationTitle,
} from "@/organizations/search";
import { organizationDescription } from "@/organizations/summary";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

interface Props {
  params: Promise<{ slug: string }>;
}

const loadOrganization = loadOrganizationPage;

/**
 * The employer job collection that lists this organization's roles, unless
 * that collection folds into this page (it would only lead back here).
 */
function employerJobsHref(
  projection: OrganizationPublicProjectionV1,
): string | null {
  const hrefs = new Set(projection.jobs.map((job) => job.href));
  const path =
    getBuffaloNowProjection().data.jobs.find((job) => hrefs.has(job.detailPath))
      ?.employerPath ?? null;
  return path && employerPageFolds(employerCollectionJobs(path), projection)
    ? null
    : path;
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
  const description = metaDescription(organizationDescription(projection));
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

type ReadRoleAnswers = (
  organizationId: string,
  roles: readonly { readonly recordId: string; readonly title: string }[],
) => Promise<ReadonlyMap<string, PublishedAnswer>>;

/** The one answer each role carries, by record id, while it is fresh. */
const readPublishedAnswers: ReadRoleAnswers = async (organizationId, roles) =>
  publicRoleAnswers(await readRoleAnswers(organizationId, roles));

/**
 * A page with little of its own still leaves the reader somewhere to go: the
 * next few events in Buffalo from other hosts, soonest first.
 */
function alsoComingUp(
  projection: OrganizationPublicProjectionV1,
): AlsoComing[] {
  if (projection.jobs.length + projection.events.length >= 3) {
    return [];
  }
  const own = projection.organization.displayName.trim().toLowerCase();
  const seen = new Set<string>();
  return getIndexableEvents()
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
      href: eventPath(event),
    }));
}

async function readOrganizationEventRecord(organizationId: string): Promise<{
  readonly line: string | null;
  readonly months: readonly EventMonth[];
} | null> {
  try {
    const context = await readEventContext();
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

/** Each listed event's own cover, by its record id; null shows the host's letter. */
function eventCovers(
  projection: OrganizationPublicProjectionV1,
): Readonly<Record<string, string | null>> {
  const ids = new Set(projection.events.map((event) => event.recordId));
  return Object.fromEntries(
    getIndexableEvents()
      .filter((event) => ids.has(event.id))
      .map((event) => [event.id, event.imagePath ?? null]),
  );
}

export function createOrganizationPage(
  readAnswers: ReadRoleAnswers = readPublishedAnswers,
  employerJobs: (
    employerPath: string,
  ) => readonly unknown[] = employerCollectionJobs,
) {
  return async function OrganizationPage({ params }: Props) {
    const { slug } = await params;
    const projection = await loadOrganization(slug);
    if (!projection) {
      // An employer whose Organization record is gone still has its jobs
      // page; the address searches found (geico, northwest-bank) moves there
      // instead of ending in a 404.
      const employerPath = `/jobs/employer/${encodeURIComponent(slug)}`;
      if (employerJobs(employerPath).length > 0) {
        permanentRedirect(employerPath);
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
    // Independent reads start together; each keeps its own failure handling.
    const [offerings, answers, eventRecord] = await Promise.all([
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
      // The host's past events on record are additive as well.
      projection.events.length > 0
        ? readOrganizationEventRecord(organization.id)
        : null,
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
    const sinceEvents = organizationRecordEvents(
      changes,
      projection.events,
      FIRST_SEEN_LEDGER,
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
          alsoComing={alsoComingUp(projection)}
          funding={runsFunding(projection)}
          projection={projection}
          offerings={offerings.map(publicOrganizationOffering)}
          benchmarks={benchmarks}
          employerJobsHref={employerJobsHref(projection)}
          changes={changes}
          newRecordIds={newRecordIds}
          openRoles={openRoles}
          sinceEvents={sinceEvents}
          eventRecord={eventRecord?.line ?? null}
          eventMonths={eventRecord?.months ?? []}
          eventCovers={eventCovers(projection)}
          nowMs={Date.now()}
        />
      </>
    );
  };
}
