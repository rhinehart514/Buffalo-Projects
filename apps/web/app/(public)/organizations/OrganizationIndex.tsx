"use client";

import { useMemo, useState } from "react";

import styles from "./Organizations.module.css";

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
  /** The earliest upcoming occurrence, YYYY-MM-DD. */
  readonly nextEventDate?: string | null;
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

/** What an organization has open right now, in words. */
export function activityWords(organization: OrganizationIndexItem): string {
  const parts = [];
  if (organization.jobCount > 0) {
    parts.push(plural(organization.jobCount, "open role", "open roles"));
  }
  if (organization.eventCount > 0) {
    parts.push(
      plural(organization.eventCount, "upcoming event", "upcoming events"),
    );
  }
  return parts.join(", ") || "Nothing open right now";
}

/** "Next event Nov 18" from a calendar date, without shifting the day. */
export function nextEventWords(date: string | null | undefined): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
    return null;
  }
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `Next event ${day}`;
}

export function OrganizationIndex({
  organizations,
}: {
  readonly organizations: readonly OrganizationIndexItem[];
}) {
  const [query, setQuery] = useState("");
  const [activity, setActivity] = useState<Activity>("all");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return organizations.filter(
      (organization) =>
        (!normalized ||
          `${organization.name} ${(organization.aliases ?? []).join(" ")} ${organization.location ?? ""} ${organization.website ?? ""}`
            .toLocaleLowerCase()
            .includes(normalized)) &&
        (activity === "all" ||
          (activity === "jobs"
            ? organization.jobCount > 0
            : organization.eventCount > 0)),
    );
  }, [organizations, query, activity]);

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
      </div>
      <p className={styles["count"]} aria-live="polite">
        {plural(filtered.length, "organization", "organizations")}
      </p>
      {filtered.length > 0 ? (
        <ol className={styles["list"]} key={activity}>
          {filtered.map((organization) => {
            const details = [organization.location, organization.website]
              .filter(Boolean)
              .join(" · ");
            const next = nextEventWords(organization.nextEventDate);
            const open =
              organization.jobCount > 0 || organization.eventCount > 0;
            return (
              <li key={organization.slug}>
                <a
                  className={styles["row"]}
                  href={`/organizations/${encodeURIComponent(organization.slug)}`}
                >
                  <span className={styles["identity"]}>
                    <strong>{organization.name}</strong>
                    {details ? <span>{details}</span> : null}
                    {organization.identityState === "contested" ? (
                      <span>Identity under review</span>
                    ) : null}
                  </span>
                  <span className={styles["now"]}>
                    <span data-open={open ? "true" : "false"}>
                      {activityWords(organization)}
                    </span>
                    {next ? <span>{next}</span> : null}
                    {organization.managed ? (
                      <span>Managed by its team</span>
                    ) : null}
                  </span>
                  <span className={styles["chevron"]} aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={styles["empty"]} role="status">
          <h2>No organizations found</h2>
          <p>
            Try a shorter name, or register the organization if it isn’t here
            yet.
          </p>
          <div className={styles["emptyActions"]}>
            <ButtonLink
              href={`/organizations/add${query.trim() ? `?name=${encodeURIComponent(query.trim())}` : ""}`}
            >
              Register an organization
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
          </div>
        </div>
      )}
    </>
  );
}
