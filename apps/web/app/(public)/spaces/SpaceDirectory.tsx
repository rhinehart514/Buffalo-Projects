"use client";

import { useMemo, useState } from "react";

import styles from "./Spaces.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import type { PublicSpaceProjection } from "@/spaces/projections";

export type SpaceDirectoryItem = Pick<
  PublicSpaceProjection,
  | "id"
  | "displayName"
  | "place"
  | "links"
  | "authoredDescription"
  | "publicAccessSummary"
  | "publicCapabilities"
  | "cohortRequests"
>;

export function SpaceDirectory({
  spaces,
}: {
  readonly spaces: readonly SpaceDirectoryItem[];
}) {
  const [query, setQuery] = useState("");
  const [requestsOnly, setRequestsOnly] = useState(false);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return spaces.filter((space) => {
      const searchable = [
        space.displayName,
        space.place.label,
        space.authoredDescription,
        ...space.publicCapabilities.map(
          (item) => `${item.name} ${item.description}`,
        ),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return (
        searchable.includes(normalized) &&
        (!requestsOnly || space.cohortRequests === "open")
      );
    });
  }, [spaces, query, requestsOnly]);
  return (
    <>
      <div className={styles["directoryControls"]}>
        <Field.Root>
          <Field.Label>What do you need a place for?</Field.Label>
          <Input
            type="search"
            placeholder="Search places, equipment, or activities"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field.Root>
        <Button
          variant="ghost"
          size="content"
          className={styles["filterButton"]}
          type="button"
          aria-pressed={requestsOnly}
          onClick={() => setRequestsOnly((value) => !value)}
        >
          Accepting group requests
        </Button>
      </div>
      <p className={styles["resultCount"]} aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "Space" : "Spaces"}
      </p>
      <ul className={styles["activeSpaces"]}>
        {filtered.map((space) => (
          <li className={styles["activeSpace"]} key={space.id}>
            <div className={styles["spaceIdentity"]}>
              <p className={styles["eyebrow"]}>{space.place.label}</p>
              <h3>
                <Link href={space.links.detail}>{space.displayName}</Link>
              </h3>
              <p>
                {space.authoredDescription ??
                  space.publicAccessSummary ??
                  "See what you can do here and how to visit."}
              </p>
              <ul className={styles["capabilityTags"]}>
                {space.publicCapabilities.map((capability) => (
                  <li key={capability.id}>{capability.name}</li>
                ))}
              </ul>
            </div>
            <div className={styles["accessColumn"]}>
              <p className={styles["eyebrow"]}>Before you go</p>
              <p>
                {space.publicAccessSummary ??
                  "Ask the operator for current access details."}
              </p>
              <p className={styles["spaceMeta"]}>
                {space.cohortRequests === "open"
                  ? "Group requests open"
                  : space.cohortRequests === "invited"
                    ? "Group requests by invitation"
                    : "Group requests closed"}
              </p>
              <Link className={styles["spaceLink"]} href={space.links.detail}>
                Explore {space.displayName} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {filtered.length === 0 ? (
        <div className={styles["emptyState"]}>
          <h3>No Spaces match these filters.</h3>
          <p>Try an activity or equipment name, or see all published Spaces.</p>
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setRequestsOnly(false);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : null}
    </>
  );
}
