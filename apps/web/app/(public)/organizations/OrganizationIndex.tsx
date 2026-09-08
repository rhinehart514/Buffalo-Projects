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
  readonly jobCount: number;
  readonly eventCount: number;
  readonly location: string | null;
}

function activityLabel(organization: OrganizationIndexItem): string {
  const activity = [];
  if (organization.jobCount > 0) {
    activity.push(
      `${organization.jobCount} ${organization.jobCount === 1 ? "job" : "jobs"}`,
    );
  }
  if (organization.eventCount > 0) {
    activity.push(
      `${organization.eventCount} ${organization.eventCount === 1 ? "event" : "events"}`,
    );
  }
  return activity.join(" · ") || "View organization details";
}

export function OrganizationIndex({
  organizations,
}: {
  readonly organizations: readonly OrganizationIndexItem[];
}) {
  const [query, setQuery] = useState("");
  const [activity, setActivity] = useState<"all" | "jobs" | "events">("all");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return organizations.filter(
      (organization) =>
        (!normalized ||
          `${organization.name} ${(organization.aliases ?? []).join(" ")} ${organization.location ?? ""}`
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
        <div className={styles["search"]}>
          <Field.Root>
            <Field.Label>Find an organization</Field.Label>
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or location"
              autoComplete="off"
            />
          </Field.Root>
        </div>

        <div
          className={styles["filters"]}
          role="group"
          aria-label="Filter organizations by activity"
        >
          {(
            [
              ["all", "All organizations"],
              ["jobs", "Hiring"],
              ["events", "Hosting events"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              variant={activity === value ? "primary" : "outline"}
              type="button"
              aria-pressed={activity === value}
              onClick={() => setActivity(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <p className={styles["count"]} aria-live="polite">
        {filtered.length.toLocaleString("en-US")}{" "}
        {filtered.length === 1 ? "Organization" : "Organizations"}
      </p>
      {filtered.length > 0 ? (
        <ol className={styles["list"]} key={activity}>
          {filtered.map((organization) => (
            <li key={organization.slug}>
              <a
                className={styles["row"]}
                href={`/organizations/${encodeURIComponent(organization.slug)}`}
              >
                <span className={styles["monogram"]} aria-hidden="true">
                  {organization.name.slice(0, 1)}
                </span>
                <span className={styles["identity"]}>
                  <strong>{organization.name}</strong>
                  {organization.location ? (
                    <span>{organization.location}</span>
                  ) : null}
                  {organization.identityState === "contested" ? (
                    <span>Identity under review</span>
                  ) : null}
                </span>
                <span className={styles["open"]}>
                  {activityLabel(organization)}{" "}
                  <span aria-hidden="true">↗</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles["empty"]} role="status">
          <h2>No organizations found</h2>
          <p>
            Try a shorter name or clear your search to see all organizations.
          </p>
          <ButtonLink
            variant="outline"
            href={`/organizations/add${query.trim() ? `?name=${encodeURIComponent(query.trim())}` : ""}`}
          >
            Request early access
          </ButtonLink>
          {query || activity !== "all" ? (
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setQuery("");
                setActivity("all");
              }}
            >
              Clear search
            </Button>
          ) : null}
        </div>
      )}
    </>
  );
}
