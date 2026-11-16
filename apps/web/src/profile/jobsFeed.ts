"use client";

// The newest jobs in Buffalo, read from the public index for the signed-in
// screens (This week, Jobs). Quietly empty when the read fails.

import { useEffect, useState } from "react";
import { z } from "zod";

import { interestClient } from "@/interest/client";
import type { InterestMatch } from "@/interest/contracts";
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

export interface NewJob {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly place: string;
  readonly url: string;
  /** The employer's own mark from its careers site, served from our origin. */
  readonly mark: string | null;
  /** Pay only as the employer posted it; nothing estimated. */
  readonly pay: string | null;
  /** The posting's own words about pay and experience, when it has them. */
  readonly payQuote: string | null;
  readonly experienceQuote: string | null;
  /** "Full time", as the posting says. */
  readonly type: string | null;
  /** YYYY-MM-DD. */
  readonly posted: string | null;
  readonly deadline: string | null;
}

/** A quoted line from a posting, without its list marks. */
function clean(quote: string | null | undefined): string | null {
  const text = quote
    ?.replace(/^[\s*•-]+/gm, "")
    .replace(/\s*\n\s*/g, " · ")
    .trim();
  return text ? text : null;
}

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

/** The newest jobs in Buffalo, read from the public index. Quietly empty on failure. */
export function useNewJobs(
  limit = 4,
): { jobs: readonly NewJob[]; total: number } | null {
  const [read, setRead] = useState<{
    jobs: readonly NewJob[];
    total: number;
  } | null>(null);
  useEffect(() => {
    // A view that shows no feed asks for none.
    if (limit <= 0) {
      return undefined;
    }
    let live = true;
    // The marks manifest is its own chunk: it loads beside the read, not
    // with the page.
    Promise.all([
      clientRequest<unknown>(`/api/jobs?limit=${limit}`),
      import("@/data/job-source-images").then(
        (marks) =>
          new Map<string, string>(
            marks.JOB_SOURCE_IMAGES.map((entry) => [
              entry.sourceId,
              entry.localPath,
            ]),
          ),
        () => new Map<string, string>(),
      ),
    ])
      .then(([raw, marks]) => {
        const body = jobsReadSchema.parse(raw);
        if (!live) {
          return;
        }
        setRead({
          total: body.pagination?.totalMatching ?? 0,
          jobs: body.jobs.map((job) => ({
            id: job.id,
            title: job.title,
            employer: job.employer ?? "",
            mark: (job.sourceId && marks.get(job.sourceId)) || null,
            pay: postedPay(job.compensation),
            payQuote: clean(job.facts?.pay?.quote),
            experienceQuote: clean(job.facts?.experience?.quote),
            type: job.employmentType
              ? job.employmentType.replace(/_/g, " ")
              : null,
            posted: job.postedAt?.slice(0, 10) ?? null,
            deadline: job.deadline?.slice(0, 10) ?? null,
            place: (job.location?.display ?? "")
              .replace(/, US$/, "")
              .replace(/, NY$/, ""),
            url: job.applicationUrl ?? job.url ?? "/jobs",
          })),
        });
      })
      // A failed read is an empty one, so a screen waiting on it moves on.
      .catch(() => {
        if (live) {
          setRead({ jobs: [], total: 0 });
        }
      });
    return () => {
      live = false;
    };
  }, [limit]);
  return read;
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

/**
 * New listings for what the person asked to be told about ("Tell me about the
 * next one", "Tell me when it opens"). Answered in the app, so it holds with
 * or without email. Quietly empty when the read fails.
 */
export function useInterestMatches(): readonly InterestMatch[] {
  const [matches, setMatches] = useState<readonly InterestMatch[]>([]);
  useEffect(() => {
    let live = true;
    interestClient
      .matches()
      .then((found) => {
        if (live) {
          setMatches(found);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return matches;
}
