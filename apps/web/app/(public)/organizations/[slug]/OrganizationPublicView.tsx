import Link from "next/link";

import { managedResourceHref } from "@/lib/managedResourceRoutes";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";

function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

function statusLabel(value: string): string {
  return value
    .split("-")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

export function organizationDescription(
  projection: OrganizationPublicProjectionV1,
): string {
  return (
    projection.organization.authoredDescription?.trim() ||
    `${projection.organization.displayName} appears in Buffalo Projects' source-backed public record. Current Jobs and Events remain owned by their credited publishers.`
  );
}

/** The single production renderer used by both the public route and draft preview. */
export function OrganizationPublicView({
  projection,
}: {
  readonly projection: OrganizationPublicProjectionV1;
}) {
  const { organization, jobs, events, sources, observedLocations } = projection;
  const description = organizationDescription(projection);
  const stewardshipHref =
    organization.stewardship === "stewarded"
      ? managedResourceHref("organization", organization.id)
      : `/organizations/${encodeURIComponent(organization.slug)}/claim`;
  const stewardshipLabel =
    organization.stewardship === "unclaimed"
      ? "Request stewardship"
      : organization.stewardship === "pending"
        ? "Review stewardship status"
        : "Manage this Organization";

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="eyebrow">Organizations / Source-backed public record</p>
        <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-20">
          <div>
            <h1 className="max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] sm:text-[68px]">
              {organization.displayName}
            </h1>
            <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[17px] leading-8 text-[var(--bp-text)] sm:text-[19px]">
              {description}
            </p>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[13px]">
              {organization.canonicalWebsite ? (
                <a
                  className="focus-blue font-semibold underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)]"
                  href={organization.canonicalWebsite}
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit the organization source ↗
                </a>
              ) : null}
              <Link
                className="focus-blue font-semibold underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)]"
                href={stewardshipHref}
              >
                {stewardshipLabel}
              </Link>
            </div>
          </div>
          <aside className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
            <p className="eyebrow">Identity state</p>
            <p className="mt-3 text-[15px] font-semibold text-[var(--bp-text)]">
              {statusLabel(organization.identityState)}
            </p>
            <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
              {organization.stewardship === "unclaimed"
                ? "No Organization steward has claimed these authored fields."
                : `Stewardship is ${statusLabel(organization.stewardship).toLocaleLowerCase()}.`}
            </p>
          </aside>
        </div>
      </header>

      <section
        className="mt-16 border-y border-[var(--bp-border)]"
        aria-label="Organization overview"
      >
        <dl className="grid sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Current Jobs", countLabel(jobs.length, "opening")],
            ["Events", countLabel(events.length, "event")],
            ["Credited Sources", countLabel(sources.length, "source")],
            [
              "Observed locations",
              countLabel(observedLocations.length, "location"),
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="border-b border-[var(--bp-border)] py-5 sm:px-5 lg:border-b-0 lg:border-r lg:first:pl-0 lg:last:border-r-0"
            >
              <dt className="eyebrow">{label}</dt>
              <dd className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(16rem,0.75fr)]">
        <div className="min-w-0">
          <p className="eyebrow">Current activity</p>
          <h2 className="mt-3 text-[30px] font-semibold tracking-[-0.04em]">
            What the credited sources show
          </h2>
          <p className="mt-4 max-w-[68ch] text-[14px] leading-6 text-[var(--bp-text-muted)]">
            Buffalo Projects compiles these published records here. The source
            owner remains responsible for applications, registration, timing,
            eligibility, and decisions.
          </p>
          <div className="mt-8 border-t border-[var(--bp-border)]">
            <div className="border-b border-[var(--bp-border)] py-5">
              <h3 className="text-[16px] font-semibold">Jobs</h3>
              {jobs.length > 0 ? (
                <ul className="mt-3 divide-y divide-[var(--bp-border)]">
                  {jobs.map((job) => (
                    <li
                      key={`${job.sourceId}:${job.recordId}`}
                      className="py-4 first:pt-0 last:pb-0"
                    >
                      <Link
                        className="focus-blue text-[14px] font-semibold underline decoration-transparent underline-offset-4 hover:text-[var(--bp-signal-ink)] hover:decoration-[var(--bp-signal-active)]"
                        href={job.href}
                      >
                        {job.title}
                      </Link>
                      <p className="mt-1 text-[11px] leading-5 text-[var(--bp-text-muted)]">
                        {job.locationLabel} · Checked{" "}
                        {job.observedAt.slice(0, 10)} · {job.sourceId}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[13px] text-[var(--bp-text-muted)]">
                  No current Job openings are published for this Organization.
                </p>
              )}
            </div>
            <div className="border-b border-[var(--bp-border)] py-5">
              <h3 className="text-[16px] font-semibold">Events</h3>
              {events.length > 0 ? (
                <ul className="mt-3 divide-y divide-[var(--bp-border)]">
                  {events.map((event) => (
                    <li
                      key={`${event.sourceId}:${event.recordId}`}
                      className="py-4 first:pt-0 last:pb-0"
                    >
                      <Link
                        className="focus-blue text-[14px] font-semibold underline decoration-transparent underline-offset-4 hover:text-[var(--bp-signal-ink)] hover:decoration-[var(--bp-signal-active)]"
                        href={event.href}
                      >
                        {event.name}
                      </Link>
                      <p className="mt-1 text-[11px] leading-5 text-[var(--bp-text-muted)]">
                        {event.occurrenceDates[0] ?? "Date not published"}
                        {event.venueLabel
                          ? ` · ${event.venueLabel}`
                          : ""} · {event.sourceId}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[13px] text-[var(--bp-text-muted)]">
                  No current or upcoming Events are published for this
                  Organization.
                </p>
              )}
            </div>
          </div>
        </div>

        <aside className="min-w-0">
          <section
            className="border-t-2 border-[var(--bp-text)] pt-4"
            aria-labelledby="organization-sources"
          >
            <p className="eyebrow">Evidence</p>
            <h2
              id="organization-sources"
              className="mt-2 text-[19px] font-semibold tracking-[-0.02em]"
            >
              Credited sources
            </h2>
            {sources.length > 0 ? (
              <ul className="mt-4 border-t border-[var(--bp-border)]">
                {sources.map((source) => (
                  <li
                    key={source.sourceId}
                    className="border-b border-[var(--bp-border)] py-4"
                  >
                    <a
                      className="focus-blue text-[13px] font-semibold underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)]"
                      href={source.canonicalUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {source.ownerName} ↗
                    </a>
                    <p className="mt-1 text-[11px] leading-5 text-[var(--bp-text-muted)]">
                      {statusLabel(source.status)} · Observed{" "}
                      {source.observedAt.slice(0, 10)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[13px] leading-5 text-[var(--bp-text-muted)]">
                Source details are not available for this public record yet.
              </p>
            )}
          </section>
          <section
            className="mt-12 border-t-2 border-[var(--bp-text)] pt-4"
            aria-labelledby="organization-locations"
          >
            <p className="eyebrow">Geography</p>
            <h2
              id="organization-locations"
              className="mt-2 text-[19px] font-semibold tracking-[-0.02em]"
            >
              Observed locations
            </h2>
            {observedLocations.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {observedLocations.map((location) => (
                  <li
                    key={location}
                    className="border border-[var(--bp-border-strong)] px-3 py-2 text-[12px] text-[var(--bp-text-muted)]"
                  >
                    {location}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[13px] leading-5 text-[var(--bp-text-muted)]">
                No evidence-supported location is published here.
              </p>
            )}
          </section>
        </aside>
      </section>

      <footer className="mt-16 grid gap-6 border-t border-[var(--bp-border)] pt-7 text-[12px] leading-5 text-[var(--bp-text-muted)] sm:grid-cols-[minmax(0,1fr)_auto]">
        <p>
          This page is a compiled public projection. Organization-authored
          fields can be corrected by an authorized steward; Jobs, Events, and
          source observations retain their owners and history.
        </p>
        <Link
          className="focus-blue font-semibold text-[var(--bp-signal-ink)] underline decoration-[var(--bp-border-signal)] underline-offset-4 hover:decoration-[var(--bp-signal-active)]"
          href={projection.corrections.href}
        >
          Suggest a correction
        </Link>
      </footer>
    </article>
  );
}
