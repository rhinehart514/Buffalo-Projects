import type { ReactNode } from "react";

import styles from "./JobCollectionPage.module.css";
import { jobShowTags } from "./jobShows";
import { peekJob } from "./peekJob";

import type { DaysListed } from "@/changes/listingTenure";
import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridActions,
  type GridBulkActions,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import {
  IndexFacts,
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
} from "@/components/patterns/IndexPage";
import { Freshness, type FreshnessState } from "@/components/ui/Freshness";
import { Mark } from "@/components/ui/Mark";
import { counted } from "@/lib/counted";
import { type BreadcrumbStep, breadcrumbList } from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { compactPay } from "@/map/compactPay";
import { organizationMark } from "@/organizations/marks";
import { organizationEntityId } from "@/organizations/search";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import type {
  JobCollectionProjection,
  JobCollectionRelatedGroup,
} from "@/queries/jobCollections";
import {
  groupRoles,
  placeCount,
  spreadEmployers,
  roleTitle,
  type RequisitionGroup,
} from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

const DAY_MS = 86_400_000;

/**
 * New when this run's check of the source still lists it and it was posted
 * within a day of that check; confirmed when this run's check lists it;
 * stale when it is carried from an earlier check (the source was not read
 * cleanly this run, which is not the same as the source dropping it).
 */
export function jobFreshness(
  job: Pick<BuffaloNowJob, "postedAt" | "sourceConfirmation">,
): FreshnessState | null {
  const confirmation = job.sourceConfirmation;
  if (!confirmation) {
    return null;
  }
  if (confirmation.state !== "current") {
    return "stale";
  }
  const posted = job.postedAt ? Date.parse(job.postedAt) : Number.NaN;
  const checked = Date.parse(confirmation.at);
  return checked - posted < DAY_MS ? "new" : "current";
}

type JobColumn = "role" | "employer" | "where" | "pay" | "posted";

// Beside the page rail or an open job the grid is about 720px wide, so the
// role keeps the room: a job's title is what a reader scans. Where it is
// matters more to a seeker than the day it was posted, so Where steps aside
// last; the peek still shows both. The employer column is wide enough for a
// logo and a full name ("Tops Friendly Markets"). On a phone a row is the
// role and its pay, then employer, town and day on one quiet line.
const JOB_COLUMNS: readonly GridColumn<JobColumn>[] = [
  {
    key: "role",
    header: "Role",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  { key: "employer", header: "Employer", width: "lg", sortable: true },
  {
    key: "where",
    header: "Where",
    width: "sm",
    sortable: true,
    hideBelow: "md",
    phone: "meta",
  },
  {
    key: "pay",
    header: "Pay",
    width: "md",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    phone: "side",
  },
  {
    key: "posted",
    header: "Posted",
    width: "sm",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
    hideBelow: "lg",
    phone: "meta",
  },
];

const BULK: GridBulkActions = [{ kind: "copy-links", label: "Copy links" }];

function shortDate(value: string | null | undefined): string {
  return value
    ? formatBuffaloDate(value, { month: "short", year: undefined })
    : "—";
}

function Pay({ job }: { job: BuffaloNowJob }) {
  // Shortened to one line ("$56–76K/yr"); the full wording is the tooltip
  // and stays on the job's own page.
  return job.pay ? (
    <span title={job.pay}>{compactPay(job.pay)}</span>
  ) : (
    <span className={styles["unstated"]}>No pay listed</span>
  );
}

/**
 * When it was posted. The page bar says every row was checked today, so a
 * row only marks the exception: one carried from an earlier check.
 */
function Posted({ job }: { job: BuffaloNowJob }) {
  const confirmation = job.sourceConfirmation;
  const date = shortDate(job.postedAt);
  if (!confirmation || jobFreshness(job) !== "stale") {
    return <>{date}</>;
  }
  return (
    <span className={styles["confirmed"]}>
      <Freshness
        state="stale"
        size="sm"
        label={`Last confirmed ${formatBuffaloDate(confirmation.at, { year: undefined })}`}
      />
      {date}
    </span>
  );
}

/** The employer's logo when we hold one, else an empty slot. */
function employerPicture(employer: string): GridRow<JobColumn>["pictures"] {
  return {
    employer: (
      <Mark name={employer} src={organizationMark(employer)?.src} size="sm" />
    ),
  };
}

function applyAction(job: BuffaloNowJob): GridActions {
  return job.applicationUrl
    ? [
        {
          label: "Apply ↗",
          href: job.applicationUrl,
          outbound: { goPath: outboundPathForDetail(job.detailPath) },
        },
      ]
    : [];
}

function jobSort(job: BuffaloNowJob): GridRow<JobColumn>["sort"] {
  return {
    role: job.title,
    employer: job.employer,
    where: job.city ?? job.location,
    pay: job.annualMinimumPay ?? null,
    posted: job.postedAt ?? null,
  };
}

/** One opening: the role opens its page; Apply goes straight to the source. */
function jobRow(job: BuffaloNowJob): GridRow<JobColumn> {
  return {
    id: job.detailPath,
    label: `${job.title} at ${job.employer}`,
    title: job.title,
    href: job.detailPath,
    cells: {
      role: <Link href={job.detailPath}>{job.title}</Link>,
      employer: job.employer,
      where: job.city ?? job.location ?? "—",
      pay: <Pay job={job} />,
      posted: <Posted job={job} />,
    },
    pictures: employerPicture(job.employer),
    sort: jobSort(job),
    actions: applyAction(job),
  };
}

/**
 * Requisitions a reader cannot tell apart (same employer, title, and
 * location) share one row that unfolds to each opening, and each opening
 * keeps its own page.
 */
function requisitionRow(
  group: RequisitionGroup<BuffaloNowJob>,
): GridRow<JobColumn> {
  const first = group.jobs[0]!;
  const newest = [...group.jobs].sort(newestFirst)[0]!;
  return {
    id: group.key,
    label: `${group.title}, ${group.jobs.length} openings`,
    cells: {
      role: (
        <span className={styles["fold"]}>
          <span>{group.title}</span>
          <span className={styles["foldCount"]}>
            {group.jobs.length} openings
          </span>
        </span>
      ),
      employer: first.employer,
      where: first.city ?? first.location ?? "—",
      pay: sharedPay(group.jobs),
      posted: <Posted job={newest} />,
    },
    pictures: employerPicture(first.employer),
    sort: jobSort(newest),
    rows: group.jobs.map((job, index) => ({
      id: job.detailPath,
      label: `${job.title} at ${job.employer}, opening ${index + 1}`,
      title: job.title,
      href: job.detailPath,
      cells: {
        role: (
          <Link href={job.detailPath}>
            {job.postedAt
              ? `Opening posted ${formatBuffaloDate(job.postedAt, { year: undefined })}`
              : `Opening ${index + 1}`}
          </Link>
        ),
        employer: "",
        where: "",
        pay: <Pay job={job} />,
        posted: <Posted job={job} />,
      },
      sort: jobSort(job),
      actions: applyAction(job),
    })),
  };
}

function place(job: BuffaloNowJob): string {
  return job.city ?? job.location ?? "Place not listed";
}

/** What tells one store's opening from another's: the store, else the town. */
function storeOf(job: BuffaloNowJob): string {
  const store = job.title.slice(roleTitle(job.title).length).trim();
  return store.replace(/^store\s*/iu, "") || place(job);
}

/**
 * The pay the members posted, as one figure: the same for all ("$16/hr"),
 * the same for those that posted one ("$16/hr (59 of 61)"), else "Varies".
 * Never an estimate, and never spread to the ones that posted none.
 */
function sharedPay(jobs: readonly BuffaloNowJob[]): ReactNode {
  const posted = jobs.filter((job) => job.pay);
  const pays = new Set(posted.map((job) => compactPay(job.pay!)));
  if (pays.size !== 1) {
    return posted.length ? "Varies" : <Pay job={jobs[0]!} />;
  }
  const pay = <Pay job={posted[0]!} />;
  return posted.length === jobs.length ? (
    pay
  ) : (
    <span>
      {pay}{" "}
      <span className={styles["unstated"]}>
        ({posted.length} of {jobs.length})
      </span>
    </span>
  );
}

/**
 * One employer's same role at several places (a chain posting "Store
 * Associate" for each store) shares one row, so the list shows roles, not
 * the same title forty times. It unfolds to a row per store, by town, and
 * each opening keeps its own page.
 */
function placesRow(group: RequisitionGroup<BuffaloNowJob>): GridRow<JobColumn> {
  const first = group.jobs[0]!;
  const places = placeCount(group.jobs);
  const towns = new Set(group.jobs.map(place)).size;
  const newest = [...group.jobs].sort(newestFirst)[0]!;
  const byPlace = [...group.jobs].sort(
    (left, right) =>
      place(left).localeCompare(place(right)) ||
      storeOf(left).localeCompare(storeOf(right), "en-US", { numeric: true }) ||
      newestFirst(left, right),
  );
  return {
    id: group.key,
    label: `${group.title} at ${first.employer}, ${places} locations`,
    cells: {
      role: (
        <span className={styles["fold"]}>
          <span>{group.title}</span>
          <span className={styles["foldCount"]}>{places} locations</span>
        </span>
      ),
      employer: first.employer,
      where: towns === 1 ? place(first) : `${towns} towns`,
      pay: sharedPay(group.jobs),
      posted: <Posted job={newest} />,
    },
    pictures: employerPicture(first.employer),
    sort: { ...jobSort(newest), where: place(byPlace[0]!) },
    rows: byPlace.map((job) => ({
      id: job.detailPath,
      label: `${job.title} at ${job.employer}, ${place(job)}`,
      title: job.title,
      href: job.detailPath,
      cells: {
        // A store names itself; a town is already in Where, so the role
        // says when that opening was posted instead of the town twice.
        role: (
          <Link href={job.detailPath}>
            {storeOf(job) !== place(job)
              ? storeOf(job)
              : job.postedAt
                ? `Posted ${formatBuffaloDate(job.postedAt, { year: undefined })}`
                : "Opening"}
          </Link>
        ),
        employer: "",
        where: place(job),
        pay: <Pay job={job} />,
        posted: <Posted job={job} />,
      },
      sort: jobSort(job),
      actions: applyAction(job),
    })),
  };
}

function roleRow(group: RequisitionGroup<BuffaloNowJob>): GridRow<JobColumn> {
  if (group.jobs.length === 1) {
    return jobRow(group.jobs[0]!);
  }
  return placeCount(group.jobs) > 1 ? placesRow(group) : requisitionRow(group);
}

/**
 * What a row says about itself for the browser: the chips it belongs to, so
 * it can step out the moment one is pressed, and when the newest of its
 * openings was first seen, so a returning reader sees what came since.
 */
function marked(
  row: GridRow<JobColumn>,
  jobs: readonly BuffaloNowJob[],
  firstSeen: ReadonlyMap<string, number> | undefined,
): GridRow<JobColumn> {
  const byPath = new Map(jobs.map((job) => [job.detailPath, job]));
  const data = (
    members: readonly BuffaloNowJob[],
  ): Readonly<Record<string, string>> => {
    const seen = Math.max(
      ...members.map((job) => firstSeen?.get(job.id) ?? Number.NaN),
    );
    const tags = jobShowTags(members);
    return Number.isFinite(seen)
      ? { tags, "first-seen": String(seen) }
      : { tags };
  };
  const children = row.rows?.map((child) => {
    const job = byPath.get(child.id);
    return job ? { ...child, data: data([job]) } : child;
  });
  return children
    ? { ...row, data: data(jobs), rows: children }
    : { ...row, data: data(jobs) };
}

// Full rows carry pay, the source check, and an apply link. Past FULL_ROWS,
// openings are listed as plain links, and past MORE_LINKS of those the list
// stops: Next sends the rendered tree twice (HTML plus the RSC payload), so
// Buffalo's town page, listing every opening, ran past a megabyte and Google
// left the large hubs unindexed. Every opening keeps its own page in the
// sitemap, and the tail links the narrower collections that list it.
const FULL_ROWS = 25;
const MORE_LINKS = 100;
const ALWAYS_HIRING_LINKS = 40;
// A role page links every opening it lists, so each classified posting keeps
// one hub link however the town, field and employer pages are capped.
const ROLE_LINKS = Number.POSITIVE_INFINITY;
const ITEM_LIST_ENTRIES = 50;

/** Newest first, so the openings a hub still links are the ones just posted. */
export function newestFirst(
  left: Pick<BuffaloNowJob, "postedAt" | "title">,
  right: Pick<BuffaloNowJob, "postedAt" | "title">,
): number {
  return (
    (right.postedAt ?? "").localeCompare(left.postedAt ?? "") ||
    left.title.localeCompare(right.title)
  );
}

export function JobList({
  jobs,
  label,
  fullRows = FULL_ROWS,
  moreLinks = MORE_LINKS,
  narrower = [],
  firstSeen,
}: {
  jobs: readonly BuffaloNowJob[];
  label: string;
  fullRows?: number;
  moreLinks?: number;
  /** Narrower collections that list the openings this page leaves out. */
  narrower?: readonly JobCollectionRelatedGroup[];
  /** When each opening new this week was first seen, in ms, by job id. */
  firstSeen?: ReadonlyMap<string, number>;
}) {
  const groups = spreadEmployers(groupRoles(jobs));
  const full = groups.slice(0, fullRows);
  const rest = groups
    .slice(fullRows)
    .flatMap((group) => group.jobs)
    .sort(newestFirst);
  const inGrid = full.reduce((sum, group) => sum + group.jobs.length, 0);
  const linked = rest.slice(0, moreLinks);
  const unlisted = rest.length - linked.length;
  const narrowerLinks = narrower.flatMap((group) => group.links).slice(0, 12);
  return (
    <>
      {full.length ? (
        <Grid
          label={label}
          columns={JOB_COLUMNS}
          rows={full.map((group) =>
            marked(roleRow(group), group.jobs, firstSeen),
          )}
          bulk={BULK}
          peek={peekJob}
          actionsOnPhone={false}
          summary={`${inGrid.toLocaleString("en-US")} of ${counted(jobs.length, "opening")} in full`}
        />
      ) : null}
      {linked.length ? (
        <ol
          className={styles["compactJobs"]}
          aria-label={
            full.length
              ? `${label}: ${rest.length.toLocaleString("en-US")} more`
              : label
          }
        >
          {linked.map((job) => (
            <li
              key={job.detailPath}
              data-listing=""
              data-tags={jobShowTags([job])}
            >
              <Link href={job.detailPath}>
                <span>{job.title}</span>
                <span>{job.employer}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : null}
      {unlisted > 0 ? (
        <div className={styles["unlisted"]}>
          <p className={styles["groupNote"]}>
            {unlisted.toLocaleString("en-US")} more opening
            {unlisted === 1 ? " is" : "s are"} not listed here.
            {narrowerLinks.length ? " Narrow the list to find them:" : ""}
          </p>
          <IndexLinks title="Narrower lists" hideTitle links={narrowerLinks} />
        </div>
      ) : null}
    </>
  );
}

export function JobCollectionPage({
  title,
  description,
  projection,
  canonicalPath,
  organization = null,
  daysListed = null,
  more = null,
  photo = null,
  trail = [],
  structuredData: extraStructuredData = [],
}: {
  title: string;
  description: string;
  projection: JobCollectionProjection;
  canonicalPath: string;
  /** The organization profile these openings belong to, for employer pages. */
  organization?: { readonly slug: string; readonly displayName: string } | null;
  /** How long this employer's closed postings stayed listed; null hides it. */
  daysListed?: DaysListed | null;
  /** Answers, link lists and findings after the openings. */
  more?: ReactNode;
  /** The place's photo under the heading, on a town's pages. */
  photo?: ReactNode;
  /** Breadcrumb steps between "/jobs" and this page. */
  trail?: readonly BreadcrumbStep[];
  /** More schema.org nodes for the page graph, describing visible content. */
  structuredData?: readonly object[];
}) {
  const { jobs, facts, relatedGroups: groups } = projection.data;
  const sortedJobs = [...jobs].sort(
    (left, right) =>
      left.employer.localeCompare(right.employer) ||
      left.title.localeCompare(right.title),
  );
  // Postings over 180 days old are listed apart, after the fresh ones.
  const fresh = sortedJobs.filter((job) => !job.alwaysHiring);
  const alwaysHiring = sortedJobs.filter((job) => job.alwaysHiring);
  const orderedJobs = [...fresh, ...alwaysHiring];
  const kind = projection.data.collection.kind;
  const scopeFacts =
    kind === "employer"
      ? [
          ["Published locations", facts.locations],
          ["Fields represented", facts.sectors],
        ]
      : kind === "location"
        ? [
            ["Employers hiring", facts.employers],
            ["Full-time", facts.fullTime],
            ["Part-time", facts.partTime],
            ["Fields represented", facts.sectors],
          ]
        : [
            ["Employers hiring", facts.employers],
            ["Published locations", facts.locations],
          ];
  const pageUrl = `${SITE_URL}${canonicalPath}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbList([
        { name: "Buffalo and WNY jobs", url: `${SITE_URL}/jobs` },
        ...trail,
        { name: title, url: pageUrl },
      ]),
      {
        "@type": "ItemList",
        name: title,
        description,
        url: pageUrl,
        numberOfItems: orderedJobs.length,
        about: organization
          ? { "@id": organizationEntityId(organization.slug) }
          : undefined,
        dateModified: facts.latestCheck,
        itemListElement: orderedJobs
          .slice(0, ITEM_LIST_ENTRIES)
          .map((job, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${job.title} at ${job.employer}`,
            url: `${SITE_URL}${job.detailPath}`,
          })),
      },
      ...extraStructuredData,
    ],
  };
  const summary = [
    counted(jobs.length, "current opening"),
    kind === "employer" ? null : counted(facts.employers, "employer"),
    `${facts.listingsWithPay.toLocaleString("en-US")} with pay`,
    facts.latestCheck
      ? `checked ${formatBuffaloDate(facts.latestCheck)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <IndexPage
      crumbs={[
        { label: "Jobs", href: "/jobs" },
        ...trail.map((step) => ({
          label: step.name,
          href: step.url.replace(SITE_URL, "") || "/",
        })),
      ]}
      title={title}
      summary={summary}
      photo={photo}
      actions={
        organization ? (
          <Link
            href={`/organizations/${encodeURIComponent(organization.slug)}`}
          >
            About {organization.displayName}
          </Link>
        ) : null
      }
      structuredData={structuredData}
      aside={
        <>
          <p>{description}</p>
          <IndexFacts
            title="What the current sources show"
            facts={[
              ["Current openings", jobs.length],
              ...scopeFacts,
              ["Openings with pay", facts.listingsWithPay],
            ].map(([label, value]) => [
              String(label),
              Number(value).toLocaleString("en-US"),
            ])}
          >
            <p>
              {counted(facts.sources, "credited source")}
              {facts.latestCheck
                ? ` · Most recently checked ${formatBuffaloDate(facts.latestCheck)}`
                : ""}
            </p>
          </IndexFacts>
          {daysListed ? (
            <IndexFacts
              title="How long postings stay up"
              facts={[
                ["Median days listed", daysListed.days.toLocaleString("en-US")],
              ]}
            >
              <p>
                Across {daysListed.postings.toLocaleString("en-US")} postings
                that came down since {formatBuffaloDate(daysListed.since)},
                counted from the day Buffalo Projects first saw each one to the
                day its source stopped listing it. Postings still up, and
                postings already up when we started reading the source, are left
                out.
              </p>
            </IndexFacts>
          ) : null}
          {groups.map((group) => (
            <IndexLinks
              key={group.title}
              title={group.title}
              links={group.links}
            />
          ))}
        </>
      }
      more={
        <>
          {more}
          <IndexNote>
            You apply on the site that posted the job, never here. Check there
            that it is still open.
          </IndexNote>
        </>
      }
    >
      <section aria-label="Current openings" className={styles["openings"]}>
        <JobList
          jobs={fresh}
          label={title}
          moreLinks={kind === "role" ? ROLE_LINKS : MORE_LINKS}
          narrower={groups}
        />
      </section>
      {alwaysHiring.length ? (
        <IndexGroup
          id="always-hiring"
          title="Always hiring"
          count={alwaysHiring.length}
          rows={[]}
        >
          <p className={styles["groupNote"]}>
            The employer posted these more than 180 days ago and still lists
            them. Some roles stay open year-round.
          </p>
          <JobList
            jobs={alwaysHiring}
            label={`${title}: always hiring`}
            fullRows={0}
            moreLinks={kind === "role" ? ROLE_LINKS : ALWAYS_HIRING_LINKS}
            narrower={groups}
          />
        </IndexGroup>
      ) : null}
    </IndexPage>
  );
}
