"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { publicSummarySchema, type CohortPublicSummaryV1 } from "./projections";

import { Link } from "@/components/common/Link";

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
      <h2 className="text-title font-medium">Groups continuing together</h2>
      {failed ? (
        <p className="mt-3">
          Published cohorts could not be loaded. Please try again later.
        </p>
      ) : !items.length ? (
        <p className="mt-3 text-ink-2">
          Groups appear here when their hosts publish a summary.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {items.map((cohort) => (
            <li key={cohort.id} className="py-5">
              <Link
                className="text-title font-medium underline underline-offset-4"
                href={`/cohorts/${cohort.slug}`}
              >
                {cohort.name}
              </Link>
              <p className="mt-2 text-ink-2">{cohort.purpose}</p>
              <p className="mt-2 text-body text-ink-2">{cohort.cadence}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
