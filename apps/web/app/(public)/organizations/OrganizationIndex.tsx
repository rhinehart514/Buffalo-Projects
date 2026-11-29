"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { OrganizationMark } from "./OrganizationMark";
import styles from "./Organizations.module.css";
import type { OrganizationPicture } from "./pictures";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

export interface OrganizationIndexItem {
  readonly identityState: string;
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly slug: string;
  /** Open roles: listed by sources or posted by the organization's team. */
  readonly jobCount: number;
  /** Upcoming events. */
  readonly eventCount: number;
  readonly location: string | null;
  /** The website's host, e.g. "43north.org". */
  readonly website?: string | null;
  /** The earliest upcoming occurrence; its date is YYYY-MM-DD. */
  readonly nextEvent?: { readonly name: string; readonly date: string } | null;
  /** The title of one open role, to name what it hires for. */
  readonly firstRole?: string | null;
  /** Its own mark, or its next event's picture; null shows its letters. */
  readonly picture?: OrganizationPicture | null;
  /** Its own team keeps the page. */
  readonly managed?: boolean;
}

type Activity = "all" | "jobs" | "events";

const FILTERS: readonly (readonly [Activity, string])[] = [
  ["all", "All"],
  ["jobs", "Hiring"],
  ["events", "Hosting events"],
];

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** "Thu, Nov 19" from a calendar date, without shifting the day. */
export function eventDay(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
    return null;
  }
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * What a row says: the next real thing first ("Next: Bulls Launch"), then its
 * day and how much more there is, each said once.
 */
export function rowWords(organization: OrganizationIndexItem): {
  readonly lead: string;
  readonly open: boolean;
  readonly more: string | null;
} {
  const { jobCount, eventCount, nextEvent, firstRole } = organization;
  const roles =
    jobCount > (nextEvent || !firstRole ? 0 : 1)
      ? plural(jobCount, "open role", "open roles")
      : null;
  if (nextEvent) {
    const more = [
      eventDay(nextEvent.date),
      eventCount > 1
        ? plural(eventCount, "upcoming event", "upcoming events")
        : null,
      roles,
    ].filter(Boolean);
    return {
      lead: `Next: ${nextEvent.name}`,
      open: true,
      more: more.join(" · ") || null,
    };
  }
  if (jobCount > 0) {
    return {
      lead: firstRole ? `Hiring: ${firstRole}` : "Hiring",
      open: true,
      more: roles,
    };
  }
  return {
    lead: "Nothing open right now",
    open: false,
    more: organization.managed ? "Kept by its team" : null,
  };
}

/** Rows shown before "Show more"; a search shows every match. */
const PAGE = 30;

function registerHref(query: string): string {
  const name = query.trim();
  return `/organizations/add${name ? `?name=${encodeURIComponent(name)}` : ""}`;
}

export function OrganizationIndex({
  organizations,
}: {
  readonly organizations: readonly OrganizationIndexItem[];
}) {
  const [query, setQuery] = useState("");
  const [activity, setActivity] = useState<Activity>("all");
  // Built once per directory, not once per organization per keystroke.
  const searchText = useMemo(
    () =>
      organizations.map((organization) =>
        `${organization.name} ${(organization.aliases ?? []).join(" ")} ${organization.location ?? ""} ${organization.website ?? ""}`.toLocaleLowerCase(),
      ),
    [organizations],
  );
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return organizations.filter(
      (organization, index) =>
        (!normalized || searchText[index]?.includes(normalized)) &&
        (activity === "all" ||
          (activity === "jobs"
            ? organization.jobCount > 0
            : organization.eventCount > 0)),
    );
  }, [organizations, searchText, query, activity]);
  // Organizations with something open lead; the rest follow under their own
  // heading, so a long directory reads as two groups, then pages.
  const [shown, setShown] = useState(PAGE);
  const searching = query.trim().length > 0;
  const limit = searching ? filtered.length : shown;
  const groups = useMemo(() => {
    const open: OrganizationIndexItem[] = [];
    const quiet: OrganizationIndexItem[] = [];
    for (const organization of filtered) {
      (rowWords(organization).open ? open : quiet).push(organization);
    }
    return [
      { key: "open", title: "Open now", items: open },
      { key: "quiet", title: "Nothing open right now", items: quiet },
    ] as const;
  }, [filtered]);
  let remaining = limit;
  const visibleGroups = groups
    .map((group) => {
      const items = group.items.slice(0, Math.max(remaining, 0));
      remaining -= items.length;
      return { ...group, items, total: group.items.length };
    })
    .filter((group) => group.items.length > 0);

  return (
    <>
      <div className={styles["toolbar"]}>
        <Field.Root className={styles["search"]}>
          <Field.Label className="sr-only">Find an organization</Field.Label>
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setShown(PAGE);
            }}
            placeholder="Search by name, place or website"
            autoComplete="off"
          />
        </Field.Root>

        <div
          className={styles["filters"]}
          role="group"
          aria-label="Show organizations"
        >
          {FILTERS.map(([value, label]) => (
            <Button
              key={value}
              variant="ghost"
              type="button"
              className={styles["filter"]}
              aria-pressed={activity === value}
              onClick={() => {
                setActivity(value);
                setShown(PAGE);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className={styles["count"]} aria-live="polite">
          {plural(filtered.length, "organization", "organizations")}
        </p>
      </div>
      {filtered.length > 0 ? (
        <>
          {visibleGroups.map((group) => (
            <section
              key={`${group.key}:${activity}`}
              className={styles["group"]}
              aria-labelledby={`organizations-${group.key}`}
            >
              <h2
                id={`organizations-${group.key}`}
                className={styles["groupTitle"]}
              >
                {group.title}{" "}
                <span className={styles["groupCount"]}>
                  {group.total.toLocaleString("en-US")}
                </span>
              </h2>
              <ol className={styles["list"]}>
                {group.items.map((organization) => {
                  const words = rowWords(organization);
                  return (
                    <li key={organization.slug}>
                      <a
                        className={styles["row"]}
                        href={`/organizations/${encodeURIComponent(organization.slug)}`}
                      >
                        <OrganizationMark
                          name={organization.name}
                          picture={organization.picture ?? null}
                        />
                        <span className={styles["identity"]}>
                          <strong>{organization.name}</strong>
                          <span className={styles["place"]}>
                            {organization.identityState === "contested"
                              ? "Identity under review"
                              : (organization.location ?? organization.website)}
                          </span>
                        </span>
                        <span className={styles["now"]}>
                          {/* The group heading already says nothing is open. */}
                          {words.open ? (
                            <span data-open="true">{words.lead}</span>
                          ) : null}
                          {words.more ? <span>{words.more}</span> : null}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {limit < filtered.length ? (
            <Button
              variant="secondary"
              className={styles["more"]}
              onClick={() => setShown((count) => count + PAGE)}
            >
              Show {Math.min(PAGE, filtered.length - limit)} more of{" "}
              {(filtered.length - limit).toLocaleString("en-US")}
            </Button>
          ) : null}
          <p className={styles["notListed"]}>
            Don’t see yours?{" "}
            <Link href={registerHref(query)}>
              Register {query.trim() ? `“${query.trim()}”` : "an organization"}
              <span aria-hidden="true"> →</span>
            </Link>
          </p>
        </>
      ) : (
        <div className={styles["empty"]} role="status">
          <h2>
            {query.trim()
              ? `No organization called “${query.trim()}” yet`
              : "No organizations here yet"}
          </h2>
          <p>
            Check the spelling or try a shorter name. If it isn’t listed, you
            can register it, and we check it before it goes public.
          </p>
          <div className={styles["emptyActions"]}>
            <ButtonLink href={registerHref(query)}>
              Register {query.trim() ? `“${query.trim()}”` : "an organization"}
            </ButtonLink>
            {query || activity !== "all" ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  setActivity("all");
                }}
              >
                Clear search
              </Button>
            ) : null}
            <Link className={styles["emptyLink"]} href="/events">
              Or see everything coming up in Buffalo
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
