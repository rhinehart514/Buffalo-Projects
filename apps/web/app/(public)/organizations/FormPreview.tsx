import Link from "next/link";

import styles from "./OrganizationForms.module.css";
import { OrganizationMark } from "./OrganizationMark";
import type { OrganizationPicture } from "./pictures";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import {
  countLabel,
  eventDateLabel,
  nextOccurrence,
} from "@/organizations/summary";

interface Listed {
  readonly key: string;
  readonly title: string;
  readonly detail: string;
  readonly href: string;
}

/** What a page lists now, events soonest first, then roles: real records only. */
export function listedNow(
  projection: OrganizationPublicProjectionV1,
): readonly Listed[] {
  const events = [...projection.events]
    .map((event) => ({ event, date: nextOccurrence(event) ?? "" }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ event, date }) => ({
      key: `event:${event.recordId}`,
      title: event.name,
      detail: eventDateLabel(date),
      href: event.href,
    }));
  const roles = projection.jobs.map((job) => ({
    key: `role:${job.recordId}`,
    title: job.title,
    detail: job.locationLabel ? `Role · ${job.locationLabel}` : "Role",
    href: job.href,
  }));
  return [...events, ...roles];
}

/** "9 upcoming events and 2 open roles", or null when nothing is listed. */
export function listedWords(
  projection: OrganizationPublicProjectionV1,
): string | null {
  const parts = [
    projection.events.length > 0
      ? countLabel(projection.events.length, "upcoming event")
      : null,
    projection.jobs.length > 0
      ? countLabel(projection.jobs.length, "open role")
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" and ") : null;
}

function PageCard({
  projection,
  picture,
  limit = 3,
}: {
  readonly projection: OrganizationPublicProjectionV1;
  readonly picture: OrganizationPicture | null;
  readonly limit?: number;
}) {
  const { organization } = projection;
  const listed = listedNow(projection);
  const words = listedWords(projection);
  const page = `/organizations/${encodeURIComponent(organization.slug)}`;
  return (
    <div className={styles["pageCard"]}>
      <div className={styles["pageCardHead"]}>
        <OrganizationMark name={organization.displayName} picture={picture} />
        <div>
          <Link className={styles["pageCardName"]} href={page}>
            {organization.displayName}
          </Link>
          <p>{words ? `Lists ${words}` : "Nothing listed right now"}</p>
        </div>
      </div>
      {listed.length > 0 ? (
        <ul className={styles["listed"]}>
          {listed.slice(0, limit).map((item) => (
            <li key={item.key}>
              <Link href={item.href}>{item.title}</Link>
              <span>{item.detail}</span>
            </li>
          ))}
          {listed.length > limit ? (
            <li>
              <Link href={page}>
                And {listed.length - limit} more on the page
              </Link>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

const ONCE_CONFIRMED = [
  {
    title: "Post roles and events yourself",
    body: "They show on the page and with Buffalo’s jobs and events.",
  },
  {
    title: "Close or correct what listings get wrong",
    body: "Fix a role or event a source got wrong, or close one that’s filled.",
  },
  {
    title: "Say who you are",
    body: "Write the introduction and links people see first.",
  },
] as const;

function OnceConfirmed({ heading }: { readonly heading: string }) {
  return (
    <div className={styles["previewSection"]}>
      <h2>{heading}</h2>
      <ol className={styles["gets"]}>
        {ONCE_CONFIRMED.map((item) => (
          <li key={item.title}>
            <strong>{item.title}</strong>
            <span>{item.body}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Beside the claim form: the real page as it stands, and what confirming adds. */
export function ClaimPreview({
  projection,
  picture,
}: {
  readonly projection: OrganizationPublicProjectionV1;
  readonly picture: OrganizationPicture | null;
}) {
  return (
    <aside className={styles["preview"]} aria-label="The page you’d keep">
      <div className={styles["previewSection"]}>
        <h2>The page today</h2>
        <PageCard projection={projection} picture={picture} />
      </div>
      <OnceConfirmed heading="Once we confirm you" />
    </aside>
  );
}

/** Beside the register form: a real listed page, and what a team can do with one. */
export function RegisterPreview({
  example,
  picture,
}: {
  readonly example: OrganizationPublicProjectionV1 | null;
  readonly picture: OrganizationPicture | null;
}) {
  return (
    <aside className={styles["preview"]} aria-label="What a listed page shows">
      {example ? (
        <div className={styles["previewSection"]}>
          <h2>A listed page, for example</h2>
          <PageCard projection={example} picture={picture} />
        </div>
      ) : null}
      <OnceConfirmed heading="What your team can do with yours" />
    </aside>
  );
}

/** Beside the ways to correct a page: exactly what it says now, and from where. */
export function CorrectionsPreview({
  projection,
  picture,
}: {
  readonly projection: OrganizationPublicProjectionV1;
  readonly picture: OrganizationPicture | null;
}) {
  const hosts = [
    ...new Set(
      projection.sources.flatMap((source) => {
        try {
          return [new URL(source.canonicalUrl).hostname.replace(/^www\./u, "")];
        } catch {
          return [];
        }
      }),
    ),
  ];
  return (
    <aside className={styles["preview"]} aria-label="What the page says now">
      <div className={styles["previewSection"]}>
        <h2>What the page says now</h2>
        <PageCard projection={projection} picture={picture} limit={6} />
      </div>
      {hosts.length > 0 ? (
        <div className={styles["previewSection"]}>
          <h2>Where it comes from</h2>
          <p>{hosts.join(", ")}</p>
        </div>
      ) : null}
    </aside>
  );
}
