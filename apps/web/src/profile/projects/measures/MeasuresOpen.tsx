"use client";

import { useEffect } from "react";

import { LaneChart, type MeasureView } from "./charts";
import styles from "./MeasuresOpen.module.css";
import {
  dateWord,
  FORMULAS,
  LANE_WORDS,
  times,
  type MeasureKey,
} from "./words";

import { Link } from "@/components/common/Link";
import {
  BrandMark,
  EmptySlot,
  EvidenceBody,
  Figure,
  StageLadder,
  type StageName,
} from "@/components/patterns/Instrument";
import { ButtonLink } from "@/components/ui/Button";
import { FILLS_STAGE, kindMark, type Marked } from "@/profile/marks";
import { readingsKey, readReadings, useHeldReads } from "@/profile/ownerData";
import { peekOwnerRead } from "@/profile/ownerReads";
import type { ProjectReadings } from "@/projectRecord/readings";
import { useAuthStore } from "@/stores/authStore";

/*
 * One project's measures as the project page and its Peek both draw them:
 * the Stage ladder dated from evidence, the twelve-week timeline with a lane
 * per kind of evidence, and each measure as a Figure. Peek is the same
 * pieces at a smaller size, so opening the page never changes what you read.
 */

export type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly value: ProjectReadings | null };

/** One project's readings, read for its own page. */
export function useProjectReadings(projectId: string) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  useHeldReads();
  useEffect(() => {
    if (uid) {
      void readReadings(uid, [projectId]);
    }
  }, [uid, projectId]);
  const held = peekOwnerRead<ProjectReadings | null>(
    uid,
    readingsKey(projectId),
  );
  const read: Read = held.at
    ? { status: "ready", value: held.value ?? null }
    : held.error
      ? { status: "failed" }
      : { status: "loading" };
  return {
    read,
    again: () => {
      if (uid) {
        void readReadings(uid, [projectId], null, { force: true });
      }
    },
  };
}

/** Where sources are connected: the Sources page. */
export const SOURCES_HREF = "/sources";

/** The four that lead a project, then the rest, in the table's order. */
export const LEAD_KEYS: readonly MeasureKey[] = [
  "health",
  "days",
  "happened",
  "agents",
];
export const REST_KEYS: readonly MeasureKey[] = [
  "pace",
  "sessions",
  "when",
  "quiet",
];

/** A measure as a Figure: its name, value, unit and chart, the same everywhere. */
export function MeasureFigure({
  view,
  height,
  title,
  noted = false,
}: {
  view: MeasureView;
  height: number;
  title?: string;
  /** The one-line formula under the chart (the project page). */
  noted?: boolean;
}) {
  return (
    <Figure
      label={FORMULAS[view.key].name}
      value={view.value}
      unit={
        view.marks?.length ? (
          <span className={styles["marks"]}>
            with
            {view.marks.map((mark) => (
              <BrandMark
                key={mark.name + mark.label}
                name={mark.name}
                label={mark.label}
              />
            ))}
          </span>
        ) : (
          view.sub
        )
      }
      tone={view.tone}
      chart={view.chart(height, title)}
      note={noted ? FORMULAS[view.key].line : undefined}
      empty={
        view.empty ? (
          <EmptySlot sources={view.empty} words={view.emptyWords} />
        ) : undefined
      }
      evidence={
        view.empty
          ? undefined
          : {
              label: view.evidence.label,
              body: (
                <EvidenceBody
                  head={view.evidence.head}
                  records={view.evidence.records}
                />
              ),
            }
      }
    />
  );
}

/**
 * People using it: a count only a visitor counter or analytics source
 * writes, so until one is connected it is the slot that names them.
 */
export function UsedFigure({
  r,
  height,
  noted = false,
}: {
  r: ProjectReadings;
  height: number;
  noted?: boolean;
}) {
  const counted = r.lanes.used.reduce((a, b) => a + b, 0);
  const sources = FILLS_STAGE.used ?? [];
  return (
    <Figure
      label="People using it"
      value={counted ? String(counted) : undefined}
      unit={counted ? "counts in 12 weeks" : undefined}
      chart={
        counted ? (
          <LaneChart
            r={r}
            lane="used"
            label="People using it"
            height={height}
          />
        ) : undefined
      }
      empty={
        counted ? undefined : (
          <EmptySlot
            sources={sources}
            action={
              <ButtonLink
                href={SOURCES_HREF}
                render={<Link href={SOURCES_HREF} />}
                variant="secondary"
                size="xs"
              >
                Connect
              </ButtonLink>
            }
          />
        )
      }
      note={noted ? "visitors read from a counter" : undefined}
    />
  );
}

/** Which rung each skeleton slot proves. */
const RUNG_SLOTS: Readonly<Partial<Record<StageName, readonly string[]>>> = {
  building: ["commits", "shop"],
  live: ["live", "answers"],
  used: ["counted"],
  paid: ["sold"],
};

/** The ladder, each reached rung dated by the evidence that filled it. */
export function ProjectLadder({
  stage,
  r,
  compact = false,
}: {
  stage: StageName;
  r: ProjectReadings | undefined;
  compact?: boolean;
}) {
  const reached: Partial<
    Record<StageName, { readonly at: string; readonly mark: Marked }>
  > = {};
  const slots = r?.skeleton.flatMap((track) => track.slots) ?? [];
  for (const [rung, ids] of Object.entries(RUNG_SLOTS) as [
    StageName,
    readonly string[],
  ][]) {
    const first = slots
      .filter((slot) => ids.includes(slot.id) && slot.evidence)
      .map((slot) => slot.evidence!)
      .sort((a, b) => a.at.localeCompare(b.at))[0];
    if (first) {
      reached[rung] = { at: first.at, mark: kindMark(first.sourceKind) };
    }
  }
  return (
    <StageLadder
      stage={stage}
      reached={reached}
      fills={FILLS_STAGE}
      compact={compact}
    />
  );
}

/** The lanes that can't fill without a source of their own. */
const LANE_FILLS: Readonly<
  Partial<Record<keyof ProjectReadings["lanes"], readonly Marked[]>>
> = {
  used: FILLS_STAGE.used ?? [],
  sold: FILLS_STAGE.paid ?? [],
};

/**
 * Twelve weeks, a lane per kind of evidence, one crosshair through all of
 * them. A lane no source can fill yet is the slot that names its sources.
 */
export function ProjectTimeline({
  r,
  height,
  title,
  compact = false,
}: {
  r: ProjectReadings;
  height: number;
  title?: string;
  compact?: boolean;
}) {
  const lanes = (Object.keys(LANE_WORDS) as (keyof typeof LANE_WORDS)[]).filter(
    (lane) =>
      lane === "made" || lane in LANE_FILLS || r.lanes[lane].some((n) => n > 0),
  );
  const total = r.lanes.made.reduce((a, b) => a + b, 0);
  return (
    <section
      className={styles["timeline"]}
      data-compact={compact ? "" : undefined}
      aria-label={`Twelve weeks: ${times(total, "piece")} of progress read`}
    >
      {compact ? null : (
        <p className={styles["head"]}>
          <span>Twelve weeks</span>
          <span className={styles["range"]}>
            {dateWord(r.from, 0)} – {dateWord(r.from, 83)}
          </span>
        </p>
      )}
      {lanes.map((lane) => {
        const empty = !r.lanes[lane].some((n) => n > 0) && LANE_FILLS[lane];
        return (
          <div key={lane} className={styles["lane"]}>
            <span className={styles["laneName"]}>{LANE_WORDS[lane]}</span>
            {empty ? (
              <span className={styles["laneEmpty"]}>
                <EmptySlot sources={empty} />
              </span>
            ) : (
              <LaneChart
                r={r}
                lane={lane}
                label={
                  title ? `${title}, ${LANE_WORDS[lane]}` : LANE_WORDS[lane]
                }
                height={height}
              />
            )}
          </div>
        );
      })}
      <div className={styles["lane"]} aria-hidden="true">
        <span />
        <span className={styles["axis"]}>
          <span>{dateWord(r.from, 0)}</span>
          <span>{dateWord(r.from, 42)}</span>
          <span>Today</span>
        </span>
      </div>
    </section>
  );
}
