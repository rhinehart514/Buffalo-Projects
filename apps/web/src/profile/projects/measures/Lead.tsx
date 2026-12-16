"use client";

import { useMemo } from "react";

import { needsOf, needWords } from "./needs";
import styles from "./ProjectsTable.module.css";
import { percent, times, weekWord } from "./words";

import { Link } from "@/components/common/Link";
import { ShareArea, useClock, WeekBars } from "@/components/patterns/Chart";
import {
  deltaOf,
  EmptySlot,
  EvidenceBody,
  Figure,
  LeadRow,
} from "@/components/patterns/Instrument";
import { Skeleton } from "@/components/ui/Skeleton";
import { FILLS_LIVE } from "@/profile/marks";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The lead row across every project (12/14): four figures, each with its
 * chart. On the one clock: hovering a week in any chart, or stepping to it
 * with the arrow keys, restates every figure for that week; at rest they say
 * now. Each carries its change against the week before, and its number says
 * what it is made of: the projects behind it.
 */

const WEEKS = 12;
const LEAD_CHART = 40;

type Reads =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly value: Readonly<Record<string, ProjectReadings>>;
    };

/** Weeks with no progress read in the fourteen days to that week's end. */
function quietByWeek(rs: readonly ProjectReadings[]): number[] {
  return Array.from({ length: WEEKS }, (_, w) => {
    const end = w * 7 + 6;
    if (end < QUIET_DAYS - 1) {
      return 0;
    }
    return rs.filter(
      (r) =>
        !r.measures.days.slice(end - QUIET_DAYS + 1, end + 1).some(Boolean),
    ).length;
  });
}

interface Said {
  readonly label: string;
  readonly head: string;
  readonly records: readonly {
    readonly key: string;
    readonly title: string;
    readonly when: string;
    readonly href: string | null;
  }[];
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

const TWO_WEEKS_MS = 14 * 86_400_000;

export function Lead({
  projects,
  readings,
  onPeek,
}: {
  projects: readonly YourProject[];
  readings: Reads;
  /** A project named in what needs you: open it in Peek. */
  onPeek?: (projectId: string) => void;
}) {
  const { week } = useClock();
  const measured = useMemo(() => {
    if (readings.status !== "ready") {
      return [];
    }
    return projects.flatMap((item) => {
      const r = readings.value[item.project.id];
      // Only projects with a source that reports progress count here.
      return r && r.reports.progress ? [{ item, r }] : [];
    });
  }, [projects, readings]);

  if (readings.status === "loading") {
    return (
      <div className={styles["leadWide"]}>
        <LeadRow label="Across your projects" busy>
          {[
            "Moving this week",
            "Went live",
            "Agent help",
            "Quiet 2+ weeks",
          ].map((label) => (
            <Figure
              key={label}
              label={label}
              empty={<Skeleton variant="block" />}
            />
          ))}
        </LeadRow>
      </div>
    );
  }
  if (!measured.length) {
    return null;
  }
  // Out of every project, measured or not: the sidebar's count.
  const n = projects.length;
  // A change against the week before means nothing until two weeks exist.
  const firstKept = projects
    .map((item) => (item.since ? Date.parse(item.since) : Number.NaN))
    .filter((at) => !Number.isNaN(at))
    .sort((a, b) => a - b)[0];
  const twoWeeks =
    firstKept !== undefined && Date.now() - firstKept >= TWO_WEEKS_MS;
  const from = measured[0]!.r.from;
  // The week the clock is on, or this week.
  const w = week ?? WEEKS - 1;
  const at = week === null ? null : weekWord(from, w);

  const moving = Array.from(
    { length: WEEKS },
    (_, i) =>
      measured.filter(({ r }) => (r.measures.weekDays[i] ?? 0) > 0).length,
  );
  const movers = measured.filter(({ r }) => (r.measures.weekDays[w] ?? 0) > 0);

  // Went live sums only projects with a source that can say so.
  const going = measured.filter(({ r }) => r.reports.live);
  const live = Array.from({ length: WEEKS }, (_, i) =>
    sum(going.map(({ r }) => r.measures.happened[i]?.live ?? 0)),
  );
  const liveAll = sum(live);
  const wentLive = going
    .map(({ item, r }) => ({
      item,
      n:
        week === null
          ? sum(r.measures.happened.map((h) => h.live))
          : (r.measures.happened[w]?.live ?? 0),
    }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);

  const helped = measured.filter(({ r }) => r.agentHelp.overall !== null);
  const commits = Array.from({ length: WEEKS }, (_, i) =>
    sum(helped.map(({ r }) => r.agentHelp.commits[i] ?? 0)),
  );
  const agentCommits = Array.from({ length: WEEKS }, (_, i) =>
    sum(helped.map(({ r }) => r.agentHelp.agentCommits[i] ?? 0)),
  );
  const share = commits.map((c, i) => (c ? (agentCommits[i] ?? 0) / c : null));
  const helpAll = sum(commits) ? sum(agentCommits) / sum(commits) : null;
  const helpNow = week === null ? helpAll : (share[w] ?? null);
  const byAgent = new Map<string, number>();
  for (const { r } of helped) {
    for (const a of r.agentHelp.agents) {
      byAgent.set(a.agent, (byAgent.get(a.agent) ?? 0) + a.commits);
    }
  }

  const quiet = quietByWeek(measured.map(({ r }) => r));
  const quietNow = measured.filter(({ r }) => r.quiet).length;
  const quietAt = week === null ? quietNow : (quiet[w] ?? 0);
  const stillQuiet = measured
    .filter(({ r }) => r.quiet)
    .sort((a, b) => (b.r.sinceEvidence ?? 0) - (a.r.sinceEvidence ?? 0));

  const names = (rows: readonly { item: YourProject; n?: number }[]) =>
    rows.slice(0, 4).map(({ item, n: count }) => ({
      key: item.project.id,
      title: item.project.name,
      when: count === undefined ? "" : String(count),
      href: item.project.path,
    }));
  const prior = twoWeeks && w > 0 ? w - 1 : null;
  const tip = (said: Said) => ({
    label: said.label,
    body: <EvidenceBody head={said.head} records={said.records} />,
  });
  const ev = {
    moving: tip({
      label: `Moving, ${moving[w] ?? 0} of ${n}: which projects`,
      head: `${moving[w] ?? 0} of ${n} had progress ${at ? at.toLowerCase() : "this week"}`,
      records: names(
        movers.map(({ item, r }) => ({ item, n: r.measures.weekDays[w] ?? 0 })),
      ).map((x) => ({ ...x, when: `${x.when}d` })),
    }),
    live: tip({
      label: "Went live: by project",
      head: `${times(week === null ? liveAll : (live[w] ?? 0), "day")} went live${at ? `, ${at.toLowerCase()}` : " in 12 weeks"}`,
      records: names(wentLive).map((x) => ({ ...x, when: `${x.when}d` })),
    }),
    help: tip({
      label: "Agent help: by agent",
      head: `${sum(agentCommits)} of ${sum(commits)} saved with an agent${
        byAgent.size
          ? `: ${[...byAgent]
              .sort((a, b) => b[1] - a[1])
              .map(([agent, count]) => `${agent} ${count}`)
              .join(", ")}`
          : ""
      }`,
      records: [],
    }),
    quiet: tip({
      label: "Quiet 2+ weeks: which projects",
      head: `${quietNow} of ${n} quiet two weeks or more`,
      records: names(
        stillQuiet.map(({ item, r }) => ({ item, n: r.sinceEvidence ?? 0 })),
      ).map((x) => ({ ...x, when: `${x.when}d` })),
    }),
  };

  const quietWords = quietNow ? `${quietNow} quiet 2+ weeks` : "none quiet";
  const line = [
    `${moving[w] ?? 0} of ${n} moving`,
    going.length ? `went live ${times(liveAll, "day")} in 12 weeks` : null,
    quietWords,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <NeedsLine
        projects={measured.map(({ item }) => item)}
        read={readings.status === "ready" ? readings.value : {}}
        moving={moving[WEEKS - 1] ?? 0}
        n={n}
        onPeek={onPeek}
      />
      <p className={styles["leadLine"]}>{line}</p>
      <div className={styles["leadWide"]}>
        <LeadRow label="Across your projects" announce={at}>
          <Figure
            label="Moving"
            when={at}
            evidence={ev.moving}
            value={String(moving[w] ?? 0)}
            unit={`of ${n}`}
            delta={prior === null ? null : deltaOf(moving[w], moving[prior])}
            chart={
              <WeekBars
                label={`Moving: ${moving[w] ?? 0} of ${n} projects had progress ${at ?? "this week"}.`}
                values={moving}
                max={n}
                height={LEAD_CHART}
                tip={(i) => ({
                  when: weekWord(from, i),
                  value: `${moving[i] ?? 0} of ${n} moving`,
                })}
              />
            }
          />
          <Figure
            label="Went live"
            when={at}
            evidence={ev.live}
            value={String(week === null ? liveAll : (live[w] ?? 0))}
            unit={week === null ? "days in 12 weeks" : "days"}
            delta={
              prior === null
                ? null
                : week === null
                  ? {
                      text: `+${live[w] ?? 0} this week`,
                      label: `${times(live[w] ?? 0, "day")} this week`,
                    }
                  : deltaOf(live[w], live[prior])
            }
            empty={
              going.length ? undefined : <EmptySlot sources={FILLS_LIVE} />
            }
            chart={
              <WeekBars
                label={`Went live: ${times(liveAll, "day")} something went live across your projects in twelve weeks.`}
                values={live}
                height={LEAD_CHART}
                tip={(i) => ({
                  when: weekWord(from, i),
                  value: `${times(live[i] ?? 0, "day")} went live`,
                })}
              />
            }
          />
          <Figure
            label="Agent help"
            when={at}
            evidence={ev.help}
            value={percent(helpNow)}
            unit={helpNow === null ? undefined : "of saved work"}
            delta={
              prior === null || share[w] == null || share[prior] == null
                ? null
                : deltaOf(
                    Math.round((share[w] ?? 0) * 100),
                    Math.round((share[prior] ?? 0) * 100),
                    "pts",
                  )
            }
            empty={
              helped.length ? undefined : (
                <EmptySlot sources={[{ name: "github", label: "GitHub" }]} />
              )
            }
            chart={
              <ShareArea
                label={`Agent help: ${percent(helpAll)} of the work saved across your repositories had an AI agent as co-author.`}
                values={share}
                height={LEAD_CHART}
                tip={(i) => ({
                  when: weekWord(from, i),
                  value:
                    share[i] === null || share[i] === undefined
                      ? "Nothing saved"
                      : `${percent(share[i] ?? null)} · ${agentCommits[i] ?? 0} of ${commits[i] ?? 0}`,
                })}
              />
            }
          />
          <Figure
            label="Quiet 2+ weeks"
            when={at}
            evidence={ev.quiet}
            value={String(quietAt)}
            unit={`of ${n}`}
            tone={quietAt ? "warn" : undefined}
            delta={prior === null ? null : deltaOf(quiet[w], quiet[prior])}
            chart={
              <WeekBars
                label={`Quiet two weeks or more: ${quietNow} of ${n} projects.`}
                values={quiet}
                max={n}
                tone="base"
                warn={quiet.map((_, i) => i === WEEKS - 1 && quietNow > 0)}
                height={LEAD_CHART}
                tip={(i) => ({
                  when: weekWord(from, i),
                  value:
                    i * 7 + 6 < QUIET_DAYS - 1
                      ? "Too early to tell"
                      : `${quiet[i] ?? 0} of ${n} quiet 2+ weeks`,
                })}
              />
            }
          />
        </LeadRow>
      </div>
    </>
  );
}

/** How many needs are named before "and 2 more". */
const NAMED = 3;

/**
 * What needs you, before any figure (12/16): the projects whose own sources
 * say they slowed or are about to go quiet, each opening in Peek, and what
 * happens next. When nothing does, it says so once.
 */
function NeedsLine({
  projects,
  read,
  moving,
  n,
  onPeek,
}: {
  projects: readonly YourProject[];
  read: Readonly<Record<string, ProjectReadings>>;
  moving: number;
  n: number;
  onPeek?: ((projectId: string) => void) | undefined;
}) {
  const needs = needsOf(
    projects.map((item) => item.project.id),
    read,
  );
  const byId = new Map(projects.map((item) => [item.project.id, item]));
  if (!needs.length) {
    return (
      <p className={styles["needs"]} data-calm="">
        <span className={styles["needsLead"]}>Nothing needs you.</span> {moving}{" "}
        of {n} moved this week.
      </p>
    );
  }
  const named = needs.slice(0, NAMED);
  const more = needs.length - named.length;
  return (
    <p className={styles["needs"]}>
      <span className={styles["needsLead"]}>Needs you:</span>{" "}
      {named.map((need, index) => {
        const item = byId.get(need.id);
        if (!item) {
          return null;
        }
        return (
          <span key={need.id}>
            {index ? " " : null}
            <Link
              href={item.project.path}
              className={styles["needsName"]}
              onClick={(event) => {
                if (
                  !onPeek ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.button !== 0
                ) {
                  return;
                }
                event.preventDefault();
                onPeek(need.id);
              }}
            >
              {item.project.name}
            </Link>{" "}
            {needWords(need)}.
          </span>
        );
      })}
      {more ? ` And ${more} more.` : null}
    </p>
  );
}
