"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { Suspense, useMemo, type ReactNode } from "react";

import styles from "./Organizations.module.css";

import { Link } from "@/components/common/Link";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Freshness } from "@/components/ui/Freshness";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { eventDateLabel } from "@/organizations/summary";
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
  /** True when that read was within the last day: confirmed this run. */
  readonly fresh?: boolean;
  /** The soonest date one of its events is listed for (YYYY-MM-DD). */
  readonly nextEventDate?: string | null;
  /** Our own path to the logo we hold for it; null shows its letters. */
  readonly mark?: string | null;
}

const ACTIVITIES = ["all", "hiring", "events"] as const;
type Activity = (typeof ACTIVITIES)[number];

const FILTERS: readonly (readonly [Activity, string])[] = [
  ["all", "All"],
  ["hiring", "Hiring"],
  ["events", "Hosting events"],
];

/** The address of one filter with the search, so it can be shared and opened in a new tab. */
function filterHref(activity: Activity, query = ""): string {
  const params = new URLSearchParams();
  if (query.trim()) {
    params.set("q", query.trim());
  }
  if (activity !== "all") {
    params.set("show", activity);
  }
  const search = params.toString();
  return search ? `/organizations?${search}` : "/organizations";
}

function inActivity(
  organization: OrganizationIndexItem,
  activity: Activity,
): boolean {
  return activity === "all"
    ? true
    : activity === "hiring"
      ? organization.jobCount > 0
      : organization.eventCount > 0;
}

type OrganizationColumn = "name" | "open" | "next" | "confirmed";

// What each one has open now, when its next event is and when a source last
// said so. Where its listings are stays on its page and in search.
const COLUMNS: readonly GridColumn<OrganizationColumn>[] = [
  {
    key: "name",
    header: "Organization",
    width: "fill",
    sortable: true,
    phone: "title",
  },
  {
    key: "open",
    header: "Open now",
    width: "md",
    sortable: true,
    sortFirst: "desc",
  },
  {
    key: "next",
    header: "Next event",
    width: "sm",
    sortable: true,
    sortFirst: "asc",
    hideBelow: "md",
  },
  {
    key: "confirmed",
    header: "Last confirmed",
    width: "sm",
    sortable: true,
    sortFirst: "desc",
    phone: "side",
  },
];

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** What it has open, in words; nothing open is said once, quietly. */
function OpenNow({ organization }: { organization: OrganizationIndexItem }) {
  const parts = [
    organization.jobCount > 0
      ? plural(organization.jobCount, "role", "roles")
      : null,
    organization.eventCount > 0
      ? plural(organization.eventCount, "event", "events")
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? (
    <>{parts.join(" · ")}</>
  ) : (
    <span className={styles["quiet"]}>Nothing open</span>
  );
}

/** The source check: its mark, then the day. Never read: blank. */
function Confirmed({ organization }: { organization: OrganizationIndexItem }) {
  if (!organization.confirmedAt) {
    return null;
  }
  const day = formatBuffaloDate(organization.confirmedAt, {
    month: "short",
    year: undefined,
  });
  return (
    <span className={styles["confirmed"]}>
      <Freshness
        state={organization.fresh ? "current" : "stale"}
        size="sm"
        label={
          organization.fresh
            ? "Confirmed at the source today"
            : `Last confirmed ${day}`
        }
      />
      {day}
    </span>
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
      open: <OpenNow organization={organization} />,
      next: organization.nextEventDate
        ? eventDateLabel(organization.nextEventDate)
        : "",
      confirmed: <Confirmed organization={organization} />,
    },
    sort: {
      name: organization.name,
      open: organization.jobCount + organization.eventCount,
      next: organization.nextEventDate ?? null,
      confirmed: organization.confirmedAt ?? null,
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
interface OrganizationIndexProps {
  readonly organizations: readonly OrganizationIndexItem[];
  /** Opens an organization beside the grid; without it a row opens its page. */
  readonly peek?: (href: string) => Promise<ReactNode>;
}

/*
 * /organizations is prerendered, and reading the address needs a Suspense
 * boundary. Without one the whole page, heading included, fell back to the
 * root loader and reached crawlers as "Loading". The fallback is the full
 * directory with no filter, so the static page lists every organization.
 */
export function OrganizationIndex(props: OrganizationIndexProps) {
  return (
    <Suspense
      fallback={
        <OrganizationIndexBody
          {...props}
          show={null}
          setShow={() => null}
          query=""
          setQuery={() => null}
        />
      }
    >
      <AddressedOrganizationIndex {...props} />
    </Suspense>
  );
}

const ADDRESS_OPTIONS = { history: "replace", scroll: false } as const;

function AddressedOrganizationIndex(props: OrganizationIndexProps) {
  // The filter and the search live in the address, like every other
  // list's chips, so a found list can be shared.
  const [show, setShow] = useQueryState(
    "show",
    parseAsStringLiteral(ACTIVITIES).withOptions(ADDRESS_OPTIONS),
  );
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions(ADDRESS_OPTIONS),
  );
  return (
    <OrganizationIndexBody
      {...props}
      show={show}
      setShow={(next) => void setShow(next)}
      query={query}
      setQuery={(next) => void setQuery(next || null)}
    />
  );
}

function OrganizationIndexBody({
  organizations,
  peek,
  show,
  setShow,
  query,
  setQuery,
}: OrganizationIndexProps & {
  readonly show: Activity | null;
  readonly setShow: (next: Activity | null) => void;
  readonly query: string;
  readonly setQuery: (next: string) => void;
}) {
  const activity: Activity = show ?? "all";
  const setActivity = (next: Activity) =>
    void setShow(next === "all" ? null : next);
  // Built once per directory, not once per organization per keystroke.
  const searchText = useMemo(
    () =>
      organizations.map((organization) =>
        `${organization.name} ${(organization.aliases ?? []).join(" ")} ${organization.location ?? ""} ${organization.website ?? ""}`.toLocaleLowerCase(),
      ),
    [organizations],
  );
  // What the search finds; each chip counts its share of it.
  const found = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return organizations.filter(
      (_, index) => !normalized || searchText[index]?.includes(normalized),
    );
  }, [organizations, searchText, query]);
  const rows = useMemo(() => {
    const matches = found.filter((organization) =>
      inActivity(organization, activity),
    );
    const open = (organization: OrganizationIndexItem) =>
      organization.jobCount + organization.eventCount > 0;
    // Something open leads; each half keeps the directory's own order.
    return [
      ...matches.filter(open),
      ...matches.filter((organization) => !open(organization)),
    ].map(organizationRow);
  }, [found, activity]);
  // A column that says the same day on every row says nothing; it shows
  // only when the rows were confirmed on different days.
  const columns = useMemo(() => {
    const days = new Set(
      organizations.map((organization) =>
        organization.confirmedAt
          ? formatBuffaloDate(organization.confirmedAt)
          : "",
      ),
    );
    return days.size > 1
      ? COLUMNS
      : COLUMNS.filter((column) => column.key !== "confirmed");
  }, [organizations]);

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

        {/* The same chips as every Index list: links, sized to their words,
            each with how many it holds. */}
        <nav className={styles["filters"]} aria-label="Show">
          <ul>
            {FILTERS.map(([value, label]) => (
              <li key={value}>
                <Link
                  href={filterHref(value, query)}
                  scroll={false}
                  className={styles["chip"]}
                  aria-current={activity === value ? "page" : undefined}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.button !== 0
                    ) {
                      return;
                    }
                    event.preventDefault();
                    setActivity(value);
                  }}
                >
                  {label}{" "}
                  <span>
                    {found
                      .filter((organization) => inActivity(organization, value))
                      .length.toLocaleString("en-US")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="sr-only" aria-live="polite">
          {plural(rows.length, "organization", "organizations")}
        </p>
      </div>
      {rows.length > 0 ? (
        <>
          <Grid
            label="Organizations"
            columns={columns}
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
