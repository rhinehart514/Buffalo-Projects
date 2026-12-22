"use client";

import type { KeyConnector } from "@buffalo/schema";
import { useState, type MouseEvent, type ReactNode } from "react";

import {
  COVERAGE,
  folds,
  isFilled,
  keyFor,
  marksOf,
  type ColumnKey,
  type CoverageColumn,
} from "./coverage";
import styles from "./sources.module.css";

import { Link } from "@/components/common/Link";
import { DayStrip } from "@/components/patterns/Chart";
import {
  BrandMark,
  ChartCell,
  ChartCellEmpty,
  ChartRow,
  ChartRowSpan,
  ChartTable,
  EmptySlot,
  RowHead,
  StageGlyph,
  type Marked,
} from "@/components/patterns/Instrument";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { FILLS_PROJECT, kindMarks } from "@/profile/marks";
import {
  LaneChart,
  measureViews,
  ProjectSeal,
} from "@/profile/projects/measures/charts";
import { dayWord, times } from "@/profile/projects/measures/words";
import type { YourProject } from "@/profile/public/record/ownerActions";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The coverage map (12/14): the Projects table seen from below. One row per
 * project, the same columns as Projects plus Sold and People reached; a
 * cell is the live chart its source draws, or an empty slot that names the
 * source and connects it. A project with most cells empty folds to one
 * slot. Clicking a cell or a row opens the project's panel beside it.
 */

const ROW_CHART = 28;

/** What the page opens when a cell is chosen: a project, maybe a key to paste. */
export interface Opening {
  readonly projectId: string | null;
  readonly connector: KeyConnector | null;
  /** Opened from an agent's consent link. */
  readonly asked?: boolean;
}

/**
 * A plain click on a name opens the panel; a click that asks for a new tab
 * or window still goes to the project's page.
 */
export function openInstead(event: MouseEvent, open: () => void) {
  event.stopPropagation();
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  event.preventDefault();
  open();
}

export interface CellView {
  readonly value: string;
  readonly tone?: "warn" | undefined;
  readonly chart: (height: number, title?: string) => ReactNode;
  /** An instrument drawn at its own size: the value sits to its right. */
  readonly side?: boolean;
  /** No connected source reports it: the marks of those that would. */
  readonly empty?: readonly Marked[] | undefined;
  readonly emptyWords?: string | undefined;
}

/** A filled column's value and chart: the Projects measure, drawn its way. */
export function cellView(r: ProjectReadings, key: ColumnKey): CellView {
  if (key === "sold") {
    const total = r.lanes.sold.reduce((a, b) => a + b, 0);
    return {
      value: String(total),
      side: true,
      chart: (height) => (
        <LaneChart r={r} lane="sold" label="Sold" height={height} />
      ),
    };
  }
  if (key === "reached") {
    const total = r.reached.reduce((a, b) => a + b, 0);
    return {
      value: total.toLocaleString("en-US"),
      side: true,
      chart: (height, title) => (
        <DayStrip
          label={`People reached: ${times(total, "person", "people")} in twelve weeks.`}
          values={r.reached}
          scaled
          height={height}
          title={title}
          tip={(d) => ({
            when: dayWord(r.from, d),
            value: r.reached[d]
              ? times(r.reached[d] ?? 0, "person", "people")
              : "Nobody read",
          })}
        />
      ),
    };
  }
  const view = measureViews(r).find((v) => v.key === key);
  return view
    ? {
        value: view.value,
        tone: view.tone,
        chart: view.chart,
        side: true,
        empty: view.empty,
        emptyWords: view.emptyWords,
      }
    : { value: "–", chart: () => null };
}

/** The empty slot of one cell: the marks and Connect, nothing more. */
function EmptyCell({
  column,
  item,
  owner,
  onOpen,
}: {
  column: CoverageColumn;
  item: YourProject;
  owner: boolean;
  onOpen: (opening: Opening) => void;
}) {
  const connector = keyFor(column);
  const action = !owner ? null : connector ? (
    <Button
      variant="ghost"
      size="xs"
      aria-label={`Connect ${marksOf(column)[0]?.label ?? "a source"} to ${item.project.name}`}
      onClick={() => onOpen({ projectId: item.project.id, connector })}
    >
      Connect
    </Button>
  ) : (
    <ButtonLink
      href={item.project.path}
      render={<Link href={item.project.path} />}
      variant="ghost"
      size="xs"
      aria-label={`Add a repository or site to ${item.project.name}`}
    >
      Connect
    </ButtonLink>
  );
  return <EmptySlot compact sources={marksOf(column)} action={action} />;
}

/** The marks of what feeds a project, after its name. */
function FedMarks({ r }: { r: ProjectReadings | undefined }) {
  if (!r || !r.connected.length) {
    return null;
  }
  return (
    <>
      {kindMarks(r.connected).map((mark) => (
        <BrandMark
          key={mark.name}
          name={mark.name}
          label={`From ${mark.label}`}
          size={12}
        />
      ))}
    </>
  );
}

/** A project with nothing (or nearly nothing) read: one slot for the row. */
function FoldedSlot({
  item,
  r,
  owner,
  onOpen,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  owner: boolean;
  onOpen: (opening: Opening) => void;
}) {
  const missing = r
    ? FILLS_PROJECT.filter(
        (mark) => !kindMarks(r.connected).some((m) => m.name === mark.name),
      )
    : FILLS_PROJECT;
  return (
    <EmptySlot
      sources={missing}
      action={
        owner ? (
          <Button
            variant="secondary"
            size="xs"
            onClick={() =>
              onOpen({ projectId: item.project.id, connector: null })
            }
          >
            Connect a source
          </Button>
        ) : null
      }
    />
  );
}

export function CoverageTable({
  projects,
  read,
  loading,
  owners,
  open,
  onOpen,
}: {
  projects: readonly YourProject[];
  read: Readonly<Record<string, ProjectReadings>>;
  loading: boolean;
  owners: ReadonlySet<string>;
  open: string | null;
  onOpen: (opening: Opening) => void;
}) {
  return (
    <ChartTable
      caption="Each project's charts: filled where a connected source reads it, empty where a source would"
      head="Project"
      columns={COVERAGE}
    >
      {projects.map((item) => {
        const r = read[item.project.id];
        const owner = owners.has(item.project.id);
        const connected = r?.connected ?? [];
        return (
          <ChartRow
            key={item.project.id}
            selected={item.project.id === open}
            onOpen={() =>
              onOpen({ projectId: item.project.id, connector: null })
            }
            head={
              <RowHead
                glyph={
                  r && r.connected.length ? (
                    <ProjectSeal r={r} name={item.project.name} />
                  ) : (
                    <StageGlyph stage={item.project.stage} />
                  )
                }
                name={
                  <Link
                    href={item.project.path}
                    className={styles["open"]}
                    onClick={(event) =>
                      openInstead(event, () =>
                        onOpen({ projectId: item.project.id, connector: null }),
                      )
                    }
                  >
                    {item.project.name}
                  </Link>
                }
                marks={<FedMarks r={r} />}
              />
            }
          >
            {loading && !r ? (
              COVERAGE.map((column) => (
                <td key={column.key}>
                  <Skeleton variant="text" />
                </td>
              ))
            ) : !r || folds(connected) ? (
              <ChartRowSpan span={COVERAGE.length}>
                <FoldedSlot item={item} r={r} owner={owner} onOpen={onOpen} />
              </ChartRowSpan>
            ) : (
              COVERAGE.map((column) => {
                if (!isFilled(column, connected)) {
                  return (
                    <td key={column.key} className={styles["emptyCell"]}>
                      <EmptyCell
                        column={column}
                        item={item}
                        owner={owner}
                        onOpen={onOpen}
                      />
                    </td>
                  );
                }
                const view = cellView(r, column.key);
                if (view.empty) {
                  return (
                    <ChartCellEmpty
                      key={column.key}
                      sources={view.empty}
                      words={view.emptyWords}
                    />
                  );
                }
                return (
                  <ChartCell
                    key={column.key}
                    value={view.value}
                    tone={view.tone}
                    side={Boolean(view.side)}
                  >
                    {view.chart(ROW_CHART, item.project.name)}
                  </ChartCell>
                );
              })
            )}
          </ChartRow>
        );
      })}
    </ChartTable>
  );
}

/**
 * A project's cells as named tiles (a phone row, the panel): the chart where
 * a source reads it, the source's mark where none does, and outlined blue
 * where the key being pasted would fill it.
 */
export function CoverageTiles({
  item,
  r,
  fills = [],
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  fills?: readonly ColumnKey[];
}) {
  const connected = r?.connected ?? [];
  return (
    <ul
      className={styles["tiles"]}
      aria-label={`${item.project.name}: what each chart reads`}
    >
      {COVERAGE.map((column) => {
        const filled = r ? isFilled(column, connected) : false;
        const fill = fills.includes(column.key);
        const read = filled && r ? cellView(r, column.key) : null;
        const view = read?.empty ? null : read;
        return (
          <li
            key={column.key}
            className={styles["tile"]}
            data-state={view ? "read" : fill ? "fill" : "empty"}
            data-tone={view?.tone}
          >
            <span className={styles["tileName"]}>{column.label}</span>
            {view ? (
              <>
                <span className={styles["tileValue"]}>{view.value}</span>
                {view.chart(24, item.project.name)}
              </>
            ) : (
              <span className={styles["tileEmpty"]}>
                {fill ? (
                  <Icon name="plus" size={14} />
                ) : (
                  marksOf(column).map((mark) => (
                    <BrandMark
                      key={mark.name}
                      name={mark.name}
                      label={
                        fill
                          ? `${mark.label} fills it`
                          : `From ${mark.label}, not connected`
                      }
                      size={12}
                    />
                  ))
                )}
                {fill ? <span className="sr-only">Fills it</span> : null}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** On a phone: each project's tiles, three projects deep, the rest on ask. */
export function CoverageList({
  projects,
  read,
  loading,
  owners,
  onOpen,
}: {
  projects: readonly YourProject[];
  read: Readonly<Record<string, ProjectReadings>>;
  loading: boolean;
  owners: ReadonlySet<string>;
  onOpen: (opening: Opening) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? projects : projects.slice(0, 3);
  return (
    <div className={styles["phoneMap"]}>
      <ul className={styles["phoneRows"]} aria-label="What each project reads">
        {shown.map((item) => {
          const r = read[item.project.id];
          const owner = owners.has(item.project.id);
          return (
            <li key={item.project.id}>
              <Link
                href={item.project.path}
                className={styles["phoneOpen"]}
                onClick={(event) =>
                  openInstead(event, () =>
                    onOpen({ projectId: item.project.id, connector: null }),
                  )
                }
              >
                <RowHead
                  glyph={
                    r && r.connected.length ? (
                      <ProjectSeal r={r} name={item.project.name} />
                    ) : (
                      <StageGlyph stage={item.project.stage} />
                    )
                  }
                  name={item.project.name}
                  marks={<FedMarks r={r} />}
                />
              </Link>
              {loading && !r ? (
                <Skeleton variant="block" />
              ) : !r || folds(r.connected) ? (
                <FoldedSlot item={item} r={r} owner={owner} onOpen={onOpen} />
              ) : (
                <CoverageTiles item={item} r={r} />
              )}
            </li>
          );
        })}
      </ul>
      {projects.length > shown.length ? (
        <Button variant="ghost" size="sm" onClick={() => setAll(true)}>
          {times(projects.length - shown.length, "more project")}
        </Button>
      ) : null}
    </div>
  );
}
