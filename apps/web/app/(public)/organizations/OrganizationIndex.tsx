"use client";

import { useMemo, useState } from "react";

import styles from "./Organizations.module.css";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

export interface OrganizationIndexItem {
  readonly identityState: string;
  readonly name: string;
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
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) {
      return organizations;
    }
    return organizations.filter((organization) =>
      organization.name.toLocaleLowerCase().includes(normalized),
    );
  }, [organizations, query]);

  return (
    <>
      <div className={styles["search"]}>
        <Field.Root>
          <Field.Label>Find an organization</Field.Label>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name"
            autoComplete="off"
          />
          <Field.Description>
            Find the people behind local jobs and events.
          </Field.Description>
        </Field.Root>
        <p className={styles["count"]} aria-live="polite">
          {filtered.length.toLocaleString("en-US")}{" "}
          {filtered.length === 1 ? "Organization" : "Organizations"}
        </p>
      </div>

      {filtered.length > 0 ? (
        <ol className={styles["list"]}>
          {filtered.map((organization) => (
            <li key={organization.slug}>
              <a
                className={styles["row"]}
                href={`/organizations/${encodeURIComponent(organization.slug)}`}
              >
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
          {query ? (
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => setQuery("")}
            >
              Clear search
            </Button>
          ) : null}
        </div>
      )}
    </>
  );
}
