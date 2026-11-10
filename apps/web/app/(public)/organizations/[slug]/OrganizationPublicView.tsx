import Link from "next/link";
import type { CSSProperties } from "react";

import { LakeContours } from "./LakeContours";
import styles from "./OrganizationRecord.module.css";

import { UnderConstruction } from "@/components/public/UnderConstruction";
import { managedResourceHref } from "@/lib/managedResourceRoutes";
import type { OrganizationBenchmarks } from "@/organizations/benchmarks";
import type { OrganizationChanges } from "@/organizations/changes";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import {
  offeringKindLabels,
  type PublicOrganizationOffering,
} from "@/organizations/offeringContracts";
import { organizationPulse } from "@/organizations/pulse";
import { groupRoles, type RoleGroup } from "@/organizations/roles";
import {
  countLabel,
  eventDateLabel,
  nextOccurrence,
} from "@/organizations/summary";
import { YouAndOrganization } from "@/profile/workspace/YouAndOrganization";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import type { RecordEvent } from "@/record/personPulse";
import { SinceVisit } from "@/record/SinceVisit";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

export interface OrganizationSpaceLink {
  readonly displayName: string;
  readonly href: string;
  readonly placeLabel: string;
  readonly summary: string | null;
}

function dateLabel(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "Date unavailable";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(timestamp));
}

function venueLabel(value: string | null): string | null {
  return value?.replace(/,\s*(USA|United States)$/u, "").trim() || null;
}

function sourceDateLabel(
  status: OrganizationPublicProjectionV1["sources"][number]["status"],
  value: string,
): string {
  return `${status === "connected" ? "Updated" : "Checked"} ${dateLabel(value)}`;
}

interface SourceSite {
  readonly host: string;
  readonly href: string;
  readonly label: string;
}

/** One line per site, however many pages on it were read, newest check first. */
function sourceSites(
  sources: OrganizationPublicProjectionV1["sources"],
): readonly SourceSite[] {
  const byHost = new Map<
    string,
    OrganizationPublicProjectionV1["sources"][number]
  >();
  for (const source of sources) {
    const host = new URL(source.canonicalUrl).hostname.replace(/^www\./u, "");
    const known = byHost.get(host);
    if (
      !known ||
      Date.parse(source.observedAt) > Date.parse(known.observedAt)
    ) {
      byHost.set(host, source);
    }
  }
  return [...byHost]
    .map(([host, source]) => ({
      host,
      href: source.canonicalUrl,
      label: sourceDateLabel(source.status, source.observedAt),
    }))
    .sort((left, right) => left.host.localeCompare(right.host));
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the newest source was last read, and whether that is within a day. */
export function lastChecked(
  sources: OrganizationPublicProjectionV1["sources"],
  now: Date = new Date(),
): { readonly label: string; readonly fresh: boolean } | null {
  const newest = Math.max(
    ...sources
      .filter((source) => source.status !== "failed")
      .map((source) => Date.parse(source.observedAt)),
  );
  if (!Number.isFinite(newest)) {
    return null;
  }
  const at = new Date(newest);
  const label =
    todayIso(at) === todayIso(now)
      ? `today at ${new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          minute: "2-digit",
          timeZone: BUFFALO_TIME_ZONE,
        }).format(at)}`
      : new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          timeZone: BUFFALO_TIME_ZONE,
        }).format(at);
  return { label, fresh: now.getTime() - newest < DAY_MS };
}

/** A count as split-flap tiles; the plain number stays for assistive tech. */
function FlapCount({ value }: { readonly value: number }) {
  const text = value.toLocaleString("en-US");
  return (
    <strong className={styles["flapCount"]}>
      <span className="sr-only">{text}</span>
      <span className={styles["flaps"]} aria-hidden="true">
        {[...text].map((digit, index) => (
          <span
            className={styles["flap"]}
            key={index}
            style={{ "--flap-index": index } as CSSProperties}
          >
            {digit}
          </span>
        ))}
      </span>
    </strong>
  );
}

function ShareBars({
  share,
  othersShare,
}: {
  readonly share: number;
  readonly othersShare: number;
}) {
  return (
    <span className={styles["shareBars"]} aria-hidden="true">
      <span
        className={styles["shareBar"]}
        style={{ "--share": share } as CSSProperties}
      />
      <span
        className={`${styles["shareBar"]} ${styles["shareBarOthers"]}`}
        style={{ "--share": othersShare } as CSSProperties}
      />
    </span>
  );
}

function rowStyle(index: number): CSSProperties {
  return { "--row-index": Math.min(index, 12) } as CSSProperties;
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function BenchmarkSection({
  name,
  benchmarks,
}: {
  readonly name: string;
  readonly benchmarks: OrganizationBenchmarks;
}) {
  const { pay, clashes } = benchmarks;
  if (!pay && !clashes) {
    return null;
  }
  return (
    <section
      className={styles["section"]}
      aria-labelledby="organization-benchmarks"
    >
      <div className={styles["sectionHeader"]}>
        <h2 id="organization-benchmarks" className={styles["sectionHeading"]}>
          How {name} compares
        </h2>
        <p className={styles["sectionIntro"]}>
          Measured against every other organization on Buffalo Projects, from
          current public listings.
        </p>
      </div>
      <dl className={styles["benchmarkList"]}>
        {pay ? (
          <div className={styles["benchmark"]}>
            <dt>Pay listed</dt>
            <dd>
              <strong>{percent(pay.listed / pay.total)}</strong>
              <ShareBars
                share={pay.listed / pay.total}
                othersShare={pay.othersShare}
              />
              <span>
                {pay.listed.toLocaleString("en-US")} of{" "}
                {countLabel(pay.total, "open role")} state pay. Across other
                Buffalo employers, {percent(pay.othersShare)} do.
              </span>
            </dd>
          </div>
        ) : null}
        {clashes ? (
          <div className={styles["benchmark"]}>
            <dt>Shared event nights</dt>
            <dd>
              <strong>{percent(clashes.shared / clashes.total)}</strong>
              <ShareBars
                share={clashes.shared / clashes.total}
                othersShare={clashes.othersShare}
              />
              <span>
                {clashes.shared.toLocaleString("en-US")} of{" "}
                {countLabel(clashes.total, "upcoming in-person night")} overlap
                another host’s event. Across other hosts,{" "}
                {percent(clashes.othersShare)} do.
              </span>
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

const ROLES_SHOWN = 10;

/** Two letters for the page's mark: "Kaleida Health" is KH, "Wegmans" is WE. */
function monogram(name: string): string {
  const words = name.split(/[\s/&-]+/u).filter((word) => /^\p{L}/u.test(word));
  const first = words[0] ?? name;
  return (
    words.length > 1
      ? `${first.slice(0, 1)}${words[1]!.slice(0, 1)}`
      : first.slice(0, 2)
  ).toUpperCase();
}

function placesLabel(group: RoleGroup): string {
  return group.places.length === 1
    ? (group.places[0] ?? "")
    : `${group.places.length} locations`;
}

function RoleRow({
  group,
  newIds,
}: {
  readonly group: RoleGroup;
  readonly newIds: ReadonlySet<string>;
}) {
  const [first, ...rest] = group.jobs;
  if (!first) {
    return null;
  }
  return (
    <li className={styles["roleRow"]}>
      <Link className={styles["relationLink"]} href={first.href}>
        {group.title}
      </Link>
      <div className={styles["roleBody"]}>
        <p className={styles["relationMeta"]}>
          {group.jobs.length > 1
            ? `${group.jobs.length} openings, ${placesLabel(group)}`
            : placesLabel(group)}
          {group.newCount > 0 ? (
            <span className={styles["newTag"]}>
              {" "}
              {group.newCount > 1 ? `${group.newCount} new` : "New"} this week
            </span>
          ) : null}
        </p>
        {rest.length > 0 ? (
          <details className={styles["openings"]}>
            <summary>Show all {group.jobs.length}</summary>
            <ul>
              {group.jobs.map((job) => (
                <li key={`${job.sourceId}:${job.recordId}`}>
                  <Link href={job.href}>{job.locationLabel}</Link>
                  {newIds.has(job.recordId) ? (
                    <span className={styles["newTag"]}> New this week</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </li>
  );
}

function RolesSection({
  organizationName,
  jobs,
  newIds,
  employerJobsHref,
}: {
  readonly organizationName: string;
  readonly jobs: OrganizationPublicProjectionV1["jobs"];
  readonly newIds: ReadonlySet<string>;
  readonly employerJobsHref: string | null;
}) {
  const groups = [...groupRoles(jobs, (job) => newIds.has(job.recordId))].sort(
    (left, right) =>
      Number(right.newCount > 0) - Number(left.newCount > 0) ||
      right.newCount - left.newCount ||
      right.jobs.length - left.jobs.length ||
      left.title.localeCompare(right.title),
  );
  const shown = groups.slice(0, ROLES_SHOWN);
  const rest = groups.slice(ROLES_SHOWN);
  return (
    <section className={styles["section"]} aria-labelledby="organization-jobs">
      <div className={styles["sectionHeader"]}>
        <h2 id="organization-jobs" className={styles["sectionHeading"]}>
          Open roles
        </h2>
        <p className={styles["sectionIntro"]}>
          {countLabel(jobs.length, "role")} across{" "}
          {countLabel(groups.length, "title")}
          {newIds.size > 0
            ? `, ${newIds.size.toLocaleString("en-US")} new this week`
            : ""}
          . Repeated titles are grouped; each opening still links to its own
          posting.
        </p>
        {employerJobsHref ? (
          <Link className={styles["sectionLink"]} href={employerJobsHref}>
            Pay and locations for jobs at {organizationName} →
          </Link>
        ) : null}
      </div>
      <ul className={styles["roleList"]}>
        {shown.map((group) => (
          <RoleRow key={group.title} group={group} newIds={newIds} />
        ))}
      </ul>
      {rest.length > 0 ? (
        <details className={`${styles["details"]} ${styles["moreRoles"]}`}>
          <summary>
            Show the other{" "}
            {countLabel(
              rest.reduce((sum, group) => sum + group.jobs.length, 0),
              "role",
            )}
          </summary>
          <ul className={styles["roleList"]}>
            {rest.map((group) => (
              <RoleRow key={group.title} group={group} newIds={newIds} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function stewardshipHref(
  organization: OrganizationPublicProjectionV1["organization"],
): string {
  return organization.stewardship === "stewarded"
    ? managedResourceHref("organization", organization.id)
    : `/organizations/${encodeURIComponent(organization.slug)}/claim`;
}

function stewardshipLabel(
  organization: OrganizationPublicProjectionV1["organization"],
): string {
  if (organization.stewardship === "unclaimed") {
    return "Request access";
  }
  if (organization.stewardship === "pending") {
    return "Review access request";
  }
  return "Manage this organization";
}

function stewardshipPrompt(
  organization: OrganizationPublicProjectionV1["organization"],
): { readonly heading: string; readonly body: string } {
  if (organization.stewardship === "pending") {
    return {
      heading: "Access requested",
      body: "A request to manage this page is being reviewed.",
    };
  }
  if (organization.stewardship === "stewarded") {
    return {
      heading: "Managed by its team",
      body: `${organization.displayName} keeps this page and its listings up to date.`,
    };
  }
  return {
    heading: `Is this ${organization.displayName}?`,
    body: "Confirm the page, then add what listings can’t say: who you are and what you need help with. Editing is in early access.",
  };
}

/** The single production renderer used by both the public route and draft preview. */
export function OrganizationPublicView({
  projection,
  spaces = [],
  offerings = [],
  benchmarks = null,
  employerJobsHref = null,
  credits = [],
  connectHref = null,
  changes = null,
  newRecordIds = [],
  sinceEvents = [],
  nowMs = Date.now(),
  aroundTheReader = false,
}: {
  /** On the public page only: show a signed-in reader what is between them and this Organization. */
  readonly aroundTheReader?: boolean;
  readonly projection: OrganizationPublicProjectionV1;
  readonly spaces?: readonly OrganizationSpaceLink[];
  readonly offerings?: readonly PublicOrganizationOffering[];
  readonly benchmarks?: OrganizationBenchmarks | null;
  /** The employer job collection covering these roles, when one is published. */
  readonly employerJobsHref?: string | null;
  /** Projects both sides agreed to credit publicly. */
  readonly credits?: readonly PublicEngagementCredit[];
  /** Where a builder connects a project; absent in draft previews. */
  readonly connectHref?: string | null;
  /** Job openings and closings from the committed history; absent in draft previews. */
  readonly changes?: OrganizationChanges | null;
  /** Role record ids first listed in the last week. */
  readonly newRecordIds?: readonly string[];
  /** Dated changes a returning visitor is told about. */
  readonly sinceEvents?: readonly RecordEvent[];
  readonly nowMs?: number;
}) {
  const { organization, jobs, events, sources } = projection;
  const newIds = new Set(newRecordIds);
  const pulse = organizationPulse({
    projection,
    offerings,
    changes,
    pay: benchmarks?.pay ?? null,
    newRoleCount: newIds.size,
    nowMs,
  });
  const officialWebsite =
    organization.canonicalWebsite ??
    organization.authoredLinks.find((link) => link.kind === "website")?.url ??
    null;
  const additionalLinks = organization.authoredLinks.filter(
    (link) => link.url !== officialWebsite,
  );
  const activity = [
    {
      href: "#organization-offerings",
      label: "Offerings",
      count: offerings.length,
    },
    { href: "#organization-jobs", label: "Open roles", count: jobs.length },
    {
      href: "#organization-events",
      label: "Upcoming events",
      count: events.length,
    },
    { href: "#organization-spaces", label: "Spaces", count: spaces.length },
  ].filter((item) => item.count > 0);
  const prompt = stewardshipPrompt(organization);
  const sites = sourceSites(sources);
  const checked = lastChecked(sources);

  return (
    <article className={`${styles["recordPage"]} bp-system`}>
      <div className={styles["constructionFrame"]}>
        <UnderConstruction kind="organization" />
      </div>
      <div className={styles["hero"]}>
        <LakeContours className={styles["heroContours"]} />
        <div className={`${styles["recordFrame"]} ${styles["heroFrame"]}`}>
          <nav className={styles["breadcrumb"]} aria-label="Breadcrumb">
            <Link href="/organizations">Organizations</Link>
            <span aria-hidden="true">/</span>
            <span>{organization.displayName}</span>
          </nav>
          <div className={styles["identityLayout"]}>
            <header className={styles["recordHeader"]}>
              <p className={styles["kind"]}>
                <span className={styles["mark"]} aria-hidden="true">
                  {monogram(organization.displayName)}
                </span>
                Organization
              </p>
              <h1 className={styles["title"]}>{organization.displayName}</h1>
              {organization.authoredDescription?.trim() ? (
                <p className={styles["lede"]}>
                  {organization.authoredDescription.trim()}
                </p>
              ) : null}
              <ul className={styles["pulse"]}>
                {pulse.lines.map((line) => (
                  <li key={line.key}>
                    {line.href ? (
                      <a className={styles["pulseLead"]} href={line.href}>
                        {line.lead}
                      </a>
                    ) : (
                      <strong className={styles["pulseLead"]}>
                        {line.lead}
                      </strong>
                    )}
                    {line.detail ? ` ${line.detail}` : null}
                  </li>
                ))}
              </ul>
              <p className={styles["provenance"]}>
                {checked ? (
                  <span
                    className={styles["liveDot"]}
                    data-fresh={checked.fresh}
                    aria-hidden="true"
                  />
                ) : null}
                {pulse.standsBehind}
                {checked
                  ? ` Read ${checked.label}${checked.fresh ? "" : `, ${pulse.checked?.ago ?? ""}`}.`
                  : ""}
              </p>
              <SinceVisit
                recordKey={`organization:${organization.slug}`}
                events={sinceEvents}
                className={styles["since"]}
                listClassName={styles["sinceList"]}
              />
              {officialWebsite || additionalLinks.length > 0 ? (
                <div className={styles["actions"]}>
                  {officialWebsite ? (
                    <a
                      className={styles["action"]}
                      href={officialWebsite}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Visit the official site ↗
                    </a>
                  ) : null}
                  {additionalLinks.map((link) => (
                    <a
                      className={styles["action"]}
                      href={link.url}
                      key={link.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {link.label} ↗
                    </a>
                  ))}
                </div>
              ) : null}
            </header>
            <aside
              className={styles["participation"]}
              aria-label="Organization actions"
            >
              {activity.length > 0 ? (
                <nav
                  className={styles["activityNav"]}
                  aria-label="On this page"
                >
                  {activity.map((item) => (
                    <a href={item.href} key={item.href}>
                      <span>{item.label}</span>
                      <FlapCount value={item.count} />
                    </a>
                  ))}
                </nav>
              ) : null}
              <div className={styles["representative"]}>
                <h2>{prompt.heading}</h2>
                <p>{prompt.body}</p>
                <Link
                  className={styles["stewardshipLink"]}
                  href={stewardshipHref(organization)}
                >
                  {stewardshipLabel(organization)}{" "}
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </div>
      <div className={styles["recordFrame"]}>
        {aroundTheReader ? (
          <YouAndOrganization
            slug={organization.slug}
            name={organization.displayName}
          />
        ) : null}
        {offerings.length > 0 && (
          <section
            className={styles["section"]}
            aria-labelledby="organization-offerings"
          >
            <div className={styles["sectionHeader"]}>
              <h2
                id="organization-offerings"
                className={styles["sectionHeading"]}
              >
                Offerings
              </h2>
            </div>
            <ul className={styles["relationList"]}>
              {offerings.map((offering) => (
                <li key={offering.id} className={styles["offeringRow"]}>
                  <p className={styles["relationMeta"]}>
                    {offeringKindLabels[offering.kind]}
                    {offering.deadline
                      ? ` · Until ${dateLabel(offering.deadline)}`
                      : ""}
                  </p>
                  <h3>{offering.title}</h3>
                  <p>{offering.description}</p>
                  {offering.audience && (
                    <p className={styles["relationMeta"]}>
                      For: {offering.audience}
                    </p>
                  )}
                  <a
                    className={styles["relationLink"]}
                    href={`/api/organizations/${encodeURIComponent(organization.id)}/offerings/${offering.id}/go`}
                    rel="nofollow"
                  >
                    {offering.action} at {new URL(offering.url).hostname} →
                  </a>
                  {offering.kind === "project" && connectHref ? (
                    <a
                      className={styles["relationLink"]}
                      href={`${connectHref}?offering=${encodeURIComponent(offering.id)}`}
                    >
                      Take this on with a Buffalo Projects project →
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {credits.length > 0 || connectHref ? (
          <section
            className={styles["section"]}
            aria-labelledby="organization-projects"
          >
            <div className={styles["sectionHeader"]}>
              <h2
                id="organization-projects"
                className={styles["sectionHeading"]}
              >
                Projects
              </h2>
            </div>
            {credits.length > 0 ? (
              <ul className={styles["relationList"]}>
                {credits.map((credit) => (
                  <li key={credit.id} className={styles["offeringRow"]}>
                    <p className={styles["relationMeta"]}>
                      {credit.label} {organization.displayName} ·{" "}
                      {dateLabel(credit.creditedAt)}
                    </p>
                    <h3>
                      {credit.projectPath ? (
                        <Link href={credit.projectPath}>
                          {credit.projectTitle}
                        </Link>
                      ) : (
                        credit.projectTitle
                      )}
                    </h3>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles["relationMeta"]}>
                No projects are credited to {organization.displayName} yet.
              </p>
            )}
            {connectHref ? (
              <a className={styles["relationLink"]} href={connectHref}>
                Built something with {organization.displayName}? Connect your
                project →
              </a>
            ) : null}
          </section>
        ) : null}

        {jobs.length > 0 ? (
          <RolesSection
            organizationName={organization.displayName}
            jobs={jobs}
            newIds={newIds}
            employerJobsHref={employerJobsHref}
          />
        ) : null}

        {events.length > 0 ? (
          <section
            className={styles["section"]}
            aria-labelledby="organization-events"
          >
            <div className={styles["sectionHeader"]}>
              <h2 id="organization-events" className={styles["sectionHeading"]}>
                Upcoming events
              </h2>
            </div>
            <ul className={styles["relationList"]}>
              {events.map((event, index) => {
                const venue = venueLabel(event.venueLabel);
                return (
                  <li
                    key={`${event.sourceId}:${event.recordId}`}
                    className={styles["relationRow"]}
                    style={rowStyle(index)}
                  >
                    <Link className={styles["relationLink"]} href={event.href}>
                      {event.name}
                    </Link>
                    <p className={styles["relationMeta"]}>
                      {eventDateLabel(nextOccurrence(event))}
                      {venue ? ` · ${venue}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {spaces.length > 0 ? (
          <section
            className={styles["section"]}
            aria-labelledby="organization-spaces"
          >
            <div className={styles["sectionHeader"]}>
              <h2 id="organization-spaces" className={styles["sectionHeading"]}>
                Spaces
              </h2>
            </div>
            <ul className={styles["relationList"]}>
              {spaces.map((space) => (
                <li key={space.href} className={styles["relationRow"]}>
                  <Link className={styles["relationLink"]} href={space.href}>
                    {space.displayName}
                  </Link>
                  <p className={styles["relationMeta"]}>
                    {space.placeLabel}
                    {space.summary ? ` · ${space.summary}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {benchmarks ? (
          <BenchmarkSection
            name={organization.displayName}
            benchmarks={benchmarks}
          />
        ) : null}

        <footer className={styles["recordFooter"]}>
          <details className={styles["details"]}>
            <summary>Where this comes from</summary>
            <div className={styles["detailsBody"]}>
              <div className={styles["detailsColumn"]}>
                <p className={styles["detailsText"]}>
                  This page is built from {organization.displayName}’s public
                  listings. Each role and event links back to where it was
                  published.
                </p>
                <Link
                  className={styles["correctionLink"]}
                  href={projection.corrections.href}
                >
                  Suggest a correction
                </Link>
              </div>
              {sites.length > 0 ? (
                <div className={styles["detailsColumn"]}>
                  <p className={styles["detailsLabel"]}>Sources</p>
                  <ul className={styles["sourceList"]}>
                    {sites.map((site) => (
                      <li key={site.host}>
                        <a
                          className={styles["sourceLink"]}
                          href={site.href}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {site.host} ↗
                        </a>
                        <span className={styles["sourceMeta"]}>
                          {site.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </details>
        </footer>
      </div>
    </article>
  );
}
