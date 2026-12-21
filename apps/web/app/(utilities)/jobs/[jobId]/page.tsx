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
  PostingSays,
  postingQuotes,
  shortDay,
} from "./postingSays";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { jobListedAtSourceStart } from "@/changes/jobHistoryLedger";
import { buffaloDaysSince } from "@/changes/listingTenure";
import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { SendLink } from "@/components/common/SendLink";
import type { PageFigure } from "@/components/patterns/PageHead";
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
import { hasJobDescription } from "@/jobs/jobDescriptionText";
import { jobPageTitle } from "@/jobs/jobPageTitle";
import { jobPostingStructuredData } from "@/jobs/jobPostingStructuredData";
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
import {
  currentJobsSnapshot,
  findClosedJob,
  type ClosedJob,
} from "@/jobs/organizationRecord";
import {
  distinctionPhrase,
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
import { nextInRing } from "@/jobs/relatedJobs";
import { JobReportButton } from "@/jobs/reports/JobReportButton";
import { rolePath } from "@/jobs/roles";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { counted } from "@/lib/counted";
import { breadcrumbList } from "@/lib/jsonLd";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { cn } from "@/lib/utils";
import { compactPay } from "@/map/compactPay";
import { answerLine } from "@/organizations/employerAnswer";
import { jobOrganizationId } from "@/organizations/jobOrganizations";
import { organizationMark } from "@/organizations/marks";
import { readRoleAnswers } from "@/organizations/roleAnswersRead";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { placePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { AddToProject } from "@/profile/projects/AddToProject";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getFullTimeTownPage, getPartTimeTownPage } from "@/queries/jobFacets";
import { PAY_NOT_POSTED } from "@/queries/jobListingPresentation";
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
 * shown beside what the posting said: it sits under "How we know" with its tag.
 */
function postingValue(value: string): string | null {
  return FROM_THE_POSTING.test(value)
    ? value.replace(FROM_THE_POSTING, "")
    : null;
}

function isClassified(value: string): boolean {
  return value.endsWith("(classified)");
}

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
        Each skill is quoted from the posting. A model sorted them into
        required, preferred, and mentioned; the quote is the evidence.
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

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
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
  const [, { jobId }] = await Promise.all([ensureOrganizationRecord(), params]);
  const composed = findComposedJob(jobId);
  if (!composed) {
    const closed = findClosedJob(jobId);
    if (closed) {
      return publicPageMetadata({
        title: closed.unanswered
          ? `${closed.job.title ?? "Job listing"}, no longer listed`
          : `${closed.job.title ?? "Job listing"}, closed by ${closed.organizationName}`,
        robots: { index: false, follow: true },
      });
    }
    const known = findKnownJob(jobId);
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
              sentNote: `Open the link and we’ll let you know on This week when ${employerName(job)} posts it again. We keep asking for 90 days. ${employerName(job)} sees a count of people, never your name.`,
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
  const [, { jobId }] = await Promise.all([ensureOrganizationRecord(), params]);
  const composed = findComposedJob(jobId);
  if (!composed) {
    const closed = findClosedJob(jobId);
    if (closed) {
      return <ClosedJobListing closed={closed} />;
    }
    const known = findKnownJob(jobId);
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
      ? employmentType === "part_time"
        ? getPartTimeTownPage(townSlug, getBuffaloNowProjection())
        : employmentType === "full_time"
          ? getFullTimeTownPage(townSlug, getBuffaloNowProjection())
          : null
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
  const employerCollection = readJobCollections().indexableEmployers.find(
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
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    ...breadcrumbList([
      { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
      ...(employerCollection
        ? [
            {
              name: `${employerCollection.label} jobs`,
              url: `${SITE_URL}/jobs/employer/${employerCollection.slug}`,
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
  const jobsSnapshot = currentJobsSnapshot();
  const generatedAt = jobsSnapshot.generatedAt;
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

  const confirmation = jobSourceConfirmation(record, jobsSnapshot);
  const pay = employerStatedPay(record);
  const alwaysHiring = isAlwaysHiring(record.postedAt, generatedAt);
  const occupation = jobOccupation(record);
  const sourceStart = jobListedAtSourceStart(record);
  const distinctions = jobDistinctions(record).facts;
  const statedLines = jobStatedDistinctions(record);
  const workMode = postingValue(compiledJob.workMode);
  const education = postingValue(compiledJob.education);
  const seniority = postingValue(compiledJob.seniority);
  // What a person decides on, all of it the posting's own: pay, place,
  // schedule and dates. Nothing a model decided sits in this table.
  // Posted pay stands beside the title as a figure and the location is in
  // the line under it, so the table only repeats pay when it adds something:
  // that it was never posted, or the day the employer itself stated it.
  const payStatedByEmployer = Boolean(record.organizationRecord?.payStated);
  const facts = [
    ...(pay && !payStatedByEmployer
      ? []
      : ([
          [
            payLabel(record),
            pay ? payWithDate(record, pay, formatDate) : PAY_NOT_POSTED,
          ],
        ] as const)),
    ...(workMode ? ([["Work mode", workMode]] as const) : []),
    // Unit, site, shift and hours as the posting labels them.
    ...statedLines.map((fact) => [fact.label, fact.value] as const),
    // Shift, hours, licenses, benefits and a bonus the posting states, each
    // quoted in the jobs API; a shift or hours line shown above is not repeated.
    ...statementRows(
      record.facts,
      new Set(statedLines.map((fact) => fact.kind)),
    ),
    ...(compiledJob.employmentType === "Unknown"
      ? []
      : ([["Employment type", compiledJob.employmentType]] as const)),
    ...(education ? ([["Education", education]] as const) : []),
    ...(seniority ? ([["Level", seniority]] as const) : []),
    ["Posted by employer", formatDate(record.postedAt)],
    ...(compiledJob.deadline
      ? ([["Deadline", formatDate(compiledJob.deadline)]] as const)
      : []),
  ] as const;
  // How we know: the source, our first sighting, and every value a model
  // decided, each still tagged as the model's.
  const classified = (
    [
      ["Work mode", compiledJob.workMode],
      ["Education", compiledJob.education],
      ["Level", compiledJob.seniority],
    ] as const
  ).filter(([, value]) => isClassified(value));
  const knownBy = [
    ["First seen on Buffalo Projects", firstSeenLabel(firstSeenAt)],
    ["Sector", compiledJob.sector],
    ...classified,
    ...(occupation
      ? ([
          ["Occupation (O*NET)", `${occupation.title} (read by model)`],
        ] as const)
      : []),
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
  // Only what the source gave: posted pay, a stated work mode, its deadline.
  const applyBy = deadlineDay(compiledJob.deadline);
  const figures: PageFigure[] = [
    ...(pay ? [{ value: compactPay(pay), label: "Posted pay" }] : []),
    ...(workMode ? [{ value: workMode, label: "Work mode" }] : []),
    ...(applyBy && daysUntil(applyBy) !== null
      ? [{ value: shortDay(applyBy), label: "Apply by" }]
      : []),
  ];
  const skillGroups = postingSkillGroups(record.facts.skills);

  return (
    <PublicDetail
      cover={cover}
      figures={figures}
      after={
        <PostingSays quotes={postingQuotes(record.facts, Boolean(pay))}>
          {skillGroups.length > 0 || descriptionHtml ? (
            <>
              <PostingSkills skills={record.facts.skills} />
              {descriptionHtml ? (
                <div className={styles["description"]}>
                  <h3 className={styles["descriptionTitle"]}>
                    Full description
                  </h3>
                  <div dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
                </div>
              ) : null}
            </>
          ) : null}
        </PostingSays>
      }
      structuredData={[
        breadcrumbSchema,
        ...(jobPostingSchema ? [jobPostingSchema] : []),
      ]}
      backHref="/jobs"
      backLabel="Jobs"
      title={compiledJob.title}
      subtitle={[
        employer,
        compiledJob.location.replace(/, US$/u, ""),
        // Posted pay stands beside the title as a figure.
        ...(distinctions.length ? [distinctionPhrase(distinctions)] : []),
      ].join(" · ")}
      summary={
        <>
          <Link
            href={
              employerCollection
                ? `/jobs/employer/${employerCollection.slug}`
                : compiledJob.employerPath
            }
            className={cn(styles["employerLink"], "focus-blue")}
          >
            {employer} careers
            {employerCollection
              ? ` · ${employerCollection.jobs.length.toLocaleString("en-US")} ${employerCollection.jobs.length === 1 ? "opening" : "openings"}`
              : ""}
          </Link>
        </>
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
            <p>
              Every value above is the listing’s own.
              {classified.length || occupation
                ? " A value marked classified or read by model was read from the posting by a model and shown only when it is confident."
                : ""}
            </p>
            <dl className={styles["facts"]}>
              {knownBy.map(([label, value]) => (
                <div key={label} className={styles["fact"]}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {alsoListedAt ? (
              <p>
                A source also lists this role:{" "}
                <a href={alsoListedAt} rel="noopener noreferrer nofollow">
                  {hostname(alsoListedAt)}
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
            closesAt={applyAt ? hostname(applyAt) : null}
          />
          {applyEmail || applyPhone ? (
            <>
              <ButtonLink
                className="mt-3"
                href={
                  applyEmail
                    ? `mailto:${applyEmail}?subject=${encodeURIComponent(compiledJob.title)}`
                    : `tel:${applyPhone?.replace(/[^\d+]/gu, "")}`
                }
              >
                {applyEmail ? "Email to apply" : "Call to apply"}
              </ButtonLink>
              <p className={styles["destination"]}>
                {applyEmail ?? applyPhone}. It goes straight to {employer}.
              </p>
            </>
          ) : null}
          {applyAt ? (
            <>
              <ButtonLink
                className="mt-3"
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
              <p className={styles["destination"]}>
                Opens {applyDestination(applyAt, confirmation)}
              </p>
            </>
          ) : null}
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
          <AddToProject className="mt-3" path={compiledJob.detailPath} />
          <SendLink
            className="mt-3 min-h-11"
            kind="job"
            path={compiledJob.detailPath}
            title={`${compiledJob.title} at ${employer}`}
          />
          <AskAboutJob
            jobId={jobId}
            title={compiledJob.title}
            employer={employer}
            organizationSlug={organization?.slug}
          />
          {/* The employer's own jobs are the link under the title. */}
          <nav className={styles["links"]} aria-label="Related jobs">
            <Link href="/employers" className="focus-blue">
              Hiring? Post a job
            </Link>
            {organization ? (
              <Link
                href={`/organizations/${encodeURIComponent(organization.slug)}`}
                className="focus-blue"
              >
                About {organization.displayName}
              </Link>
            ) : null}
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
