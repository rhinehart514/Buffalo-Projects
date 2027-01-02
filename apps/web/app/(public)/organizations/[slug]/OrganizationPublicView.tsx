import type { CSSProperties, ReactNode } from "react";

import { EventMonths } from "./EventMonths";
import styles from "./OrganizationRecord.module.css";

import { Link } from "@/components/common/Link";
import { DetailPage, DetailSection } from "@/components/patterns/Detail";
import type { PageFigure } from "@/components/patterns/PageHead";
import { ButtonLink } from "@/components/ui/Button";
import { CoverImage } from "@/components/ui/CoverImage";
import { Mark } from "@/components/ui/Mark";
import type { EventMonth } from "@/events/hostHistory";
import { postedEventId } from "@/events/organizationRecord";
import { InterestControl } from "@/interest/InterestControl";
import { postedJobPath } from "@/jobs/jobSlugs";
import { displayHost } from "@/lib/displayHost";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import {
  offeringKindLabels,
  type PublicOrganizationOffering,
} from "@/organizationRecord/offeringContracts";
import type { OrganizationBenchmarks } from "@/organizations/benchmarks";
import type { OrganizationChanges } from "@/organizations/changes";
import { instantClaimDomain, isClaimable } from "@/organizations/claimRules";
import { eventShows, laterDates } from "@/organizations/eventShows";
import { organizationMark } from "@/organizations/marks";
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
import { placePhoto, type PlacePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { ClaimPrompt } from "@/profile/OrganizationClaim";
import {
  OrganizationTeamProvider,
  TeamAbout,
  TeamEvents,
  TeamRoles,
  TeamSide,
} from "@/profile/OrganizationTeam";
import { YouAndOrganization } from "@/profile/YouAndOrganization";
import { SinceVisit } from "@/record/SinceVisit";
import type { RecordEvent } from "@/record/visitMemory";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

function dateLabel(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "Date unavailable";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: BUFFALO_TIME_ZONE,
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

/**
 * The one site every event is listed on, so the page says it once; null when
 * they come from more than one, or one has no source of its own.
 */
function oneEventSite(
  events: OrganizationPublicProjectionV1["events"],
  sources: OrganizationPublicProjectionV1["sources"],
): { readonly host: string; readonly href: string } | null {
  const hosts = new Set(events.map((event) => displayHost(event.sourceUrl)));
  const [host] = hosts;
  if (hosts.size !== 1 || !host) {
    return null;
  }
  const first = events[0]?.sourceUrl;
  if (!first) {
    return null;
  }
  // One event links to its own listing; several link to the page we read
  // them from on that site.
  const eventSources = new Set(events.map((event) => event.sourceId));
  const read = sources.find(
    (source) =>
      eventSources.has(source.sourceId) &&
      displayHost(source.canonicalUrl) === host,
  )?.canonicalUrl;
  return {
    host,
    href: events.length === 1 ? first : (read ?? new URL(first).origin),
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
  const { clashes } = benchmarks;
  if (!clashes) {
    return null;
  }
  return (
    <DetailSection id="organization-benchmarks" title={`How ${name} compares`}>
      <p className={styles["sectionIntro"]}>
        Measured against every other organization on Buffalo Projects, from
        current public listings.
      </p>
      <dl className={styles["benchmarkList"]}>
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
      </dl>
    </DetailSection>
  );
}

/**
 * The photo of a town its own roles and events are listed in: the first
 * listed place we hold a photo for, in colour. Never a guess at where it is
 * based; none when no listed place has one.
 */
export function organizationTownPhoto(
  observedLocations: readonly string[],
): PlacePhoto | null {
  for (const label of observedLocations) {
    for (const place of label.split(";")) {
      const town = place.split(",")[0]?.trim() ?? "";
      const slug = town
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, "-")
        .replace(/^-|-$/gu, "");
      const photo = slug ? placePhoto(slug) : null;
      if (photo) {
        return photo;
      }
    }
  }
  return null;
}

/**
 * Two numbers beside its name, from its own listings today: open roles, and
 * how many of them were first listed this week. None for an organization with
 * no open roles.
 */
export function organizationFigures({
  openRoles,
  newThisWeek,
}: {
  readonly openRoles: number;
  readonly newThisWeek: number;
}): PageFigure[] {
  if (openRoles === 0) {
    return [];
  }
  return [
    { value: openRoles.toLocaleString("en-US"), label: "open roles" },
    { value: newThisWeek.toLocaleString("en-US"), label: "new this week" },
  ];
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

/** A funding program this Organization runs, said in one row. */
export interface RunsFunding {
  readonly id: string;
  readonly name: string;
  /** Our page for it, which keeps every quote and the official link. */
  readonly href: string;
  /** "Grant", "Loan", "Accelerator". */
  readonly kind: string;
  /** "Apply by Dec 15", "Rolling", "Opens Jan 15". */
  readonly when: string;
  /** What it awards, in our restatement of its quote; null when unstated. */
  readonly award: string | null;
}

/** The single production renderer used by both the public route and draft preview. */
export function OrganizationPublicView({
  projection,
  offerings = [],
  benchmarks = null,
  employerJobsHref = null,
  changes = null,
  newRecordIds = [],
  openRoles = null,
  sinceEvents = [],
  eventRecord = null,
  eventMonths = [],
  eventCovers = {},
  nowMs = Date.now(),
  aroundTheReader = false,
  alsoComing = [],
  funding = [],
  work = null,
  seriesHrefs = {},
  children = null,
}: {
  /** What it hires for and pays, above its openings. */
  readonly work?: ReactNode;
  /** The page with every date of a repeated event, by each date's record id. */
  readonly seriesHrefs?: Readonly<Record<string, string>>;
  /** Funding programs it runs, matched by its own website; open ones only. */
  readonly funding?: readonly RunsFunding[];
  /** More of this page, after its own sections. */
  readonly children?: ReactNode;
  /** Events elsewhere in Buffalo, shown when this page has little of its own. */
  readonly alsoComing?: readonly AlsoComing[];
  /** On the public page only: show a signed-in reader what is between them and this Organization. */
  readonly aroundTheReader?: boolean;
  readonly projection: OrganizationPublicProjectionV1;
  readonly offerings?: readonly PublicOrganizationOffering[];
  readonly benchmarks?: OrganizationBenchmarks | null;
  /** The employer job collection covering these roles, when one is published. */
  readonly employerJobsHref?: string | null;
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
  /** The same record by month, for the strip above the events. */
  readonly eventMonths?: readonly EventMonth[];
  /** Each event's own cover by its record id; absent shows the host's letter. */
  readonly eventCovers?: Readonly<Record<string, string | null>>;
  readonly nowMs?: number;
}) {
  const { organization, jobs, events, sources } = projection;
  const newIds = new Set(newRecordIds);
  const pulse = organizationPulse({
    projection,
    offerings,
    changes,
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
  // A posted job is read once, among the roles, with its pay and its page.
  const listedRoles = new Set(rolesRead.roles.map((role) => role.href));
  const shownOfferings = offerings.filter(
    (offering) =>
      offering.kind !== "job" ||
      !listedRoles.has(postedJobPath(organization, offering)),
  );
  const datedEvents = [...events]
    .map((event) => ({ event, date: nextOccurrence(event) }))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const eventSite = oneEventSite(events, sources);
  const townPhoto = organizationTownPhoto(projection.observedLocations);
  const mark = (
    <Mark
      name={organization.displayName}
      src={
        organizationMark(organization.displayName, organization.aliases)?.src
      }
      size="lg"
    />
  );
  const lede = organization.authoredDescription?.trim() ? (
    <p className={styles["lede"]}>{organization.authoredDescription.trim()}</p>
  ) : null;

  // A page nobody keeps is claimed right here; a kept page tells visitors
  // who keeps it. That is all the rail holds: the moves sit under the name.
  const claimable = aroundTheReader && isClaimable(organization);
  const side = (
    <TeamSide
      fallback={
        claimable ? (
          <ClaimPrompt
            organizationId={organization.id}
            slug={organization.slug}
            name={organization.displayName}
            domain={instantClaimDomain(organization.canonicalWebsite)}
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
  );

  // One blue move, then the quiet ones, in one row under what is open.
  const moves = (
    <div
      className={styles["moves"]}
      role="group"
      aria-label={`What you can do with ${organization.displayName}`}
    >
      {primary ? (
        <ButtonLink render={<Link href={primary.href} />}>
          {primary.label}
        </ButtonLink>
      ) : null}
      <InterestControl
        target={{
          kind: "organization",
          id: organization.id,
          organizationId: organization.id,
        }}
        label={organization.displayName}
        href={organizationPath(organization.slug)}
        choices={[{ level: "follow", label: "Follow", pressed: "Following" }]}
      />
      {/* An employer starts here: claim the page, then post a job on it. */}
      {claimable ? (
        <Link
          className={styles["outLink"]}
          href={`${organizationPath(organization.slug)}/claim`}
        >
          Is this yours?
        </Link>
      ) : null}
      {officialWebsite ? (
        <a
          className={styles["outLink"]}
          href={officialWebsite}
          target="_blank"
          rel="noreferrer"
        >
          Website <span aria-hidden="true">↗</span>
        </a>
      ) : null}
      {additionalLinks.map((link) => (
        <a
          className={styles["outLink"]}
          href={link.url}
          key={link.url}
          target="_blank"
          rel="noreferrer"
        >
          {link.label} <span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );

  const page = (
    <DetailPage
      trail={[
        { label: "Organizations", href: "/organizations" },
        { label: organization.displayName },
      ]}
      side={side}
      head={{
        title: organization.displayName,
        figures: organizationFigures({
          openRoles: jobs.length,
          newThisWeek: jobs.filter((job) => newIds.has(job.recordId)).length,
        }),
        more: (
          <>
            <TeamAbout>{lede}</TeamAbout>
            <ul className={styles["pulse"]}>
              {pulse.lines.map((line) => (
                <li key={line.key}>
                  {line.href ? (
                    <a className={styles["pulseLead"]} href={line.href}>
                      {line.lead}
                    </a>
                  ) : (
                    <strong className={styles["pulseLead"]}>{line.lead}</strong>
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
              {/* The claim beside the name already says nobody confirmed it. */}
              {claimable ? "Built from public listings." : pulse.standsBehind}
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
            {moves}
          </>
        ),
      }}
    >
      {townPhoto ? null : <p className={styles["kind"]}>{mark}</p>}

      {aroundTheReader ? (
        <YouAndOrganization
          slug={organization.slug}
          name={organization.displayName}
        />
      ) : null}
      {shownOfferings.length > 0 && (
        <DetailSection id="organization-offerings" title="Offerings">
          <ul className={styles["relationList"]}>
            {shownOfferings.map((offering) => (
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
                    href={
                      offering.kind === "job"
                        ? postedJobPath(organization, offering)
                        : eventPath(postedEventId(offering.id))
                    }
                  >
                    {offering.kind === "job"
                      ? "See how to apply →"
                      : "Open its page →"}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </DetailSection>
      )}

      {work}

      <TeamRoles roles={rolesRead.roles}>
        {jobs.length > 0 ? (
          <OpenRoles read={rolesRead} moreHref={employerJobsHref} />
        ) : null}
      </TeamRoles>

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
          <DetailSection
            id="organization-events"
            title="Upcoming events"
            aside={
              eventSite ? (
                <a
                  className={styles["sourceOut"]}
                  href={eventSite.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  Listed on {eventSite.host} <span aria-hidden="true">↗</span>
                </a>
              ) : undefined
            }
          >
            {eventRecord ? (
              <p className={styles["sectionIntro"]}>{eventRecord}</p>
            ) : null}
            <EventMonths months={eventMonths} />
            <ul className={styles["eventRows"]}>
              {eventShows(datedEvents).map(({ event, date, later }) => {
                const venue = venueLabel(event.venueLabel);
                const host = displayHost(event.sourceUrl);
                const day = calendarTile(date);
                const cover = eventCovers[event.recordId];
                return (
                  <li
                    key={`${event.sourceId}:${event.recordId}`}
                    className={styles["eventRow"]}
                  >
                    {/* Its own cover; without one, its day, never the host's
                        first letter repeated down the list. */}
                    {cover ? (
                      <span className={styles["cover"]} aria-hidden="true">
                        <CoverImage
                          src={cover}
                          host={organization.displayName}
                          sizes="40px"
                        />
                      </span>
                    ) : (
                      // Read aloud: the line under the name says only the weekday.
                      <span className={styles["dayTile"]}>
                        <span>{day.month}</span>
                        <strong>{day.day}</strong>
                      </span>
                    )}
                    <div className={styles["eventBody"]}>
                      <Link
                        className={styles["eventName"]}
                        href={
                          (later.length > 0
                            ? seriesHrefs[event.recordId]
                            : undefined) ?? event.href
                        }
                      >
                        {event.name}
                      </Link>
                      <p className={styles["relationMeta"]}>
                        {/* The tile already says the day of the month. */}
                        {date && cover ? eventDateLabel(date) : day.weekday}
                        {venue ? ` · ${venue}` : ""}
                      </p>
                      {later.length > 0 ? (
                        <p className={styles["relationMeta"]}>
                          Also {laterDates(later)}
                        </p>
                      ) : null}
                      {!eventSite && host && event.sourceUrl ? (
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
          </DetailSection>
        ) : null}
      </TeamEvents>

      {funding.length > 0 ? (
        <DetailSection
          id="organization-funding"
          title={`Funding from ${organization.displayName}`}
        >
          <ul className={styles["relationList"]}>
            {funding.map((program) => (
              <li key={program.id} className={styles["relationRow"]}>
                <Link className={styles["relationLink"]} href={program.href}>
                  {program.name}
                </Link>
                <p className={styles["relationMeta"]}>
                  {[program.kind, program.when, program.award]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </DetailSection>
      ) : null}

      {benchmarks ? (
        <BenchmarkSection
          name={organization.displayName}
          benchmarks={benchmarks}
        />
      ) : null}

      {alsoComing.length > 0 ? (
        <DetailSection id="organization-also" title="Also coming up in Buffalo">
          <p className={styles["sectionIntro"]}>
            Events from other hosts this month, soonest first.
          </p>
          <ul className={styles["relationList"]}>
            {alsoComing.map((event) => (
              <li key={event.href} className={styles["relationRow"]}>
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
        </DetailSection>
      ) : null}

      {children}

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
                      <span className={styles["sourceMeta"]}>{site.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </details>
      </footer>
    </DetailPage>
  );

  // The photo runs across the whole pane, so it sits outside the record's
  // own column, which stops growing at the page width.
  const record = (
    <>
      {townPhoto ? (
        <div className={styles["banner"]}>
          <PlaceBand photo={townPhoto} mark={mark} />
        </div>
      ) : null}
      {page}
    </>
  );

  // Only the live page asks whether the reader works on it; a draft preview
  // is what visitors see.
  return aroundTheReader ? (
    <OrganizationTeamProvider
      organizationId={organization.id}
      organizationName={organization.displayName}
      organizationSlug={organization.slug}
    >
      {record}
    </OrganizationTeamProvider>
  ) : (
    record
  );
}
