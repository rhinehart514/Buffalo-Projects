"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import styles from "./Instrument.module.css";
import { FLOAT, Icon, Key, Move, useReturnFocus, useSay } from "./parts";
import type { ResultCell, ResultColumn } from "./resultsModel";
import type { ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const TREND_W = 110;
const TREND_H = 16;

/** The runs as one line: oldest at the left, the latest at the right. */
function trendPath(
  values: readonly number[],
  width: number,
  height: number,
): string {
  if (values.length < 2) {
    return "";
  }
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const step = width / (values.length - 1);
  return values
    .map((value, index) => {
      const x = Math.round(index * step * 10) / 10;
      const y =
        Math.round((height - 2 - ((value - low) / span) * (height - 4)) * 10) /
        10;
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

/** One result: the number, which way it moved, its last runs, and one line about it. */
export function ResultCellView({
  cell,
  column,
  project,
  open,
  onToggle,
}: {
  cell: ResultCell;
  column: ResultColumn;
  project: string;
  open: boolean;
  onToggle: () => void;
}) {
  // While something is happening to the result, say that instead of the trend.
  const busy =
    cell.state === "running" ||
    cell.state === "fixing" ||
    cell.state === "failed";
  const path = busy ? "" : trendPath(cell.trend, TREND_W, TREND_H);
  return (
    <button
      type="button"
      className={styles["result"]}
      data-state={cell.state}
      data-tone={cell.tone}
      aria-expanded={open}
      aria-label={`${column.label} for ${project}: ${cell.value}${cell.delta ? `, ${cell.delta.text} ${cell.delta.tone === "good" ? "better" : "worse"}` : ""}. ${cell.sub}`}
      onClick={onToggle}
    >
      <span className={styles["resultTop"]}>
        <span
          className={styles["resultValue"]}
          data-word={/\d/.test(cell.value) ? undefined : "true"}
        >
          {cell.value}
        </span>
        {cell.delta ? (
          <span className={styles["resultDelta"]} data-tone={cell.delta.tone}>
            <span aria-hidden>{cell.delta.tone === "good" ? "▲ " : "▼ "}</span>
            {cell.delta.text}
          </span>
        ) : null}
      </span>
      {path ? (
        <svg
          className={styles["resultTrend"]}
          viewBox={`0 0 ${TREND_W} ${TREND_H}`}
          aria-hidden
          data-tone={cell.delta?.tone === "bad" ? "bad" : undefined}
        >
          <path d={path} />
        </svg>
      ) : (
        <span className={styles["resultSub"]}>{cell.sub}</span>
      )}
    </button>
  );
}

/**
 * A result opened under its row: every run as a line, what was found, where
 * it came from and who ran it, and the two things anyone can do about it.
 */
export function ResultPanel({
  cell,
  column,
  row,
  actions,
  onClose,
}: {
  cell: ResultCell;
  column: ResultColumn;
  row: ProjectRow;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const say = useSay();
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  const [working, setWorking] = useState<string | undefined>();
  const repo = row.projectId;
  const path = trendPath(cell.trend, 360, 96);
  const handOff = async (kind: "fix" | "check") => {
    if (!repo) {
      return;
    }
    setWorking(kind === "fix" ? "Handing it over" : "Asking for a run");
    try {
      await actions.handOff({
        repo,
        kind,
        analysis: column.key,
        problem:
          kind === "fix"
            ? cell.detail || `${column.label} is ${cell.value}`
            : undefined,
      });
      say({
        text:
          kind === "fix"
            ? "Your agent has the fix."
            : "Your agent will run it.",
      });
      onClose();
    } catch {
      say({
        text:
          kind === "fix"
            ? "Couldn’t hand the fix to your agent. Try again."
            : "Couldn’t ask your agent for a run. Try again.",
      });
    } finally {
      setWorking(undefined);
    }
  };
  const busy = cell.state === "running" || cell.state === "fixing";
  return (
    <m.div
      ref={panel}
      className={`${styles["panel"]} ${styles["resultPanel"]}`}
      role="dialog"
      aria-label={`${column.label} for ${row.name}`}
      {...FLOAT}
    >
      <div className={styles["resultHistory"]}>
        <p className={styles["resultBig"]}>
          <span>{cell.value}</span>
          <span className={styles["mono"]}>
            {cell.max ? `/${cell.max} ` : ""}
            {column.label}
            {cell.delta ? ` · ${cell.delta.text} since the run before` : ""}
          </span>
        </p>
        {path ? (
          <svg
            className={styles["resultLine"]}
            viewBox="0 0 360 96"
            aria-hidden
          >
            <path d={path} />
          </svg>
        ) : null}
        <p className={styles["mono"]}>
          {cell.trend.length > 1 ? `${cell.trend.length} runs` : cell.sub}
        </p>
      </div>
      <div className={styles["resultFound"]}>
        <p className={styles["statement"]}>
          {cell.detail ||
            (cell.state === "none"
              ? `Nothing has run ${column.label} on ${row.name} yet.`
              : "No finding was written with this run.")}
        </p>
        {cell.nextStep ? (
          <p className={styles["resultNext"]}>{cell.nextStep}</p>
        ) : null}
        <p className={styles["mono"]}>
          {[
            cell.runBy,
            cell.unchecked ? "unchecked" : null,
            cell.says ? `says ${cell.says}` : null,
            cell.source,
          ]
            .filter(Boolean)
            .join(" · ") || "no source yet"}
        </p>
        {row.owner ? (
          <p className={styles["mono"]}>
            {row.owner.name}’s project · only they can hand it to their agent
          </p>
        ) : null}
        <div className={styles["resultMoves"]} hidden={row.owner !== null}>
          {cell.state !== "none" ? (
            <Move
              hint="↵"
              working={working}
              disabled={busy}
              onClick={() => void handOff("fix")}
            >
              {cell.state === "fixing"
                ? "Your agent has it"
                : "Hand the fix to your agent"}
            </Move>
          ) : null}
          <button
            type="button"
            className={styles["quiet"]}
            disabled={busy || working !== undefined}
            onClick={() => void handOff("check")}
          >
            {cell.state === "none" ? `Run ${column.label}` : "Run again"}
          </button>
          <button
            type="button"
            className={styles["quiet"]}
            data-size="small"
            aria-label="Close"
            onClick={onClose}
          >
            <Key>esc</Key>
          </button>
        </div>
      </div>
    </m.div>
  );
}

/**
 * A new column: ask the team's own agent to run a skill on every project.
 * Its results come back as a column; anything else that can post a result
 * makes one the same way.
 */
export function AddCheck({
  rows,
  actions,
  onClose,
}: {
  rows: readonly ProjectRow[];
  actions: ProfileActions;
  onClose: () => void;
}) {
  const say = useSay();
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // Closing gives focus back to "Add a column". Focus moves in only after
  // that has noted where it came from.
  useReturnFocus(panel);
  useEffect(() => field.current?.focus(), []);
  const [key, setKey] = useState("");
  const [working, setWorking] = useState<string | undefined>();
  const clean = key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const projects = rows.flatMap((row) =>
    row.projectId ? [row.projectId] : [],
  );
  const run = async () => {
    if (clean.length < 2 || projects.length === 0) {
      return;
    }
    setWorking("Asking");
    try {
      await Promise.all(
        projects.map((repo) =>
          actions.handOff({ repo, kind: "check", analysis: clean }),
        ),
      );
      say({
        text: `Your agent will run ${clean} on ${projects.length} projects.`,
      });
      onClose();
    } catch {
      say({ text: `Couldn’t ask your agent to run ${clean}. Try again.` });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <m.div
      ref={panel}
      className={`${styles["panel"]} ${styles["addCheck"]}`}
      role="dialog"
      aria-label="Add a column"
      {...FLOAT}
    >
      <label className={styles["field"]}>
        <Icon name="plus" size={16} />
        <input
          ref={field}
          aria-label="Skill to run"
          value={key}
          placeholder="A skill to run: search, a11y, uptime"
          onChange={(event) => setKey(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void run();
            }
            if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <Key>↵</Key>
      </label>
      <p className={styles["mono"]}>
        your agent runs it on each project and posts a result · anything that
        can post a result to /api/project-import/checks adds a column the same
        way
      </p>
      <div className={styles["resultMoves"]}>
        <Move
          hint="↵"
          working={working}
          disabled={clean.length < 2}
          onClick={() => void run()}
        >
          {clean.length >= 2
            ? `Run ${clean} on ${projects.length}`
            : "Run it on every project"}
        </Move>
      </div>
    </m.div>
  );
}
