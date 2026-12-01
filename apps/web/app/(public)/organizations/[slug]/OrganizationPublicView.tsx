import Link from "next/link";
import type { CSSProperties } from "react";

import { OrganizationMark } from "../OrganizationMark";
import type { OrganizationPicture } from "../pictures";

import styles from "./OrganizationRecord.module.css";

import { ButtonLink } from "@/components/ui/Button";
import { postedEventId } from "@/events/organizationRecord";
import { InterestControl } from "@/interest/InterestControl";
import { cn } from "@/lib/utils";
import type { OrganizationBenchmarks } from "@/organizations/benchmarks";
import type { OrganizationChanges } from "@/organizations/changes";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import { websiteDomain } from "@/organizations/employerRead";
import {
  offeringKindLabels,
  type PublicOrganizationOffering,
} from "@/organizations/offeringContracts";
import {
  undatedOpenRoles,
  type OpenRolesRead,
} from "@/organizations/openRolesRead";
import { organizationPulse } from "@/organizations/pulse";
import {
  countLabel,
  eventDateLabel,
  nextOccurrence,
} from "@/organizations/summary";
import { OpenRoles } from "@/organizations/ui/OpenRoles";
import { StewardshipPrompt } from "@/organizations/ui/StewardshipPrompt";
import { ClaimPrompt } from "@/profile/OrganizationClaim";
import { TeamCredits } from "@/profile/OrganizationCredits";
import {
  OrganizationTeamProvider,
  TeamAbout,
  TeamEvents,
  TeamRoles,
  TeamSide,
} from "@/profile/OrganizationTeam";
import { YouAndOrganization } from "@/profile/YouAndOrganization";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { SinceVisit } from "@/record/SinceVisit";
import type { RecordEvent } from "@/record/visitMemory";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

/** There is no corrections API: a correction is an email to us. */
const CORRECTIONS_EMAIL = "hi@buffaloprojects.com";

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

/** "ub.edu" from a source address, or null when it isn't one. */
function sourceHost(url: string | null): string | null {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return null;
  }
}

/**
 * "Nov", "19" and "Thursday" for an event's day tile and line, read without a
 * zone shift, so the date is said once.
 */
export function calendarTile(date: string | undefined): {
  readonly month: string;
  readonly day: string;
  readonly weekday: string;
} {
  const at = date ? Date.parse(`${date}T12:00:00Z`) : Number.NaN;
  if (!Number.isFinite(at)) {
    return { month: "", day: "TBA", weekday: "Date to be announced" };
  }
  const when = new Date(at);
  return {
    month: when.toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    }),
    day: String(when.getUTCDate()),
    weekday: when.toLocaleDateString("en-US", {
      weekday: "long",
      timeZone: "UTC",
    }),
  };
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
        className={cn(styles["shareBar"], styles["shareBarOthers"])}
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

/** An event elsewhere in Buffalo, for a page with little of its own. */
export interface AlsoComing {
  readonly name: string;
  readonly host: string;
  /** YYYY-MM-DD. */
  readonly date: string;
  readonly venue: string | null;
  readonly href: string;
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
  openRoles = null,
  sinceEvents = [],
  eventRecord = null,
  nowMs = Date.now(),
  aroundTheReader = false,
  alsoComing = [],
  picture = null,
}: {
  /** The organization's own mark, when we hold one. */
  readonly picture?: OrganizationPicture | null;
  /** Events elsewhere in Buffalo, shown when this page has little of its own. */
  readonly alsoComing?: readonly AlsoComing[];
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
  /** The open roles with their ages and the employer's answers; absent in draft previews. */
  readonly openRoles?: OpenRolesRead | null;
  /** Dated changes a returning visitor is told about. */
  readonly sinceEvents?: readonly RecordEvent[];
  /** Past events on record for this host, from observed listings only. */
  readonly eventRecord?: string | null;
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
  let nextEvent: (typeof events)[number] | null = null;
  let nextDate = "";
  for (const event of events) {
    const date = nextOccurrence(event) ?? "";
    if (nextEvent === null || date.localeCompare(nextDate) < 0) {
      nextEvent = event;
      nextDate = date;
    }
  }
  const primary =
    jobs.length > 0
      ? { href: "#organization-jobs", label: "See open roles" }
      : nextEvent
        ? { href: nextEvent.href, label: "See the next event" }
        : null;
  const sites = sourceSites(sources);
  const checked = lastChecked(sources);
  const rolesRead = openRoles ?? undatedOpenRoles(projection);
  const datedEvents = [...events]
    .map((event) => ({ event, date: nextOccurrence(event) }))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const lede = organization.authoredDescription?.trim() ? (
    <p className={styles["lede"]}>{organization.authoredDescription.trim()}</p>
  ) : null;

  const page = (
    <article className={cn(styles["recordPage"], "bp-system")}>
      <div className={styles["hero"]}>
        <div className={cn(styles["recordFrame"], styles["heroFrame"])}>
          <nav className={styles["breadcrumb"]} aria-label="Breadcrumb">
            <Link href="/organizations">Organizations</Link>
            <span aria-hidden="true">/</span>
            <span>{organization.displayName}</span>
          </nav>
          <div className={styles["identityLayout"]}>
            <header className={styles["recordHeader"]}>
              <p className={styles["kind"]}>
                <OrganizationMark
                  name={organization.displayName}
                  picture={picture}
                  size="page"
                />
                Organization
              </p>
              <h1 className={styles["title"]}>{organization.displayName}</h1>
              <TeamAbout>{lede}</TeamAbout>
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
            </header>
            <aside
              className={styles["participation"]}
              aria-label={`What you can do with ${organization.displayName}`}
            >
              {primary ? (
                <ButtonLink
                  className={styles["primary"]}
                  render={<Link href={primary.href} />}
                >
                  {primary.label}
                </ButtonLink>
              ) : null}
              <div className={styles["quietActions"]}>
                <InterestControl
                  target={{
                    kind: "organization",
                    id: organization.id,
                    organizationId: organization.id,
                  }}
                  label={organization.displayName}
                  href={`/organizations/${encodeURIComponent(organization.slug)}`}
                  choices={[
                    { level: "follow", label: "Follow", pressed: "Following" },
                  ]}
                />
                {officialWebsite ? (
                  <a
                    className={styles["action"]}
                    href={officialWebsite}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Their website <span aria-hidden="true">↗</span>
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
                    {link.label} <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
              <TeamSide
                fallback={
                  // A page nobody keeps is claimed right here; a kept page
                  // tells visitors who keeps it.
                  aroundTheReader &&
                  (organization.stewardship === "unclaimed" ||
                    organization.stewardship === "pending") ? (
                    <ClaimPrompt
                      organizationId={organization.id}
                      slug={organization.slug}
                      name={organization.displayName}
                      domain={websiteDomain(organization.canonicalWebsite)}
                      listings={jobs.length + events.length}
                    />
                  ) : (
                    <div className={styles["representative"]}>
                      <StewardshipPrompt
                        slug={organization.slug}
                        name={organization.displayName}
                        stewardship={organization.stewardship}
                        classNames={{ link: styles["stewardshipLink"] ?? "" }}
                      />
                    </div>
                  )
                }
              />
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
                What {organization.displayName} offers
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
                  {offering.url ? (
                    <a
                      className={styles["relationLink"]}
                      href={`/api/organizations/${encodeURIComponent(organization.id)}/offerings/${offering.id}/go`}
                      rel="nofollow"
                    >
                      {offering.action} at {new URL(offering.url).hostname} →
                    </a>
                  ) : (
                    <a
                      className={styles["relationLink"]}
                      href={`/events/${postedEventId(offering.id)}`}
                    >
                      Take a spot on its page →
                    </a>
                  )}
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

        {credits.length > 0 ? (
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
                    <h3>
                      {credit.projectPath ? (
                        <Link href={credit.projectPath}>
                          {credit.projectTitle}
                        </Link>
                      ) : (
                        credit.projectTitle
                      )}
                    </h3>
                    {/* One statement, two signers: who said it, who confirmed it. */}
                    <p className={styles["relationMeta"]}>
                      {credit.label} {organization.displayName}
                      {credit.builderName
                        ? ` · Said by ${credit.builderName}`
                        : ""}{" "}
                      ·{" "}
                      <span className={styles["confirmedBy"]}>
                        Confirmed by {organization.displayName}
                      </span>{" "}
                      · {dateLabel(credit.creditedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
            {connectHref ? (
              <a className={styles["relationLink"]} href={connectHref}>
                Built something with {organization.displayName}? Connect your
                project →
              </a>
            ) : null}
          </section>
        ) : null}

        <TeamRoles roles={rolesRead.roles}>
          {jobs.length > 0 ? (
            <OpenRoles read={rolesRead} moreHref={employerJobsHref} />
          ) : null}
        </TeamRoles>

        <TeamCredits />

        <TeamEvents
          events={datedEvents.map(({ event, date }) => ({
            id: event.recordId,
            name: event.name,
            href: event.href,
            when: date ? eventDateLabel(date) : "Date to be announced",
            where: venueLabel(event.venueLabel) ?? "",
          }))}
        >
          {events.length > 0 ? (
            <section
              className={styles["section"]}
              aria-labelledby="organization-events"
            >
              <div className={styles["sectionHeader"]}>
                <h2
                  id="organization-events"
                  className={styles["sectionHeading"]}
                >
                  Upcoming events
                </h2>
                {eventRecord ? (
                  <p className={styles["sectionIntro"]}>{eventRecord}</p>
                ) : null}
              </div>
              <ul className={styles["eventPlates"]}>
                {datedEvents.map(({ event, date }, index) => {
                  const venue = venueLabel(event.venueLabel);
                  const host = sourceHost(event.sourceUrl);
                  const day = calendarTile(date);
                  return (
                    <li
                      key={`${event.sourceId}:${event.recordId}`}
                      className={styles["eventPlate"]}
                      style={rowStyle(index)}
                    >
                      <span className={styles["dayTile"]} aria-hidden="true">
                        <span>{day.month}</span>
                        <strong>{day.day}</strong>
                      </span>
                      <div className={styles["eventBody"]}>
                        <Link className={styles["eventName"]} href={event.href}>
                          {event.name}
                        </Link>
                        <p className={styles["relationMeta"]}>
                          {day.weekday}
                          {venue ? ` · ${venue}` : ""}
                        </p>
                        {host && event.sourceUrl ? (
                          <a
                            className={styles["sourceOut"]}
                            href={event.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Listed on {host} <span aria-hidden="true">↗</span>
                          </a>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </TeamEvents>

        {spaces.length > 0 ? (
          <section
            className={styles["section"]}
            aria-labelledby="organization-spaces"
          >
            <div className={styles["sectionHeader"]}>
              <h2 id="organization-spaces" className={styles["sectionHeading"]}>
                Where to find {organization.displayName}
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

        {alsoComing.length > 0 ? (
          <section
            className={cn(styles["section"], styles["also"])}
            aria-labelledby="organization-also"
          >
            <div className={styles["sectionHeader"]}>
              <h2 id="organization-also" className={styles["sectionHeading"]}>
                Also coming up in Buffalo
              </h2>
              <p className={styles["sectionIntro"]}>
                Events from other hosts this month, soonest first.
              </p>
            </div>
            <ul className={styles["alsoList"]}>
              {alsoComing.map((event, index) => (
                <li
                  key={event.href}
                  className={styles["relationRow"]}
                  style={rowStyle(index)}
                >
                  <Link className={styles["relationLink"]} href={event.href}>
                    {event.name}
                  </Link>
                  <p className={styles["relationMeta"]}>
                    {eventDateLabel(event.date)} · {event.host}
                    {event.venue
                      ? ` · ${venueLabel(event.venue) ?? event.venue}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
            <Link className={styles["sectionLink"]} href="/events">
              Everything coming up in Buffalo →
            </Link>
          </section>
        ) : null}

        <section
          id="corrections"
          className={styles["section"]}
          aria-labelledby="organization-corrections"
        >
          <div className={styles["sectionHeader"]}>
            <h2
              id="organization-corrections"
              className={styles["sectionHeading"]}
            >
              Something wrong?
            </h2>
            <p className={styles["detailsText"]}>
              Roles and events come from the sites that posted them. Send what’s
              wrong and a link that shows it right; we fix it and keep the
              credit with that source. We reply from {CORRECTIONS_EMAIL}.
            </p>
            <a
              className={styles["correctionLink"]}
              href={`mailto:${CORRECTIONS_EMAIL}?subject=${encodeURIComponent(
                `Correction for ${organization.displayName} on Buffalo Projects`,
              )}`}
            >
              Email a correction
            </a>
            {organization.stewardship === "unclaimed" ||
            organization.stewardship === "pending" ? (
              <>
                {" "}
                <Link className={styles["correctionLink"]} href="#claim">
                  Work here? Claim this page and fix it yourself
                </Link>
              </>
            ) : null}
          </div>
        </section>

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
                {connectHref && credits.length === 0 ? (
                  <Link className={styles["correctionLink"]} href={connectHref}>
                    Built something with {organization.displayName}? Connect
                    your project
                  </Link>
                ) : null}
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

  // Only the live page asks whether the reader works on it; a draft preview
  // is what visitors see.
  return aroundTheReader ? (
    <OrganizationTeamProvider
      organizationId={organization.id}
      organizationName={organization.displayName}
    >
      {page}
    </OrganizationTeamProvider>
  ) : (
    page
  );
}
