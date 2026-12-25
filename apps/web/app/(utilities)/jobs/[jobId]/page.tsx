import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SourceConfirmationLine } from "../_components/JobTrust";
import { employerLogoUrl, employerSameAs } from "../_lib/employerProfile";
import {
  jobDistinctions,
  jobStatedDistinctions,
  titleDistinctions,
} from "../_lib/jobDistinctions";

import {
  ApplyByTile,
  daysUntil,
  deadlineDay,
  factRows,
  payQuote,
  shortDay,
  skillsBeyondLicenses,
  type StatedFact,
} from "./postingSays";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { SendLink } from "@/components/common/SendLink";
import { DetailSection } from "@/components/patterns/Detail";
import type { PageFigure } from "@/components/patterns/PageHead";
import { RecordActions } from "@/components/patterns/RecordActions";
import { PublicDetail } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import { ButtonLink } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";
import { markdownTwinPath } from "@/composition/markdownTwin";
import {
  findComposedJob,
  findComposedOrganization,
} from "@/composition/objects";
import { AskAboutJob } from "@/exchanges/ui/AskAboutJob";
import { targetIdFromHref } from "@/interest/contracts";
import { InterestControl } from "@/interest/InterestControl";
import { isJobEvidenceCurrent } from "@/jobs/activeEvidence";
import { jobOccupation } from "@/jobs/facts";
import { jobListedAtSourceStart } from "@/jobs/history/jobHistoryLedger";
import { buffaloDaysSince } from "@/jobs/history/listingTenure";
import { hasJobDescription } from "@/jobs/jobDescriptionText";
import { jobOrganizationId } from "@/jobs/jobOrganizations";
import { jobPageTitle } from "@/jobs/jobPageTitle";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  applyDestination,
  applyLabel,
  isAlwaysHiring,
} from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import {
  organizationNote,
  payLabel,
  payWithDate,
  postedByLine,
} from "@/jobs/organizationPresentation";
import { findClosedJob, type ClosedJob } from "@/jobs/organizationRecord";
import {
  distinctionSentence,
  type PostingDistinction,
} from "@/jobs/postingDistinctions";
import {
  postingSkillGroups,
  type SkillRequirement,
} from "@/jobs/postingSkills";
import { statementRows } from "@/jobs/postingStatements";
import { findKnownJob, readJobCollections } from "@/jobs/publicIndex";
import {
  collectionSlug,
  employerName,
  jobPath,
  sectorCollectionValue,
} from "@/jobs/publicPresentation";
import {
  isIndexableJobPage,
  jobDescriptionHtml,
} from "@/jobs/publishedDescriptions";
import { getPublicJobs } from "@/jobs/read";
import { nextInRing } from "@/jobs/relatedJobs";
import { JobReportButton } from "@/jobs/reports/JobReportButton";
import { rolePath } from "@/jobs/roles";
import { sameWorkElsewhere } from "@/jobs/sameWork";
import { employerPayWords, shortPay } from "@/jobs/shortPay";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { counted } from "@/lib/counted";
import { displayHost } from "@/lib/displayHost";
import { breadcrumbList } from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { employerJobsPath, organizationPath } from "@/lib/pagePaths";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { cn } from "@/lib/utils";
import { answerLine } from "@/organizationRecord/employerAnswer";
import { organizationMark } from "@/organizations/marks";
import { readRoleAnswers } from "@/organizations/roleAnswersRead";
import { placePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { AddToProject } from "@/profile/projects/AddToProject";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/publicData/organizationPage";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { getTownFacetPage } from "@/queries/jobFacets";
import { PAY_NOT_POSTED } from "@/queries/jobListingPresentation";
import { SaveButton } from "@/saved/SaveButton";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

// Job pages render on first request; prebuilding all of them (3,178 on 11/8)
// ran the build out of memory. Unknown slugs still 404 through notFound().
//
// A page stays cached for a day. Its jobs come from the deploy's snapshot and
// production deploys at least daily, so an hourly render redrew the same page:
// crawlers reading ~3,700 pages made 1.27M cache writes by 11/19. What an
// Organization says (a closed role, an answer) clears every job page through
// invalidateOrganizationProjection, so it still shows at once.
export const dynamicParams = true;
export const revalidate = 86400;

interface Props {
  params: Promise<{ jobId: string }>;
}

function formatDate(value: string | null): string {
  return value ? formatBuffaloDate(value) : "Not listed";
}

/** "October 2, 2026 · 17 days ago": our first sighting, never the employer's post date. */
function firstSeenLabel(firstSeenAt: string): string {
  const days = buffaloDaysSince(firstSeenAt, todayIso());
  const ago = days === 0 ? "today" : `${counted(days, "day")} ago`;
  return `${formatBuffaloDate(firstSeenAt)} · ${ago}`;
}

const FROM_THE_POSTING = /\s*\(from the posting\)$/u;

/**
 * A value the posting states, without its "(from the posting)" tag; null for
 * one a model classified or one nobody listed. A classified value is never
 * shown beside what the posting said: it sits under "How we know".
 */
function postingValue(value: string): string | null {
  return FROM_THE_POSTING.test(value)
    ? value.replace(FROM_THE_POSTING, "")
    : null;
}

const CLASSIFIED = /\s*\(classified\)$/u;

const REQUIREMENT_HEADINGS: Record<SkillRequirement, string> = {
  required: "Required",
  preferred: "Preferred",
  mentioned: "Mentioned",
};

/** The skills the posting names, each beside the words it was read from. */
function PostingSkills({
  skills,
}: {
  skills: Parameters<typeof postingSkillGroups>[0];
}) {
  const groups = postingSkillGroups(skills);
  if (groups.length === 0) {
    return null;
  }
  return (
    <div className={styles["description"]}>
      <h3 className={styles["descriptionTitle"]}>Skills in the posting</h3>
      <p className={styles["skillsLead"]}>
        In the posting’s own words. Required, preferred or mentioned is our
        reading of them.
      </p>
      {groups.map((group) => (
        <section key={group.requirement} className={styles["skillGroup"]}>
          <h4>{REQUIREMENT_HEADINGS[group.requirement]}</h4>
          <ul>
            {group.quotes.map(({ quote, labels }) => (
              <li key={quote}>
                <strong>{labels.join(", ")}</strong>
                <blockquote>“{quote}”</blockquote>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Facts({
  rows,
}: {
  rows: readonly (readonly [label: string, value: string])[];
}) {
  return (
    <dl className={styles["facts"]}>
      {rows.map(([label, value]) => (
        <div key={label} className={styles["fact"]}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function descriptionFor(
  view: NonNullable<ReturnType<typeof findComposedJob>>["view"],
  pay: string | null,
  distinctions: readonly PostingDistinction[] = [],
) {
  // Searchers compare type and pay first, so those lead when the source has them.
  const facts = [
    view.employmentType === "Unknown"
      ? null
      : `${view.employmentType.slice(0, 1)}${view.employmentType.slice(1).toLowerCase().replace(" ", "-")} role.`,
    pay ? `Pay: ${pay}.` : null,
  ].filter(Boolean);
  // What sets this posting apart from others with its title leads the facts,
  // so descriptions that would otherwise match differ early.
  const distinct = distinctionSentence(distinctions);
  return metaDescription(
    // "Employer is hiring" matches how people search ("tops hiring").
    `${view.employer} is hiring: ${view.title} in ${view.location.replace(/, US$/u, "")}. ${[distinct, ...facts].filter(Boolean).join(" ")} Read the details, then apply through the original listing.`,
  );
}

/** Nothing is prebuilt; an empty list keeps the route cached (ISR) on demand. */
export function generateStaticParams(): Array<{ jobId: string }> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [jobs, { jobId }] = await Promise.all([readJobsSnapshot(), params]);
  const composed = findComposedJob(jobId, jobs);
  if (!composed) {
    const closed = findClosedJob(jobId, jobs);
    if (closed) {
      return publicPageMetadata({
        title: closed.unanswered
          ? `${closed.job.title ?? "Job listing"}, no longer listed`
          : `${closed.job.title ?? "Job listing"}, closed by ${closed.organizationName}`,
        robots: { index: false, follow: true },
      });
    }
    const known = findKnownJob(jobId, new Date(), jobs);
    if (known && !isJobEvidenceCurrent(known.checkedAt)) {
      return publicPageMetadata({
        title: `${known.title ?? "Job listing"}, source check pending`,
        robots: { index: false, follow: true },
      });
    }
    return publicPageMetadata({
      title: "Job not found",
      robots: { index: false, follow: false },
    });
  }
  const { view } = composed;
  const pay = employerStatedPay(composed.record);
  const distinctions = jobDistinctions(composed.record);
  const title = jobPageTitle({
    ...view,
    pay,
    distinctions: titleDistinctions(distinctions),
  });
  const description = descriptionFor(view, pay, distinctions.facts);
  const url = `${SITE_URL}${view.detailPath}`;
  return publicPageMetadata({
    title: { absolute: title },
    description,
    // The Markdown twin is for agents fetching the page; it is noindex.
    alternates: {
      canonical: url,
      types: { "text/markdown": markdownTwinPath(url) },
    },
    // Without the posting's text the page is a list of facts Google for Jobs
    // rejects; the sitemap leaves the same postings out.
    robots: {
      index:
        isIndexableJobPage(composed.record) &&
        hasJobDescription(composed.record),
      follow: true,
    },
    // The opengraph-image next to this page is the preview; naming an image
    // here would replace it.
    openGraph: {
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
    },
  });
}

/** An opening its employer closed: say so, dated, never offer apply. */
function ClosedJobListing({ closed }: { closed: ClosedJob }) {
  const { job, closedAt, organizationName, unanswered } = closed;
  const closedOn = formatDate(closedAt);
  const note = organizationNote(job);
  return (
    <PublicDetail
      structuredData={[]}
      backHref="/jobs"
      kind="job"
      backLabel="Jobs"
      eyebrow={unanswered ? "No longer listed" : "Closed by the employer"}
      title={job.title ?? "Job listing"}
      subtitle={employerName(job)}
      summary={
        unanswered
          ? `This opening came down on ${closedOn}.`
          : `${organizationName} closed this opening on ${closedOn}.`
      }
      media={{ monogram: employerName(job).slice(0, 2).toUpperCase() }}
      section={{
        id: "listing-status",
        title: "No longer open",
        lead: unanswered
          ? `We asked ${organizationName} whether it is still open and haven’t heard back.`
          : `${organizationName} told Buffalo Projects this role is filled or withdrawn.`,
        facts: [[unanswered ? "Came down" : "Closed", closedOn]],
        notices: note
          ? [
              <span key="note">
                <strong>Note from the employer.</strong> {note}
              </span>,
            ]
          : [],
      }}
      aside={
        <div className={styles["aside"]}>
          <h2 className={styles["asideTitle"]}>Keep looking</h2>
          <p className={styles["trust"]}>
            Browse openings employers still list.
          </p>
          <ButtonLink render={<Link href="/jobs" />} className="mt-3">
            View current jobs
          </ButtonLink>
        </div>
      }
    />
  );
}

/** A known route whose source evidence aged out: explain it, never offer apply. */
function PausedJobListing({
  job,
  slug,
}: {
  job: NonNullable<ReturnType<typeof findKnownJob>>;
  slug: string;
}) {
  const lastChecked = formatDate(job.checkedAt);
  const employer = employerName(job);
  // The employer's own logo, as on the live listing; never our own mark
  // standing in for theirs.
  const mark = organizationMark(employer);
  return (
    <PublicDetail
      structuredData={[]}
      backHref="/jobs"
      kind="job"
      backLabel="Jobs"
      eyebrow="Listing paused"
      title={job.title ?? "Job listing"}
      subtitle={employer}
      summary={`This listing needs a new source check. The last source check was ${lastChecked}. We paused it because that evidence is out of date.`}
      media={{
        src: mark?.src,
        alt: mark ? `${employer} logo` : undefined,
        monogram: employer.slice(0, 2).toUpperCase(),
        contain: true,
      }}
      section={{
        id: "listing-status",
        title: "Source check pending",
        // One explanation, said once: the summary says why, this says what
        // it means for the reader.
        lead: "We cannot currently confirm that this opening is still available. The source may still list it; it shows here again after a current source check.",
        facts: [["Last checked", lastChecked]],
        notices: [],
      }}
      aside={
        <div className={styles["aside"]}>
          {/* Hearing when it opens is the one thing to do here; browsing on
              is the way out, so it steps down to secondary. */}
          <h2 className={styles["asideTitle"]}>When it opens</h2>
          <p className={styles["trust"]}>
            We check the source again every day.
          </p>
          <InterestControl
            target={{
              kind: "job",
              id: slug,
              organizationId: jobOrganizationId(employerName(job)),
            }}
            label={`${job.title ?? "Job listing"} at ${employerName(job)}`}
            href={`/jobs/${encodeURIComponent(slug)}`}
            organizationName={employerName(job)}
            signedOutDoor={{
              level: "notify",
              sentNote: `Open the link and we’ll let you know when ${employerName(job)} posts it again. We keep asking for 90 days. ${employerName(job)} sees a count of people, never your name.`,
            }}
            choices={[
              {
                level: "notify",
                label: "Tell me when it opens",
                pressed: "Telling you",
              },
            ]}
          />
          <ButtonLink
            render={<Link href="/jobs" />}
            variant="secondary"
            className="mt-3"
          >
            View current jobs
          </ButtonLink>
          <JobReportButton jobId={slug} />
        </div>
      }
    />
  );
}

export default async function JobDetailPage({ params }: Props) {
  const [jobs, { jobId }] = await Promise.all([readJobsSnapshot(), params]);
  const composed = findComposedJob(jobId, jobs);
  if (!composed) {
    const closed = findClosedJob(jobId, jobs);
    if (closed) {
      return <ClosedJobListing closed={closed} />;
    }
    const known = findKnownJob(jobId, new Date(), jobs);
    if (known && !isJobEvidenceCurrent(known.checkedAt)) {
      return <PausedJobListing job={known} slug={jobId} />;
    }
    notFound();
  }
  const { view: compiledJob } = composed;

  const employmentType = composed.record.employmentType;
  const townSlug = compiledJob.locationPath?.split("/").at(-1);
  const townFacet =
    townSlug &&
    (employmentType === "part_time" || employmentType === "full_time")
      ? getTownFacetPage(
          employmentType === "part_time" ? "part-time" : "full-time",
          townSlug,
          await readBuffaloNowProjection(),
        )
      : null;
  const employer = compiledJob.employer;
  const composedOrganization = await findComposedOrganization(
    jobOrganizationId(employer),
  ).catch(() => null);
  const organization = composedOrganization?.projection.organization;
  // The one answer this role carries, from its team's page or a reply link,
  // while it is fresh. Additive: the page reads the same without it.
  let employerSaid: string | null = null;
  const listed = composedOrganization?.projection.jobs.find(
    (job) => job.href === compiledJob.detailPath,
  );
  if (organization && listed) {
    try {
      const answer = (
        await readRoleAnswers(organization.id, [listed])
      ).byRecord.get(listed.recordId);
      employerSaid =
        answer?.fresh === true
          ? answerLine(organization.displayName, answer.answer, answer.at)
          : null;
    } catch (error) {
      console.error("[jobs] employer answer unavailable", error);
    }
  }
  // An employer who takes applications by email or phone has no page to open.
  const applyEmail = composed.record.organizationRecord?.applyEmail ?? null;
  const applyPhone = composed.record.organizationRecord?.applyPhone ?? null;
  const applyAt = applyEmail || applyPhone ? null : compiledJob.continuationUrl;
  const pageUrl = `${SITE_URL}${compiledJob.detailPath}`;
  const employerCollection = readJobCollections(
    new Date(),
    jobs,
  ).indexableEmployers.find(
    (collection) =>
      collection.slug === collectionSlug(employerName(composed.record)),
  );
  const moreAtEmployer = employerCollection
    ? nextInRing(
        employerCollection.jobs.filter(isIndexableJobPage),
        jobPath,
        compiledJob.detailPath,
        5,
      )
    : [];
  // What the employer's own page can't show: who else here hires for it.
  const sameWork = sameWorkElsewhere(
    composed.record,
    getPublicJobs(new Date(), jobs),
  );
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    ...breadcrumbList([
      { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
      ...(employerCollection
        ? [
            {
              name: `${employerCollection.label} jobs`,
              url: `${SITE_URL}${employerJobsPath(employerCollection.slug)}`,
            },
          ]
        : []),
      { name: compiledJob.title, url: pageUrl },
    ]),
  };
  const descriptionHtml = jobDescriptionHtml(
    composed.record.id,
    composed.record,
  );
  const record = composed.record;
  const { generatedAt } = jobs;
  const firstSeenAt = jobFirstSeenAt(record, generatedAt);
  const jobPostingSchema = jobPostingStructuredData(
    record,
    pageUrl,
    descriptionHtml,
    organization
      ? {
          "@id": organizationEntityId(organization.slug),
          name: organization.displayName,
          url:
            organization.canonicalWebsite ??
            organizationPageUrl(organization.slug),
        }
      : null,
    {
      sameAs: employerSameAs(record, organization?.canonicalWebsite),
      logo: employerLogoUrl(employer),
    },
  );

  const confirmation = jobSourceConfirmation(record, jobs);
  const pay = employerStatedPay(record);
  const alwaysHiring = isAlwaysHiring(record.postedAt, generatedAt);
  const occupation = jobOccupation(record);
  const sourceStart = jobListedAtSourceStart(record);
  const statedLines = jobStatedDistinctions(record);
  const applyBy = deadlineDay(compiledJob.deadline);
  const applyByShown = applyBy !== null && daysUntil(applyBy) !== null;
  const workMode = postingValue(compiledJob.workMode);
  const education = postingValue(compiledJob.education);
  const seniority = postingValue(compiledJob.seniority);
  const read = record.facts;
  // What a person decides on, all of it the posting's own, each once and over
  // the words it came from. Posted pay stands beside the title as a figure, so
  // its row holds only what the figure leaves out: the employer's words, the
  // day the employer itself stated it, or that there is none.
  const payStatedByEmployer = Boolean(record.organizationRecord?.payStated);
  const payWords = pay ? employerPayWords(pay) : null;
  const stated: StatedFact[] = [
    {
      label: payLabel(record),
      value: !pay
        ? PAY_NOT_POSTED
        : payStatedByEmployer
          ? payWithDate(record, pay, formatDate)
          : null,
      quotes:
        pay && !payStatedByEmployer
          ? [payWords ?? payQuote(read.pay?.quote)]
          : [],
    },
    { label: "Work mode", value: workMode, quotes: [read.workMode?.quote] },
    // Unit, site, shift and hours as the posting labels them.
    ...statedLines.map(({ label, value }) => ({ label, value })),
    // A shift or hours line shown above is not repeated.
    ...statementRows(read, new Set(statedLines.map((fact) => fact.kind))).map(
      ([label, value, quotes]) => ({ label, value, quotes }),
    ),
    {
      label: "Employment type",
      value:
        compiledJob.employmentType === "Unknown"
          ? null
          : compiledJob.employmentType,
    },
    { label: "Education", value: education },
    { label: "Level", value: seniority },
    { label: "Posted by employer", value: formatDate(record.postedAt) },
    // A day to apply by is the figure and the countdown; only a passed date or
    // wording such as "Rolling" needs a row.
    {
      label: "Deadline",
      value:
        compiledJob.deadline && !applyByShown
          ? formatDate(compiledJob.deadline)
          : null,
    },
  ];
  const facts = factRows(stated);
  // How we know: the source, our first sighting, and what we read from the
  // posting rather than found stated in it, which the lead-in says.
  const classified = (
    [
      ["Work mode", compiledJob.workMode],
      ["Education", compiledJob.education],
      ["Level", compiledJob.seniority],
    ] as const
  ).flatMap(([label, value]) =>
    CLASSIFIED.test(value)
      ? [[label, value.replace(CLASSIFIED, "")] as const]
      : [],
  );
  const ourReading = [
    ...classified,
    ...(occupation
      ? ([["Occupation (O*NET)", occupation.title]] as const)
      : []),
  ];
  const knownBy = [
    ["First seen on Buffalo Projects", firstSeenLabel(firstSeenAt)],
    ["Sector", compiledJob.sector],
  ] as const;
  const missingFacts = [
    compiledJob.employmentType === "Unknown" ? "employment type" : null,
    compiledJob.workMode === "Not listed" ? "work mode" : null,
    record.postedAt ? null : "posting date",
    compiledJob.deadline ? null : "deadline",
  ].filter((label): label is string => label !== null);
  // The employer's own logo, by its name, as every grid and peek shows it;
  // never a careers photo or the job board's image.
  const mark = organizationMark(employer);
  const postedBy = postedByLine(record);
  const note = organizationNote(record);
  const alsoListedAt = record.organizationRecord?.alsoListedAt ?? null;
  // The town's own photo in colour, the employer's logo on its edge; a town
  // without a photo shows none.
  const townPhoto = townSlug ? placePhoto(townSlug) : null;
  const cover = townPhoto ? (
    <PlaceBand
      photo={townPhoto}
      size="cover"
      mark={<Mark name={employer} src={mark?.src} size="lg" />}
    />
  ) : null;
  // Work mode is a row with its words, so it isn't a figure too.
  const figures: PageFigure[] = [
    ...(pay ? [{ value: shortPay(pay), label: "Posted pay" }] : []),
    ...(applyBy && applyByShown
      ? [{ value: shortDay(applyBy), label: "Apply by" }]
      : []),
  ];
  const skills = skillsBeyondLicenses(read);
  const openings = employerCollection?.jobs.length ?? 0;

  return (
    <PublicDetail
      cover={cover}
      figures={figures}
      after={
        <>
          {skills.length > 0 || descriptionHtml ? (
            <DetailSection id="posting-says" title="What the posting says">
              <PostingSkills skills={skills} />
              {descriptionHtml ? (
                <div className={styles["description"]}>
                  <h3 className={styles["descriptionTitle"]}>
                    Full description
                  </h3>
                  <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
                </div>
              ) : null}
            </DetailSection>
          ) : null}
          {sameWork.length > 0 ? (
            <DetailSection id="same-work" title="Same kind of work elsewhere">
              <nav
                className={styles["links"]}
                aria-label="Same kind of work elsewhere"
              >
                {sameWork.map((job) => (
                  <Link
                    key={jobPath(job)}
                    href={jobPath(job)}
                    className="focus-blue"
                  >
                    {job.title} · {employerName(job)}
                  </Link>
                ))}
              </nav>
            </DetailSection>
          ) : null}
        </>
      }
      structuredData={[
        breadcrumbSchema,
        ...(jobPostingSchema ? [jobPostingSchema] : []),
      ]}
      backHref="/jobs"
      backLabel="Jobs"
      title={compiledJob.title}
      subtitle={compiledJob.location.replace(/, US$/u, "")}
      summary={
        <Link
          href={
            organization
              ? organizationPath(organization.slug)
              : employerCollection
                ? employerJobsPath(employerCollection.slug)
                : compiledJob.employerPath
          }
          className={cn(styles["employerLink"], "focus-blue")}
        >
          {employer}
          {openings ? ` · ${counted(openings, "opening")}` : ""}
        </Link>
      }
      media={{
        src: mark?.src,
        alt: mark ? `${employer} logo` : undefined,
        monogram: employer.slice(0, 2).toUpperCase(),
        contain: true,
      }}
      section={{
        id: "known-facts",
        title: "About this role",
        lead: "",
        facts,
        provenance: (
          <>
            <p>
              <SourceConfirmationLine
                confirmation={confirmation}
                goPath={outboundPathForDetail(compiledJob.detailPath, "source")}
                employer={employer}
              />
            </p>
            <Facts rows={knownBy} />
            {ourReading.length ? (
              <>
                <p>
                  The posting doesn’t state these outright. They’re our
                  automated reading of it.
                </p>
                <Facts rows={ourReading} />
              </>
            ) : null}
            {alsoListedAt ? (
              <p>
                A source also lists this role:{" "}
                <a href={alsoListedAt} rel="noopener noreferrer nofollow">
                  {displayHost(alsoListedAt) ?? alsoListedAt}
                </a>
                .
              </p>
            ) : null}
            {sourceStart ? (
              <p>
                <strong>May have been open longer:</strong> the listing was
                already up when Buffalo Projects first read its source, on{" "}
                {formatBuffaloDate(sourceStart)}.
              </p>
            ) : null}
            {occupation ? <p>{ONET_ATTRIBUTION}</p> : null}
          </>
        ),
        notices: [
          ...(postedBy
            ? [
                <span key="posted-by">
                  <strong>{postedBy}</strong>
                  {record.organizationRecord
                    ? `, ${formatDate(record.organizationRecord.statedAt)}`
                    : ""}
                  . The employer wrote this listing itself.
                </span>,
              ]
            : []),
          ...(note
            ? [
                <span key="organization-note">
                  <strong>Note from the employer.</strong> {note}
                </span>,
              ]
            : []),
          ...(alwaysHiring
            ? [
                <span key="always-hiring">
                  <strong>Always hiring:</strong> the employer posted this more
                  than 180 days ago and still lists it. Some roles stay open
                  year-round. Check the details on the employer’s site.
                </span>,
              ]
            : []),
          ...(missingFacts.length > 0
            ? [
                <span key="missing">
                  <strong>Not published:</strong> {missingFacts.join(", ")}. Ask
                  the employer about these details before applying.
                </span>,
              ]
            : []),
        ],
      }}
      aside={
        <div className={styles["aside"]}>
          <ApplyByTile
            deadline={compiledJob.deadline}
            closesAt={applyAt ? (displayHost(applyAt) ?? applyAt) : null}
          />
          <RecordActions
            primary={
              applyEmail || applyPhone ? (
                <ButtonLink
                  href={
                    applyEmail
                      ? `mailto:${applyEmail}?subject=${encodeURIComponent(compiledJob.title)}`
                      : `tel:${applyPhone?.replace(/[^\d+]/gu, "")}`
                  }
                >
                  {applyEmail ? "Email to apply" : "Call to apply"}
                </ButtonLink>
              ) : applyAt ? (
                <ButtonLink
                  render={
                    <OutboundLink
                      url={applyAt}
                      goPath={outboundPathForDetail(compiledJob.detailPath)}
                      data-apply-job={composed.record.id}
                    >
                      {applyLabel(confirmation.sourceIsEmployer)}
                    </OutboundLink>
                  }
                >
                  {applyLabel(confirmation.sourceIsEmployer)}
                </ButtonLink>
              ) : null
            }
            note={
              applyEmail || applyPhone
                ? `${applyEmail ?? applyPhone}. It goes straight to ${employer}.`
                : applyAt
                  ? `Opens ${applyDestination(applyAt, confirmation)}`
                  : null
            }
            save={
              <SaveButton
                path={compiledJob.detailPath}
                title={`${compiledJob.title} at ${employer}`}
              />
            }
            send={
              <SendLink
                kind="job"
                label="Send"
                path={compiledJob.detailPath}
                title={`${compiledJob.title} at ${employer}`}
              />
            }
            project={<AddToProject path={compiledJob.detailPath} />}
          >
            {employerSaid ? (
              <p className={styles["destination"]}>{employerSaid}</p>
            ) : null}
            <InterestControl
              target={{
                kind: "job",
                id: targetIdFromHref(compiledJob.detailPath),
                organizationId: organization?.id ?? jobOrganizationId(employer),
              }}
              label={`${compiledJob.title} at ${employer}`}
              href={compiledJob.detailPath}
              organizationName={organization?.displayName ?? employer}
              signedOutDoor={null}
              choices={[
                {
                  level: "interested",
                  label: "I’m interested",
                  pressed: "Interested",
                },
              ]}
            />
            <AskAboutJob
              jobId={jobId}
              title={compiledJob.title}
              employer={employer}
              organizationSlug={organization?.slug}
            />
          </RecordActions>
          {/* The employer's own page is the link under the title. */}
          <nav className={styles["links"]} aria-label="Related jobs">
            <Link href="/employers" className="focus-blue">
              Hiring? Post a job
            </Link>
            {sectorCollectionValue(composed.record.sector) ? (
              <Link href={compiledJob.sectorPath} className="focus-blue">
                {compiledJob.sector} jobs
              </Link>
            ) : null}
            {occupation ? (
              <Link href={rolePath(occupation.title)} className="focus-blue">
                {occupation.title} jobs
              </Link>
            ) : null}
            {compiledJob.locationPath && compiledJob.city ? (
              <Link href={compiledJob.locationPath} className="focus-blue">
                Jobs in {compiledJob.city}
              </Link>
            ) : null}
            {employmentType === "part_time" ||
            employmentType === "full_time" ? (
              <Link
                href={`/jobs/${employmentType === "part_time" ? "part" : "full"}-time`}
                className="focus-blue"
              >
                {employmentType === "part_time" ? "Part-time" : "Full-time"}{" "}
                jobs in Buffalo & WNY
              </Link>
            ) : null}
            {townFacet && compiledJob.city ? (
              <Link href={townFacet.path} className="focus-blue">
                {townFacet.facet === "part-time" ? "Part-time" : "Full-time"}{" "}
                jobs in {compiledJob.city}
              </Link>
            ) : null}
            <Link href="/jobs" className="focus-blue">
              All Buffalo and WNY jobs
            </Link>
          </nav>
          {moreAtEmployer.length > 0 ? (
            <nav
              className={styles["links"]}
              aria-label={`More jobs at ${employer}`}
            >
              <h3 className={styles["asideTitle"]}>More at {employer}</h3>
              {moreAtEmployer.map((job) => (
                <Link
                  key={jobPath(job)}
                  href={jobPath(job)}
                  className="focus-blue"
                >
                  {job.title}
                </Link>
              ))}
            </nav>
          ) : null}
          <JobReportButton jobId={jobId} />
        </div>
      }
    />
  );
}
