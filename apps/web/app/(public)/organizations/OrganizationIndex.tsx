"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import styles from "./Organizations.module.css";

import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { formatBuffaloDate } from "@/time/buffaloDate";

export interface OrganizationIndexItem {
  readonly identityState: string;
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly slug: string;
  /** Open roles: listed by sources or posted by the organization's team. */
  readonly jobCount: number;
  /** Upcoming events. */
  readonly eventCount: number;
  /** Where its roles and events are listed; never a headquarters. */
  readonly location: string | null;
  /** The website's host, e.g. "43north.org". */
  readonly website?: string | null;
  /** The newest read of one of its sources that answered. */
  readonly confirmedAt?: string | null;
  /** Our own path to the logo we hold for it; null shows its letters. */
  readonly mark?: string | null;
}

type Activity = "all" | "jobs" | "events";

const FILTERS: readonly (readonly [Activity, string])[] = [
  ["all", "All"],
  ["jobs", "Hiring"],
  ["events", "Hosting events"],
];

type OrganizationColumn = "name" | "roles" | "events" | "confirmed" | "where";

const COLUMNS: readonly GridColumn<OrganizationColumn>[] = [
  {
    key: "name",
    header: "Organization",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  {
    key: "roles",
    header: "Open roles",
    width: "sm",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
  },
  {
    key: "events",
    header: "Events",
    width: "xs",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
  },
  {
    key: "confirmed",
    header: "Last confirmed",
    width: "sm",
    sortable: true,
    sortFirst: "desc",
    phone: "side",
  },
  {
    key: "where",
    header: "Where its listings are",
    width: "lg",
    sortable: true,
    hideBelow: "md",
  },
];

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** A count, with its noun said only on a phone, where there is no heading. */
function Count({
  count,
  one,
  many,
}: {
  count: number;
  one: string;
  many: string;
}) {
  return (
    <>
      {count.toLocaleString("en-US")}
      <span className={styles["phoneWord"]}> {count === 1 ? one : many}</span>
    </>
  );
}

function organizationRow(
  organization: OrganizationIndexItem,
): GridRow<OrganizationColumn> {
  const href = `/organizations/${encodeURIComponent(organization.slug)}`;
  const contested = organization.identityState === "contested";
  const name: ReactNode = (
    <>
      <Link href={href}>{organization.name}</Link>
      {contested ? (
        <span className={styles["review"]}> · Identity under review</span>
      ) : null}
    </>
  );
  return {
    id: organization.slug,
    label: organization.name,
    href,
    pictures: {
      name: <Mark name={organization.name} src={organization.mark} size="sm" />,
    },
    cells: {
      name,
      roles: <Count count={organization.jobCount} one="role" many="roles" />,
      events: (
        <Count count={organization.eventCount} one="event" many="events" />
      ),
      confirmed: organization.confirmedAt
        ? formatBuffaloDate(organization.confirmedAt, {
            month: "short",
            year: undefined,
          })
        : "",
      where: organization.location ?? "",
    },
    sort: {
      name: organization.name,
      roles: organization.jobCount,
      events: organization.eventCount,
      confirmed: organization.confirmedAt ?? null,
      where: organization.location,
    },
  };
}

function registerHref(query: string): string {
  const name = query.trim();
  return `/organizations/add${name ? `?name=${encodeURIComponent(name)}` : ""}`;
}

/**
 * Every published Organization in one dense grid: what it has open, when a
 * source last confirmed it, and where its listings are. Those with something
 * open come first. A row opens the organization beside the grid.
 */
export function OrganizationIndex({
  organizations,
  peek,
}: {
  readonly organizations: readonly OrganizationIndexItem[];
  /** Opens an organization beside the grid; without it a row opens its page. */
  readonly peek?: (href: string) => Promise<ReactNode>;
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
  const rows = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const matches = organizations.filter(
      (organization, index) =>
        (!normalized || searchText[index]?.includes(normalized)) &&
        (activity === "all" ||
          (activity === "jobs"
            ? organization.jobCount > 0
            : organization.eventCount > 0)),
    );
    const open = (organization: OrganizationIndexItem) =>
      organization.jobCount + organization.eventCount > 0;
    // Something open leads; each half keeps the directory's own order.
    return [
      ...matches.filter(open),
      ...matches.filter((organization) => !open(organization)),
    ].map(organizationRow);
  }, [organizations, searchText, query, activity]);

  return (
    <>
      <div className={styles["toolbar"]}>
        <Field.Root className={styles["search"]}>
          <Field.Label className="sr-only">Find an organization</Field.Label>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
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
              onClick={() => setActivity(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className={styles["count"]} aria-live="polite">
          {plural(rows.length, "organization", "organizations")}
        </p>
      </div>
      {rows.length > 0 ? (
        <>
          <Grid
            label="Organizations"
            columns={COLUMNS}
            rows={rows}
            peek={peek}
          />
          {/* The one word to the people who run these: each page is theirs
              to confirm from the page itself, and a missing one is added. */}
          <p className={styles["notListed"]}>
            Run one of these? Open its page and confirm it, then post roles and
            events yourself. Not listed?{" "}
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
