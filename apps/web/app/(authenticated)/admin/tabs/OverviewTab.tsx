"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  AdminSection,
  AdminStatus,
  relativeTime,
} from "../components/AdminAtoms";
import { AdminSeries, byDateAscending } from "../components/AdminSeries";
import { adminHref, type AdminPlace } from "../sections";

import { Link } from "@/components/common/Link";
import { Freshness } from "@/components/ui/Freshness";
import { StatusWord } from "@/components/ui/StatusWord";
import { OutboundClickReportSchema } from "@/lib/outboundClickReport";
import { cn } from "@/lib/utils";
import { getIdToken } from "@/services/http/getIdToken";
import { DAY_MS } from "@/time/duration";

/** A read that failed says so; it never stands in as a zero. */
type Read<T> =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "ready"; value: T };

/** One read: its address, the shape it must have, and what we keep of it. */
interface AdminRead<S, T> {
  readonly path: string;
  readonly schema: z.ZodType<S>;
  readonly select: (body: S, response: Response) => T;
  /** Public reads go without the admin token. */
  readonly signed?: boolean;
}

function useAdminRead<S, T>({
  path,
  schema,
  select,
  signed = true,
}: AdminRead<S, T>): [Read<T>, () => void] {
  const [read, setRead] = useState<Read<T>>({ state: "loading" });
  const parser = useRef({ schema, select });
  const load = useCallback(async () => {
    setRead({ state: "loading" });
    try {
      const token = signed ? await getIdToken() : null;
      if (signed && !token) {
        throw new Error("missing admin session");
      }
      const response = await fetch(path, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      setRead({
        state: "ready",
        value: parser.current.select(
          parser.current.schema.parse(await response.json()),
          response,
        ),
      });
    } catch {
      setRead({ state: "failed" });
    }
  }, [path, signed]);
  useEffect(() => {
    void load();
  }, [load]);
  return [read, () => void load()];
}

const coverageSchema = z.object({
  coverage: z.object({
    snapshotGeneratedAt: z.string().nullable().optional(),
    healthySourceCount: z.number(),
    failedSourceCount: z.number(),
    staleSourceCount: z.number(),
    quarantinedSourceCount: z.number(),
    activePostingCount: z.number(),
  }),
});
const logsSchema = z.object({
  data: z.object({
    logs: z.array(
      z.object({
        message: z.string(),
        createdAt: z.string().nullable(),
      }),
    ),
  }),
});

const adoptionSchema = z.object({
  data: z.object({
    weeks: z
      .array(
        z.object({
          start: z.string(),
          evidenceBuilders: z.number(),
          evidenceBuildersBeyondNightly: z.number(),
          sharedOpens: z.number(),
          sharesOpened: z.number(),
        }),
      )
      .min(1),
    fourStraightWeeks: z.number(),
    target: z.object({ builders: z.number(), by: z.string() }),
  }),
});
type Adoption = z.infer<typeof adoptionSchema>["data"];

const READS = {
  coverage: {
    path: "/api/jobs?limit=1",
    schema: coverageSchema,
    select: (body: z.infer<typeof coverageSchema>) => body.coverage,
    signed: false,
  },
  claims: {
    path: "/api/admin/organization-claims",
    schema: z.object({ claims: z.array(z.object({})) }),
    select: (body: { claims: object[] }) => body.claims.length,
  },
  inbox: {
    path: "/api/admin/inbox",
    schema: z.object({ messages: z.array(z.object({})) }),
    select: (body: { messages: object[] }) => body.messages.length,
  },
  sources: {
    path: "/api/admin/event-sources",
    schema: z.object({ sources: z.array(z.object({})) }),
    select: (body: { sources: object[] }) => body.sources.length,
  },
  reports: {
    path: "/api/admin/job-reports?days=7",
    schema: z.object({ data: z.object({ total: z.number() }) }),
    select: (body: { data: { total: number } }) => body.data.total,
  },
  errors: {
    path: "/api/admin/logs?category=error",
    schema: logsSchema,
    select: (body: z.infer<typeof logsSchema>) => body.data.logs,
  },
  crons: {
    path: "/api/admin/logs?category=cron",
    schema: logsSchema,
    select: (body: z.infer<typeof logsSchema>) => body.data.logs,
  },
  clicks: {
    path: "/api/admin/outbound-clicks",
    schema: z.object({ data: OutboundClickReportSchema }),
    select: (body: { data: z.infer<typeof OutboundClickReportSchema> }) =>
      body.data,
  },
  adoption: {
    path: "/api/admin/adoption",
    schema: adoptionSchema,
    select: (body: z.infer<typeof adoptionSchema>) => body.data,
  },
  // The list itself is the Users section's; here only its skipped count.
  skipped: {
    path: "/api/admin/builders",
    schema: z.array(z.object({})),
    select: (_body: object[], response: Response) =>
      Number(response.headers.get("x-skipped-records") ?? 0),
  },
} as const;

const shortDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

interface Waiting {
  readonly key: string;
  readonly place: AdminPlace;
  readonly label: string;
  readonly read: Read<number>;
  /** What the count is, said after it: "waiting to be let in". */
  readonly what: string;
  /** What would put something here, said when there is nothing. */
  readonly quiet: string;
  readonly retry: () => void;
}

/**
 * Admin's landing: what is waiting on you, whether the data is fresh, and
 * what is moving. Every line opens the section that holds it.
 */
export function OverviewTab() {
  const [coverage, retryCoverage] = useAdminRead(READS.coverage);
  const [claims, retryClaims] = useAdminRead(READS.claims);
  const [inbox, retryInbox] = useAdminRead(READS.inbox);
  const [sources, retrySources] = useAdminRead(READS.sources);
  const [reports, retryReports] = useAdminRead(READS.reports);
  const [errors, retryErrors] = useAdminRead(READS.errors);
  const [crons, retryCrons] = useAdminRead(READS.crons);
  const [clicks, retryClicks] = useAdminRead(READS.clicks);
  const [skipped, retrySkipped] = useAdminRead(READS.skipped);
  const [adoption, retryAdoption] = useAdminRead(READS.adoption);
  const [now] = useState(() => Date.now());

  const map = <T, U>(read: Read<T>, to: (value: T) => U): Read<U> =>
    read.state === "ready" ? { state: "ready", value: to(read.value) } : read;
  const errorsToday = map(
    errors,
    (logs) =>
      logs.filter(
        (log) => log.createdAt && now - Date.parse(log.createdAt) < DAY_MS,
      ).length,
  );

  const waiting: Waiting[] = [
    {
      key: "stewardship",
      place: "stewardship",
      label: "Stewardship",
      read: claims,
      what: "organization requests to review",
      quiet: "No requests. They come from an organization's own page.",
      retry: retryClaims,
    },
    {
      key: "inbox",
      place: "events",
      label: "Event inbox",
      read: inbox,
      what: "forwarded newsletters and tips to read",
      quiet: "Empty. Forwarded newsletters and tips land here.",
      retry: retryInbox,
    },
    {
      key: "sources",
      place: "events",
      label: "Event sources",
      read: sources,
      what: "calendar sources to approve",
      quiet: "None waiting. Organizers submit them from their page.",
      retry: retrySources,
    },
    {
      key: "reports",
      place: "job-reports",
      label: "Job reports",
      read: reports,
      what: "reports on listings in the last 7 days",
      quiet: "No one reported a listing this week.",
      retry: retryReports,
    },
    {
      key: "errors",
      place: "logs",
      label: "Errors",
      read: errorsToday,
      what: "errors logged in the last 24 hours",
      quiet: "No errors logged in the last 24 hours.",
      retry: retryErrors,
    },
    {
      key: "unreadable",
      place: "users",
      label: "Unreadable records",
      read: skipped,
      what: "builder records that fail to parse and are left out of lists",
      quiet: "Every builder record reads.",
      retry: retrySkipped,
    },
  ];
  const needsYou = waiting.filter(
    (item) => item.read.state === "ready" && item.read.value > 0,
  ).length;

  return (
    <>
      <AdminSection
        id="overview-waiting"
        title="Needs you"
        count={
          waiting.every((item) => item.read.state !== "loading")
            ? needsYou
            : undefined
        }
      >
        <ul className="border-t border-line">
          {waiting.map((item) => (
            <WaitingRow key={item.key} item={item} />
          ))}
        </ul>
      </AdminSection>

      <AdminSection id="overview-builders" title="Builder side">
        {adoption.state === "ready" ? (
          <BuilderSide adoption={adoption.value} />
        ) : (
          <div className="border-t border-line pt-4">
            <ReadLine
              read={adoption}
              retry={retryAdoption}
              what="the builder side"
            />
          </div>
        )}
      </AdminSection>

      <AdminSection id="overview-fresh" title="Freshness">
        <ul className="border-t border-line">
          <JobsIndexRow read={coverage} now={now} retry={retryCoverage} />
          <LastRunRow read={crons} now={now} retry={retryCrons} />
        </ul>
      </AdminSection>

      <AdminSection id="overview-moving" title="Moving">
        <div className="grid gap-8 border-t border-line pt-4">
          <div className="grid min-w-0 content-start gap-2">
            <Link
              href={adminHref("clicks")}
              className="w-max text-body font-medium text-ink hover:underline"
            >
              Outbound clicks
            </Link>
            {clicks.state === "ready" ? (
              <AdminSeries
                points={byDateAscending(clicks.value.days).map((day) => ({
                  label: shortDay(day.date),
                  value: day.total,
                  flagged: day.spike,
                }))}
                unit={["click", "clicks"]}
                empty="No clicks in 30 days. It moves when someone follows an apply or source link."
                caption={`${clicks.value.total.toLocaleString("en-US")} clicks to employers and organizers in the last ${clicks.value.days.length} days`}
              />
            ) : (
              <ReadLine read={clicks} retry={retryClicks} what="clicks" />
            )}
          </div>
        </div>
      </AdminSection>
    </>
  );
}

const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/**
 * The two weekly numbers docs/product.md says decide the builder side, and
 * the February 28 test, non-admins only. Counts, never names.
 */
function BuilderSide({ adoption }: { adoption: Adoption }) {
  const current = adoption.weeks.at(-1)!;
  const rows = [
    {
      key: "evidence",
      label: "Updated from evidence",
      value: current.evidenceBuilders,
      what: `builders whose record a connected source updated in the last 7 days; ${current.evidenceBuildersBeyondNightly} beyond the nightly site check`,
      quiet:
        "No builder's record moved from a commit, release, deploy or site check this week.",
    },
    {
      key: "opens",
      label: "Shared links opened",
      value: current.sharedOpens,
      what: `opens by the person a project was sent to in the last 7 days, across ${current.sharesOpened} shared ${current.sharesOpened === 1 ? "project" : "projects"}`,
      quiet: "Nobody opened a builder's shared project this week.",
    },
    {
      key: "streak",
      label: "Four straight weeks",
      value: adoption.fourStraightWeeks,
      what: `of ${adoption.target.builders} builders needed by ${longDay(adoption.target.by)}, each updated from evidence every week`,
      quiet: `None yet of the ${adoption.target.builders} needed by ${longDay(adoption.target.by)}.`,
    },
  ];
  const series = (pick: (week: Adoption["weeks"][number]) => number) =>
    adoption.weeks.map((week) => ({
      label: shortDay(week.start.slice(0, 10)),
      value: pick(week),
    }));
  return (
    <>
      <ul className="border-t border-line">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-line py-2.5 sm:grid-cols-[12rem_4rem_minmax(0,1fr)]"
          >
            <span className="truncate pl-1 text-body font-medium text-ink">
              {row.label}
            </span>
            <span
              className={cn(
                "pr-1 text-right font-display text-title tabular-nums sm:pr-0",
                row.value ? "text-ink" : "text-ink-3",
              )}
            >
              {row.value.toLocaleString("en-US")}
            </span>
            <span className="col-span-2 min-w-0 pr-1 pl-1 text-body text-ink-2 sm:col-span-1 sm:pl-0">
              {row.value ? (
                row.what
              ) : (
                <span className="text-ink-3">{row.quiet}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="grid gap-8 pt-4 sm:grid-cols-2">
        <AdminSeries
          points={series((week) => week.evidenceBuilders)}
          per="week"
          unit={["builder", "builders"]}
          empty="No builder's record moved from evidence in 8 weeks."
          caption="Builders updated from evidence, by week, last 8 weeks"
        />
        <AdminSeries
          points={series((week) => week.sharedOpens)}
          per="week"
          unit={["open", "opens"]}
          empty="No shared project was opened in 8 weeks."
          caption="Shared-link opens, by week, last 8 weeks"
        />
      </div>
    </>
  );
}

function ReadLine({
  read,
  retry,
  what,
}: {
  read: Read<unknown>;
  retry: () => void;
  what: string;
}) {
  return read.state === "failed" ? (
    <AdminStatus kind="error" onRetry={retry}>
      Could not read {what}.
    </AdminStatus>
  ) : (
    <p role="status" className="text-meta text-ink-3">
      Reading {what}…
    </p>
  );
}

function WaitingRow({ item }: { item: Waiting }) {
  const { read } = item;
  const value = read.state === "ready" ? read.value : null;
  return (
    <li className="border-b border-line">
      <Link
        href={adminHref(item.place)}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-2.5 transition-colors hover:bg-hover sm:grid-cols-[12rem_4rem_minmax(0,1fr)]"
      >
        <span className="truncate pl-1 text-body font-medium text-ink">
          {item.label}
        </span>
        <span
          className={cn(
            "pr-1 text-right font-display text-title tabular-nums sm:pr-0",
            value ? "text-ink" : "text-ink-3",
          )}
        >
          {read.state === "ready"
            ? value!.toLocaleString("en-US")
            : read.state === "failed"
              ? "?"
              : "·"}
        </span>
        <span className="col-span-2 min-w-0 pr-1 pl-1 text-body text-ink-2 sm:col-span-1 sm:pl-0">
          {read.state === "failed" ? (
            <StatusWord status="failed">Could not read</StatusWord>
          ) : read.state === "loading" ? (
            <span className="text-ink-3">Reading…</span>
          ) : value ? (
            item.what
          ) : (
            <span className="text-ink-3">{item.quiet}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

type Coverage = z.infer<typeof coverageSchema>["coverage"];

function JobsIndexRow({
  read,
  now,
  retry,
}: {
  read: Read<Coverage>;
  now: number;
  retry: () => void;
}) {
  if (read.state !== "ready") {
    return (
      <li className="border-b border-line py-2.5">
        <ReadLine read={read} retry={retry} what="the jobs index" />
      </li>
    );
  }
  const coverage = read.value;
  const at = coverage.snapshotGeneratedAt ?? null;
  // The daily refresh runs once a day; a snapshot older than a day and a
  // half means a run was missed.
  const fresh = at !== null && now - Date.parse(at) < 36 * 3_600_000;
  const broken = coverage.failedSourceCount + coverage.quarantinedSourceCount;
  return (
    <li className="grid gap-1 border-b border-line py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-4">
      <span className="flex items-center gap-2 pl-1 text-body font-medium text-ink">
        <Freshness
          state={fresh ? "current" : "stale"}
          size="sm"
          label={fresh ? "Refreshed in the last day" : "Not refreshed lately"}
        />
        Jobs index
      </span>
      <span className="text-body text-ink-2 tabular-nums">
        {at ? `Refreshed ${relativeTime(at, now)}` : "Never refreshed"}
        {" · "}
        {coverage.activePostingCount.toLocaleString("en-US")} live jobs
        {" · "}
        {coverage.healthySourceCount} sources healthy
        {broken > 0 ? (
          <>
            {", "}
            <StatusWord status="failed">{broken} failing</StatusWord>
          </>
        ) : null}
        {coverage.staleSourceCount > 0 ? (
          <>
            {", "}
            <StatusWord status="building">
              {coverage.staleSourceCount} stale
            </StatusWord>
          </>
        ) : null}
      </span>
    </li>
  );
}

function LastRunRow({
  read,
  now,
  retry,
}: {
  read: Read<{ message: string; createdAt: string | null }[]>;
  now: number;
  retry: () => void;
}) {
  if (read.state !== "ready") {
    return (
      <li className="border-b border-line py-2.5">
        <ReadLine read={read} retry={retry} what="scheduled runs" />
      </li>
    );
  }
  const last = read.value[0];
  return (
    <li className="border-b border-line">
      <Link
        href={adminHref("logs")}
        className="grid gap-1 py-2.5 transition-colors hover:bg-hover sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-4"
      >
        <span className="pl-1 text-body font-medium text-ink">
          Scheduled runs
        </span>
        <span className="min-w-0 truncate text-body text-ink-2">
          {last?.createdAt
            ? `Last ${relativeTime(last.createdAt, now)}: ${last.message}`
            : "No scheduled run has logged here yet."}
        </span>
      </Link>
    </li>
  );
}
