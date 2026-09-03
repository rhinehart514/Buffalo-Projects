"use client";

import { useMemo, useState } from "react";

import styles from "./Organizations.module.css";

import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

export interface OrganizationIndexItem {
  readonly identityState: string;
  readonly name: string;
  readonly slug: string;
  readonly updatedAt: string;
}

function stateLabel(value: string): string {
  return value === "reviewed" ? "Reviewed identity" : "Provisional identity";
}

function observedLabel(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "Observation date unavailable";
  }
  return `Observed ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(timestamp))}`;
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
          <Field.Label>Find an Organization</Field.Label>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search source-backed records"
            autoComplete="off"
          />
          <Field.Description>
            These records are compiled from credited public Jobs and Events.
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
                  <span>
                    {stateLabel(organization.identityState)} ·{" "}
                    {observedLabel(organization.updatedAt)}
                  </span>
                </span>
                <span className={styles["open"]}>Open record →</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles["empty"]} role="status">
          <h2>No matching Organization</h2>
          <p>
            Try the Organization&apos;s published name. A public record appears
            only when a credited source currently supports it.
          </p>
        </div>
      )}
    </>
  );
}
