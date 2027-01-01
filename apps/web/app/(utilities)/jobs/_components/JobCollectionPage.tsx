import type { ReactNode } from "react";

import { toOrganizationPages } from "../_lib/collections";

import styles from "./JobCollectionPage.module.css";
import { JOB_SHOWS, jobShowTags } from "./jobShows";
import { LinkFold } from "./LinkFold";
import { peekJob } from "./peekJob";
import { ShowMore } from "./ShowMore";

import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridActions,
  type GridBulkActions,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import {
  type IndexFilter,
  IndexLinks,
  IndexNote,
  IndexPage,
  type IndexJump,
} from "@/components/patterns/IndexPage";
import { Freshness } from "@/components/ui/Freshness";
import { Mark } from "@/components/ui/Mark";
import type { DaysListed } from "@/jobs/history/listingTenure";
import { HowLongListed } from "@/jobs/HowLongListed";
import { type JobsShow, shownAt } from "@/jobs/jobsAddress";
import { shortPay } from "@/jobs/shortPay";
import { counted } from "@/lib/counted";
import { type BreadcrumbStep, breadcrumbList } from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { STALE_AFTER_HOURS } from "@/ops/dataFreshness";
import { organizationMark } from "@/organizations/marks";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import {
  jobCollectionFacts,
  type JobCollectionProjection,
} from "@/queries/jobCollections";
import {
  groupRoles,
  placeCount,
  spreadEmployers,
  roleTitle,
  type RequisitionGroup,
} from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";
import { HOUR_MS } from "@/time/duration";

/**
 * Stale when the latest run could not confirm the job at its source and the
 * last check that did is older than the refresh is allowed to be
 * (`STALE_AFTER_HOURS`). One missed read inside that window is not a mark
 * against the job, so its row says nothing.
 */
export function isStale(
  job: Pick<BuffaloNowJob, "sourceConfirmation">,
  now = Date.now(),
): boolean {
  const confirmation = job.sourceConfirmation;
  return (
    confirmation !== undefined &&
    confirmation !== null &&
    confirmation.state !== "current" &&
    now - Date.parse(confirmation.at) > STALE_AFTER_HOURS * HOUR_MS
  );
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
    <span>{shortPay(job.pay)}</span>
  ) : (
    <span className={styles["unstated"]}>No pay listed</span>
  );
}

/**
 * When it was posted, or that it is always hiring (up more than 180 days,
 * where a date a year old would read as a mistake). A row marks only the
 * exception: a job we haven't been able to confirm lately.
 */
function Posted({ job }: { job: BuffaloNowJob }) {
  const confirmation = job.sourceConfirmation;
  const posted = job.alwaysHiring ? "Always hiring" : shortDate(job.postedAt);
  if (!confirmation || !isStale(job)) {
    return <>{posted}</>;
  }
  return (
    <span className={styles["confirmed"]}>
      <Freshness
        state="stale"
        size="sm"
        label={`Last confirmed ${formatBuffaloDate(confirmation.at, { year: undefined })}`}
      />
      {posted}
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

/** An employer or a town: cut short on a phone, so the date keeps its line. */
function Named({ children }: { children: string }) {
  return <span className={styles["named"]}>{children}</span>;
}

/** One opening: the role opens its page; Apply goes straight to the source. */
function jobRow(job: BuffaloNowJob): GridRow<JobColumn> {
  return {
    id: job.detailPath,
    label: `${job.title} at ${job.employer}`,
    title: job.title,
    href: job.detailPath,
    cells: {
      role: (
        <span className={styles["role"]}>
          <Link href={job.detailPath}>{job.title}</Link>
        </span>
      ),
      employer: <Named>{job.employer}</Named>,
      where: <Named>{job.city ?? job.location ?? "—"}</Named>,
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
      employer: <Named>{first.employer}</Named>,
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
  const pays = new Set(posted.map((job) => shortPay(job.pay!)));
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
      employer: <Named>{first.employer}</Named>,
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
      ? { tags: `new ${tags}`.trim(), "first-seen": String(seen) }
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

// A list opens with PAGE_ROWS rows and "Show more" asks the server for the
// rest, PAGE_ROWS at a time. Next sends the rendered tree twice (HTML plus the
// RSC payload), so Buffalo's town page, listing every opening, ran past a
// megabyte and Google left the large hubs unindexed. For the same reason a
// long list starts over at the top after PAGES_TOGETHER pages.
export const PAGE_ROWS = 40;
const PAGES_TOGETHER = 5;
// The openings after the first page also stand as plain links, folded closed,
// so a hub still links them for a search engine that never presses Show more.
const MORE_LINKS = 100;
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

/** The one order every jobs list keeps: newest first, then the postings up
 * more than 180 days. */
export function listOrder(left: BuffaloNowJob, right: BuffaloNowJob): number {
  return (
    Number(Boolean(left.alwaysHiring)) - Number(Boolean(right.alwaysHiring)) ||
    newestFirst(left, right)
  );
}

function openingsIn(
  groups: readonly RequisitionGroup<BuffaloNowJob>[],
): number {
  return groups.reduce((sum, group) => sum + group.jobs.length, 0);
}

/**
 * Openings in the order given, one row a role, `page` pages down. Every jobs
 * list on the site is this one, so a row reads the same wherever it stands.
 */
export function JobList({
  jobs,
  label,
  path,
  page = 1,
  moreLinks = MORE_LINKS,
  firstSeen,
}: {
  jobs: readonly BuffaloNowJob[];
  label: string;
  /** This list's own address, with its search or chip: later pages add `page`. */
  path: string;
  /** How far down the reader has asked to go; past the end is the last page. */
  page?: number;
  moreLinks?: number;
  /** When each opening new this week was first seen, in ms, by job id. */
  firstSeen?: ReadonlyMap<string, number>;
}) {
  const groups = spreadEmployers(groupRoles(jobs));
  const pages = Math.max(1, Math.ceil(groups.length / PAGE_ROWS));
  const current = Math.min(page, pages);
  const skippedPages =
    Math.floor((current - 1) / PAGES_TOGETHER) * PAGES_TOGETHER;
  const start = skippedPages * PAGE_ROWS;
  const end = current * PAGE_ROWS;
  const shown = groups.slice(start, end);
  const rest = groups.slice(end);
  const before = openingsIn(groups.slice(0, start));
  const pageHref = (number: number) =>
    number === 1
      ? path
      : `${path}${path.includes("?") ? "&" : "?"}page=${number}`;
  const startsOver = current % PAGES_TOGETHER === 0;
  const linked =
    current === 1
      ? rest.flatMap((group) => group.jobs).slice(0, moreLinks)
      : [];
  return (
    <div className={styles["jobList"]}>
      {skippedPages ? (
        <ShowMore
          href={pageHref(skippedPages)}
          label="Earlier in this list"
          inPlace={false}
        />
      ) : null}
      {shown.length ? (
        <Grid
          label={label}
          columns={JOB_COLUMNS}
          rows={shown.map((group) =>
            marked(roleRow(group), group.jobs, firstSeen),
          )}
          bulk={BULK}
          peek={peekJob}
          actionsOnPhone={false}
          summary={`${(before + 1).toLocaleString("en-US")}–${(before + openingsIn(shown)).toLocaleString("en-US")} of ${counted(jobs.length, "opening")}`}
        />
      ) : null}
      {rest.length ? (
        <ShowMore
          href={pageHref(current + 1)}
          label={startsOver ? "Next page" : "Show more"}
          inPlace={!startsOver}
        />
      ) : null}
      <LinkFold
        title="More openings, as links"
        links={linked.map((job) => ({
          href: job.detailPath,
          label: `${job.title}, ${job.employer}`,
        }))}
      />
    </div>
  );
}

/**
 * The chips above a collection, the same ones as on /jobs. One that would
 * list nothing, or everything, is left out unless it is the one on.
 */
function collectionChips(
  jobs: readonly BuffaloNowJob[],
  path: string,
  show: JobsShow | null,
): readonly IndexFilter[] {
  const chips = JOB_SHOWS.map(([key, label, matches]) => ({
    href: shownAt(path, key),
    label,
    count: jobs.filter(matches).length,
    tag: key,
  })).filter(
    ({ tag, count }) => tag === show || (count > 0 && count < jobs.length),
  );
  return chips.length
    ? [{ href: path, label: "All", count: jobs.length }, ...chips]
    : [];
}

export function JobCollectionPage({
  title,
  description,
  projection,
  canonicalPath,
  daysListed = null,
  more = null,
  jump = [],
  photo = null,
  trail = [],
  structuredData: extraStructuredData = [],
  page = 1,
  show = null,
}: {
  title: string;
  /** What the list holds, in a sentence; a later page leaves it out. */
  description?: string;
  projection: JobCollectionProjection;
  canonicalPath: string;
  /** How long these closed postings stayed listed; null hides it. */
  daysListed?: DaysListed | null;
  /** Answers, link lists and findings after the openings. */
  more?: ReactNode;
  /** Sections below the openings a person can jump to. */
  jump?: readonly IndexJump[];
  /** The place's photo under the heading, on a town's pages. */
  photo?: ReactNode;
  /** Breadcrumb steps between "/jobs" and this page. */
  trail?: readonly BreadcrumbStep[];
  /** More schema.org nodes for the page graph, describing visible content. */
  structuredData?: readonly object[];
  /** How far down the list the reader has asked to go. */
  page?: number;
  /** The chip that is on, when the reader narrowed the list. */
  show?: JobsShow | null;
}) {
  const { jobs: all, relatedGroups: groups } = projection.data;
  const chip = JOB_SHOWS.find(([key]) => key === show);
  const shown = chip ? chip[0] : null;
  const jobs = chip ? all.filter(chip[2]) : all;
  const facts = chip ? jobCollectionFacts(jobs) : projection.data.facts;
  const orderedJobs = [...jobs].sort(listOrder);
  const kind = projection.data.collection.kind;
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
      jump={jump}
      filters={collectionChips(all, canonicalPath, shown)}
      filtersLabel="Show"
      currentFilter={shownAt(canonicalPath, shown)}
      structuredData={structuredData}
      more={
        <>
          {more}
          {groups.map((group) => (
            <IndexLinks
              key={group.title}
              title={group.title}
              links={toOrganizationPages(group.links, all)}
            />
          ))}
          {daysListed ? <HowLongListed daysListed={daysListed} /> : null}
          <IndexNote>
            {description ? `${description} ` : ""}You apply on the site that
            posted the job, never here. Check there that it is still open.
          </IndexNote>
        </>
      }
    >
      <section
        id="openings"
        aria-label="Current openings"
        className={styles["openings"]}
      >
        {jobs.length ? (
          <JobList
            jobs={orderedJobs}
            label={title}
            path={shownAt(canonicalPath, shown)}
            page={page}
            moreLinks={kind === "role" ? ROLE_LINKS : MORE_LINKS}
          />
        ) : (
          <p role="status">
            None open right now.{" "}
            <Link href={canonicalPath}>See all {all.length}</Link>
          </p>
        )}
      </section>
    </IndexPage>
  );
}
