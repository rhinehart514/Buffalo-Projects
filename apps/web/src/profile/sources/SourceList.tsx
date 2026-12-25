"use client";

import { useState } from "react";

import { openInstead, type Opening } from "./CoverageMap";
import { needsYou, STATE_WORD } from "./SourcePanel";
import styles from "./sources.module.css";

import { Link } from "@/components/common/Link";
import { DayStrip } from "@/components/patterns/Chart";
import {
  BrandMark,
  ChartCell,
  ChartRow,
  ChartTable,
  RowHead,
} from "@/components/patterns/Instrument";
import { SourceStamp } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { kindMark, kindMarks } from "@/profile/marks";
import { dayWord, times } from "@/profile/projects/measures/words";
import type { SourceRow } from "@/projectRecord/connectors/connect";

/*
 * Every source, read nightly: its logo, its project, the days it wrote
 * evidence over twelve weeks, and when it was last read (SourceStamp).
 * Sources that need you lead; healthy ones fold behind one line once there
 * are more than a few.
 */

/** Rows shown before healthy sources fold behind one line. */
const SHOWN = 5;
const COLUMNS = [
  { key: "project", label: "Project" },
  { key: "days", label: "Days read" },
  { key: "read", label: "Last read" },
] as const;

export interface ListedSource {
  readonly row: SourceRow;
  /** Pieces of evidence it wrote each day, oldest first; null before reads. */
  readonly days: readonly number[] | null;
  /** The window's first day, for the chart's chip. */
  readonly from: string | null;
}

function DaysChart({ source }: { source: ListedSource }) {
  const { days, from, row } = source;
  if (!days || !from) {
    return null;
  }
  const active = days.filter(Boolean).length;
  return (
    <DayStrip
      label={`${row.label}: wrote evidence on ${times(active, "day")} in twelve weeks.`}
      values={days}
      height={20}
      title={row.label}
      tip={(d) => ({
        when: dayWord(from, d),
        value: days[d] ? times(days[d] ?? 0, "piece") : "Nothing read",
      })}
    />
  );
}

function active(source: ListedSource): number {
  return source.days?.filter(Boolean).length ?? -1;
}

/** A repository's own name; its owner is the same on every row. */
function shortLabel(row: SourceRow): string {
  return row.kind === "repo"
    ? (row.label.split("/").at(-1) ?? row.label)
    : row.label;
}

function Stamp({ row }: { row: SourceRow }) {
  if (needsYou(row)) {
    return <span className={styles["stateWord"]}>{STATE_WORD[row.state]}</span>;
  }
  return <SourceStamp from={row.label} checkedAt={row.lastReadAt} look="row" />;
}

export function SourceList({
  sources,
  paths,
  phone,
  onOpen,
}: {
  sources: readonly ListedSource[];
  /** Each project's page, where a source's name links. */
  paths: Readonly<Record<string, string>>;
  phone: boolean;
  onOpen: (opening: Opening) => void;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const needing = sources.filter((s) => needsYou(s.row));
  // Busiest first, so what folds is what reads least.
  const healthy = sources
    .filter((s) => !needsYou(s.row))
    .sort((a, b) => active(b) - active(a));
  const room = Math.max(0, SHOWN - needing.length);
  const fold = !unfolded && healthy.length > room + 1;
  const shown = fold
    ? [...needing, ...healthy.slice(0, room)]
    : [...needing, ...healthy];
  const folded = fold ? healthy.slice(room) : [];
  const open = (row: SourceRow) =>
    onOpen({ projectId: row.projectId, connector: row.connector });
  const foldLine = fold ? (
    <Button
      variant="ghost"
      size="sm"
      aria-expanded={false}
      onClick={() => setUnfolded(true)}
    >
      <span className={styles["foldMarks"]}>
        {kindMarks(folded.map((s) => s.row.kind)).map((mark) => (
          <BrandMark
            key={mark.name}
            name={mark.name}
            label={mark.label}
            size={12}
          />
        ))}
      </span>
      {folded.length} more reading
    </Button>
  ) : null;

  if (!sources.length) {
    return null;
  }

  if (phone) {
    return (
      <section className={styles["listSection"]} aria-label="Read nightly">
        <h2 className={styles["sectionLabel"]}>Read nightly</h2>
        <ul className={styles["phoneSources"]}>
          {shown.map((s) => {
            const mark = kindMark(s.row.kind);
            return (
              <li
                key={s.row.sourceId}
                data-needs={needsYou(s.row) ? "" : undefined}
              >
                <BrandMark name={mark.name} label={mark.label} size={20} />
                <Link
                  href={paths[s.row.projectId] ?? PROJECTS_PATH}
                  className={styles["phoneSourceName"]}
                  onClick={(event) => openInstead(event, () => open(s.row))}
                >
                  <span>{shortLabel(s.row)}</span>
                  <span className={styles["phoneSourceProject"]}>
                    {s.row.projectName}
                  </span>
                </Link>
                <Stamp row={s.row} />
              </li>
            );
          })}
        </ul>
        {foldLine}
      </section>
    );
  }

  return (
    <section className={styles["listSection"]} aria-label="Read nightly">
      <h2 className={styles["sectionLabel"]}>Read nightly</h2>
      <ChartTable
        caption="Every source, the days it wrote evidence over twelve weeks, and when it was last read"
        head="Source"
        columns={COLUMNS}
      >
        {shown.map((s) => {
          const mark = kindMark(s.row.kind);
          return (
            <ChartRow
              key={s.row.sourceId}
              onOpen={() => open(s.row)}
              head={
                <RowHead
                  glyph={
                    <BrandMark name={mark.name} label={mark.label} size={20} />
                  }
                  name={
                    <Link
                      href={paths[s.row.projectId] ?? PROJECTS_PATH}
                      className={styles["open"]}
                      onClick={(event) => openInstead(event, () => open(s.row))}
                    >
                      {shortLabel(s.row)}
                    </Link>
                  }
                />
              }
            >
              <td className={styles["projectCell"]}>{s.row.projectName}</td>
              <ChartCell
                value={s.days ? `${s.days.filter(Boolean).length}/84` : "–"}
              >
                <DaysChart source={s} />
              </ChartCell>
              <td className={styles["readCell"]}>
                <span className={styles["readLine"]}>
                  <Stamp row={s.row} />
                  {needsYou(s.row) && s.row.canChange && s.row.connector ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => open(s.row)}
                    >
                      Reconnect
                    </Button>
                  ) : null}
                </span>
              </td>
            </ChartRow>
          );
        })}
      </ChartTable>
      {foldLine}
    </section>
  );
}
