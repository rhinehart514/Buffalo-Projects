"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";

import { publicSummarySchema, type CohortPublicSummaryV1 } from "./projections";

export function PublicCohortList({
  organizationId,
  spaceId,
}: {
  organizationId?: string;
  spaceId?: string;
}) {
  const [items, setItems] = useState<CohortPublicSummaryV1[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/cohorts", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unavailable");
        }
        const result = z
          .object({ data: z.array(publicSummarySchema) })
          .parse(await response.json());
        setItems(
          result.data.filter(
            (item) =>
              (!organizationId ||
                item.convenerOrganizationId === organizationId) &&
              (!spaceId || item.acceptedSpaceIds.includes(spaceId)),
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      });
    return () => controller.abort();
  }, [organizationId, spaceId]);
  if (!items.length && (organizationId || spaceId)) {
    return null;
  }
  return (
    <section className="my-8" aria-label="Published cohorts">
      <h2 className="text-2xl font-semibold">Groups continuing together</h2>
      {failed ? (
        <p className="mt-3">
          Published cohorts could not be loaded. Please try again later.
        </p>
      ) : !items.length ? (
        <p className="mt-3 text-foreground-secondary">
          Groups appear here when their hosts publish a summary.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {items.map((cohort) => (
            <li key={cohort.id} className="py-5">
              <Link
                className="text-lg font-semibold underline underline-offset-4"
                href={`/cohorts/${cohort.slug}`}
              >
                {cohort.name}
              </Link>
              <p className="mt-2 text-foreground-secondary">{cohort.purpose}</p>
              <p className="mt-2 text-sm text-foreground-secondary">
                {cohort.cadence}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
