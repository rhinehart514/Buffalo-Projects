"use client";

import { AnimatePresence } from "motion/react";
import { useState, type CSSProperties } from "react";

import { ColumnHead } from "./chrome/ColumnHead";
import { CommitStrip } from "./CommitStrip";
import enter from "./Enter.module.css";
import styles from "./Instrument.module.css";
import { pictureMorph, projectPath } from "./paths";
import { AddCheck, ResultCellView, ResultPanel } from "./Results";
import { LevelMenu } from "./SharePopover";
import { StageCell } from "./StageParts";
import { broughtWords, type ProjectRow, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";
import list from "./WorkspaceList.module.css";
import { listRows } from "./WorkspaceModel";

import { Link } from "@/components/common/Link";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";

type Opened = {
  readonly row: string;
  /** A result opens as "result:<key>". */
  readonly part: `result:${string}`;
} | null;

/** A row's place in line, which is how long it waits before it arrives. */
function nth(index: number): CSSProperties {
  // SAFETY: a custom property is a valid style key that React's type omits.
  return { "--i": index } as CSSProperties;
}

function Row({
  row,
  index,
  nowMs,
  results,
  opened,
  onOpen,
  actions,
}: {
  row: ProjectRow;
  index: number;
  nowMs: number;
  results: TableModel["results"];
  opened: Opened;
  onOpen: (next: Opened) => void;
  actions: ProfileActions;
}) {
  const mine = opened?.row === row.id ? opened.part : null;
  const toggle = (part: NonNullable<Opened>["part"]) =>
    onOpen(mine === part ? null : { row: row.id, part });
  const brought = broughtWords(row);
  return (
    <div
      className={styles["row"]}
      role="row"
      data-open={mine !== null}
      style={nth(index)}
    >
      <div className={styles["project"]} role="rowheader">
        <Thumb
          name={row.name}
          picture={row.picture}
          mark={row.icon}
          morph={row.projectId ? pictureMorph(row) : undefined}
        />
        <Link href={projectPath(row)} className={styles["name"]}>
          {row.name}
        </Link>
        {brought ? <span className={styles["label"]}>{brought}</span> : null}
        {row.owner ? (
          <span className={styles["ownedBy"]}>
            <Face person={row.owner} size={18} />
          </span>
        ) : null}
      </div>
      <div className={styles["stageCell"]} role="cell">
        {row.product ? <StageCell product={row.product} /> : null}
      </div>
      <div className={styles["sharedCell"]} role="cell">
        {row.projectId && row.sharing.level ? (
          <LevelMenu row={row} actions={actions} />
        ) : null}
      </div>
      <div className={styles["activityCell"]} role="cell">
        <CommitStrip days={row.commitsDaily} nowMs={nowMs} label={false} />
      </div>
      {results.map((column, at) => {
        const cell = row.results[at];
        return (
          <div
            key={column.key}
            className={styles["resultCell"]}
            role="cell"
            data-label={column.label}
          >
            {cell && (row.projectId || row.owner) ? (
              <ResultCellView
                cell={cell}
                column={column}
                project={row.name}
                open={mine === `result:${column.key}`}
                onToggle={() => toggle(`result:${column.key}`)}
              />
            ) : null}
          </div>
        );
      })}
      <div role="cell" aria-hidden className={styles["resultSpacer"]} />
      {/* What floats under the row still belongs to one of its cells. */}
      <div className={styles["floats"]} role="cell">
        <AnimatePresence mode="wait" initial={false}>
          {mine?.startsWith("result:")
            ? (() => {
                const key = mine.slice("result:".length);
                const at = results.findIndex((column) => column.key === key);
                const column = results[at];
                const cell = row.results[at];
                return column && cell ? (
                  <ResultPanel
                    key={mine}
                    cell={cell}
                    column={column}
                    row={row}
                    actions={actions}
                    onClose={() => onOpen(null)}
                  />
                ) : null;
              })()
            : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * Results: every project laid out by what its checks say, one column a
 * check. Reached from the Projects list and from a connection's panel
 * (/app?display=results). A cell opens its runs under the row; + asks the
 * team's agent for a new column.
 */
export function ProjectsScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const [opened, setOpened] = useState<Opened>(null);
  const [addingCheck, setAddingCheck] = useState(false);
  const rows = listRows(model.rows);
  const unchecked = model.results.length === 0;

  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <Link href="/app" className={list["quiet"]}>
            <Icon name="chevronLeft" size={14} />
            Projects
          </Link>
          <h1 className={styles["title"]}>Results</h1>
        </div>
      </div>
      {unchecked ? (
        <p className={styles["muted"]}>Nothing checked yet.</p>
      ) : null}
      <div
        className={cn(styles["table"], styles["resultsTable"], enter["view"])}
        role="table"
        aria-label="Your projects by result"
        data-empty-results={unchecked ? "" : undefined}
        // SAFETY: a custom property is a valid style key that React's type omits.
        style={{ "--results": model.results.length } as CSSProperties}
      >
        <div className={styles["columns"]} role="row">
          {["Project", "Stage", "Who can see", "Commits, 30 days"].map(
            (label) => (
              <span key={label} role="columnheader">
                {label}
              </span>
            ),
          )}
          {model.results.map((column) => (
            <span
              key={column.key}
              role="columnheader"
              className={styles["resultHead"]}
            >
              {column.connection ? (
                <ColumnHead column={column} />
              ) : (
                <>
                  <span>{column.label}</span>
                  <span className={styles["mono"]}>
                    {column.by}
                    {column.unchecked ? " · unchecked" : ""}
                  </span>
                </>
              )}
            </span>
          ))}
          <span role="columnheader" className={styles["addColumn"]}>
            <button
              type="button"
              className={styles["quiet"]}
              data-size="small"
              aria-label={unchecked ? undefined : "Add a column"}
              aria-expanded={addingCheck}
              onClick={() => {
                // One popover at a time: "Add a column" closes a result's.
                setOpened(null);
                setAddingCheck((on) => !on);
              }}
            >
              <Icon name="plus" size={14} />
              {/* With no columns yet, the plus says what it adds. */}
              {unchecked ? "Add a column" : null}
            </button>
            <AnimatePresence>
              {addingCheck ? (
                <AddCheck
                  key="add"
                  rows={rows}
                  actions={actions}
                  onClose={() => setAddingCheck(false)}
                />
              ) : null}
            </AnimatePresence>
          </span>
        </div>
        {rows.map((row, index) => (
          <Row
            key={row.id}
            row={row}
            index={index}
            nowMs={model.nowMs}
            results={model.results}
            opened={opened}
            onOpen={(next) => {
              // One popover at a time: a row's panel closes "Add a column".
              if (next) {
                setAddingCheck(false);
              }
              setOpened(next);
            }}
            actions={actions}
          />
        ))}
      </div>
      {rows.length === 0 ? (
        <p className={styles["muted"]}>No projects yet.</p>
      ) : null}
    </>
  );
}
