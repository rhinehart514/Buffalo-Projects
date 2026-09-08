"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./Manage.module.css";
import { ResourceRow } from "./ManageScreen";

import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PageHeader, PageShell } from "@/components/ui/Surface";
import { useManagedResources } from "@/components/workspace/ManagedResources";
import { WORKSPACE_LINKS } from "@/components/workspace/navigation";

const descriptions = {
  organization:
    "Manage what your organizations offer with your teams, keep it current, and see whether people are finding it.",
  space:
    "Manage the places you operate, their public information, and requests to use them.",
};

export function ManagedResourceIndex({
  type,
}: {
  type: "organization" | "space";
}) {
  const { resources, status, refresh } = useManagedResources();
  const [query, setQuery] = useState("");
  const items = resources.filter((resource) => resource.type === type);
  const matches = items.filter((resource) =>
    resource.name
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  const label = WORKSPACE_LINKS[type].label;
  return (
    <PageShell
      className={styles["page"]}
      contentClassName={styles["indexContent"]}
    >
      <PageHeader
        eyebrow="Management"
        title={label}
        description={descriptions[type]}
        actions={
          <ButtonLink
            render={
              <Link
                href={
                  type === "organization"
                    ? "/organizations"
                    : "/spaces/register"
                }
              />
            }
            variant="secondary"
          >
            {type === "organization"
              ? "Find an organization"
              : "Register a space"}
          </ButtonLink>
        }
      />
      {status === "loading" ? (
        <p role="status" className={styles["indexStatus"]}>
          Loading your {label.toLowerCase()}…
        </p>
      ) : null}
      {status === "error" ? (
        <EmptyState
          title={`Couldn’t load your ${label.toLowerCase()}`}
          description="Try again to check what you can access."
          action={<Button onClick={refresh}>Retry</Button>}
        />
      ) : null}
      {status === "ready" && items.length === 0 ? (
        <EmptyState
          title={`No ${label.toLowerCase()} yet`}
          description={
            type === "organization"
              ? "Find your organization’s public page and request early access. It will appear here once approved."
              : "Register a place you operate, or ask its owner to give you access."
          }
        />
      ) : null}
      {status === "ready" && items.length > 0 ? (
        <section aria-label={`Your ${label.toLowerCase()}`}>
          <div className={styles["indexTools"]}>
            <Field.Root className={styles["searchField"]}>
              <Field.Label>Search {label.toLowerCase()}</Field.Label>
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name"
                type="search"
              />
            </Field.Root>
            <p role="status" className={styles["resultCount"]}>
              {matches.length} of {items.length}{" "}
              {items.length === 1 ? type : label.toLowerCase()}
            </p>
          </div>
          {matches.length > 0 ? (
            <ul className={styles["resourceList"]}>
              {matches.map((resource) => (
                <ResourceRow key={resource.id} resource={resource} />
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No matching names"
              description="Try another name or clear the search."
              action={
                <Button variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              }
            />
          )}
        </section>
      ) : null}
    </PageShell>
  );
}
