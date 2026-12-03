"use client";

// The newest jobs in Buffalo, read from the public index for the signed-in
// screens (This week, Jobs). Quietly empty when the read fails.

import { useEffect, useState } from "react";
import { z } from "zod";

import { clientRequest } from "@/lib/http/clientRequest";

/** Only the parts of the public jobs read this page shows; anything else is ignored. */
const jobsReadSchema = z.object({
  jobs: z
    .array(
      z.object({
        id: z.string(),
        sourceId: z.string().nullish().catch(null),
        title: z.string(),
        // The index names the employer as a plain string; older reads sent
        // an object with a name.
        employer: z
          .union([
            z.string(),
            z
              .object({ name: z.string().optional() })
              .transform((named) => named.name ?? ""),
          ])
          .nullish()
          .catch(null),
        compensation: z
          .object({
            min: z.number().nullish(),
            max: z.number().nullish(),
            period: z.string().nullish(),
            provenance: z.string().nullish(),
          })
          .nullish()
          .catch(null),
        location: z
          .object({ display: z.string().optional() })
          .nullish()
          .catch(null),
        employmentType: z.string().nullish().catch(null),
        postedAt: z.string().nullish().catch(null),
        deadline: z.string().nullish().catch(null),
        facts: z
          .object({
            pay: z.object({ quote: z.string().nullish() }).nullish(),
            experience: z.object({ quote: z.string().nullish() }).nullish(),
          })
          .nullish()
          .catch(null),
        applicationUrl: z.string().nullish().catch(null),
        url: z.string().nullish().catch(null),
      }),
    )
    .catch([]),
  pagination: z
    .object({ totalMatching: z.number().optional() })
    .optional()
    .catch(undefined),
});

const money = (value: number, hourly: boolean): string =>
  hourly
    ? `$${Number.isInteger(value) ? value : value.toFixed(2)}`
    : value >= 1000
      ? `$${Math.round(value / 1000)}k`
      : `$${value}`;

/** "$18–$23 an hour", "$86k–$143k": the posted range, or nothing. */
export function postedPay(
  compensation:
    | {
        min?: number | null | undefined;
        max?: number | null | undefined;
        period?: string | null | undefined;
        provenance?: string | null | undefined;
      }
    | null
    | undefined,
): string | null {
  if (!compensation || compensation.provenance !== "disclosed") {
    return null;
  }
  const { min, max, period } = compensation;
  const hourly = period === "hour";
  const unit = hourly ? " an hour" : period === "year" ? " a year" : "";
  if (min && max && min !== max) {
    return `${money(min, hourly)}–${money(max, hourly)}${unit}`;
  }
  const one = min ?? max;
  return one ? `${money(one, hourly)}${unit}` : null;
}

export interface FoundRole {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly pay: string | null;
  readonly url: string;
}

/**
 * Buffalo's open roles matching what was typed, from the public index. Waits
 * for a pause in typing; empty for fewer than two letters or a failed read.
 */
export function useRoleSearch(query: string): {
  roles: readonly FoundRole[];
  total: number;
  /** What the roles answer: a read that lags the typing isn't shown as its match. */
  query: string;
} {
  const term = query.trim();
  const [found, setFound] = useState<{
    roles: readonly FoundRole[];
    total: number;
    query: string;
  }>({ roles: [], total: 0, query: "" });
  useEffect(() => {
    if (term.length < 2) {
      return undefined;
    }
    let live = true;
    const wait = window.setTimeout(() => {
      clientRequest<unknown>(`/api/jobs?limit=5&q=${encodeURIComponent(term)}`)
        .then((raw) => {
          const body = jobsReadSchema.parse(raw);
          if (live) {
            setFound({
              query: term,
              total: body.pagination?.totalMatching ?? body.jobs.length,
              roles: body.jobs.map((job) => ({
                id: job.id,
                title: job.title,
                employer: job.employer ?? "",
                pay: postedPay(job.compensation),
                url: job.applicationUrl ?? job.url ?? "/jobs",
              })),
            });
          }
        })
        .catch(() => {
          if (live) {
            setFound({ roles: [], total: 0, query: term });
          }
        });
    }, 180);
    return () => {
      live = false;
      window.clearTimeout(wait);
    };
  }, [term]);
  return found.query === term ? found : { roles: [], total: 0, query: term };
}
