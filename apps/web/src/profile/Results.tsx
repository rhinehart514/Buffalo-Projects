"use client";

import { m } from "motion/react";
import { Link } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import { Choice } from "./Choice";
import styles from "./Instrument.module.css";
import { useReturnFocus } from "./parts";
import {
  addedSaid,
  addFailed,
  checkKeyOf,
  type ResultCell,
  type ResultColumn,
} from "./resultsModel";
import type { ProjectRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { useTeamAgentSkills } from "@/agentSkills/useTeamAgentSkills";
import { FLOAT } from "@/components/motion/float";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";

/** What an empty cell is, said plainly. */
const EMPTY_CELL =
  "Not run on this project yet. Open it to ask your agent to run it.";
const EMPTY_HINT = "ask your agent";

const TREND_W = 110;
const TREND_H = 16;

/** The runs as one line: oldest at the left, the latest at the right. */
export function trendPath(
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
      aria-label={
        cell.state === "none"
          ? `${column.label} for ${project}: not run yet. ${EMPTY_CELL}`
          : `${column.label} for ${project}: ${cell.value ? `${cell.value}${cell.delta ? `, ${cell.delta.text} ${cell.delta.tone === "good" ? "better" : "worse"}` : ""}. ` : ""}${cell.sub}`
      }
      title={cell.state === "none" ? EMPTY_CELL : undefined}
      onClick={onToggle}
    >
      {cell.value ? (
        <span className={styles["resultTop"]}>
          <span
            className={styles["resultValue"]}
            data-word={/\d/.test(cell.value) ? undefined : "true"}
          >
            {/* A word reads as one ("Pass"); a figure stays as it came ("4.1 s"). */}
            {/\d/.test(cell.value)
              ? cell.value
              : cell.value.charAt(0).toUpperCase() + cell.value.slice(1)}
          </span>
          {cell.delta ? (
            <span className={styles["resultDelta"]} data-tone={cell.delta.tone}>
              {/* The arrow is the sign; the word says better or worse, so colour is never alone. */}
              <span aria-hidden>{cell.delta.up ? "▲ " : "▼ "}</span>
              {cell.delta.text}{" "}
              {cell.delta.tone === "good" ? "better" : "worse"}
            </span>
          ) : null}
        </span>
      ) : null}
      {path ? (
        <svg
          className={styles["resultTrend"]}
          viewBox={`0 0 ${TREND_W} ${TREND_H}`}
          preserveAspectRatio="none"
          aria-hidden
          data-tone={cell.delta?.tone === "bad" ? "bad" : undefined}
        >
          <path d={path} />
        </svg>
      ) : cell.state === "none" ? (
        // Said again, in full, when it is pointed at or focused.
        <span
          className={styles["resultSub"]}
          data-empty=""
          title={`${cell.sub}. ${EMPTY_CELL}`}
        >
          <span data-idle="">{cell.sub}</span>
          <span data-hint="">{EMPTY_HINT}</span>
        </span>
      ) : (
        <span className={styles["resultSub"]} title={cell.sub}>
          {cell.sub}
        </span>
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
        irreversible: true,
      });
      onClose();
    } catch {
      say({
        text:
          kind === "fix"
            ? "Couldn’t hand the fix to your agent. Try again."
            : "Couldn’t ask your agent for a run. Try again.",
        keep: true,
        irreversible: true,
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
          <span>{cell.value || "—"}</span>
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
          {cell.state !== "none" && !column.connection ? (
            <Button
              variant="move"
              hint="↵"
              working={working}
              disabled={busy}
              onClick={() => void handOff("fix")}
            >
              {cell.state === "fixing"
                ? "Your agent has it"
                : "Hand the fix to your agent"}
            </Button>
          ) : null}
          {column.connection ? (
            // Outside systems are read from Connections, not by your agent.
            <Link href="/app/settings#sources" className={styles["quiet"]}>
              Read now
            </Link>
          ) : (
            <button
              type="button"
              className={styles["quiet"]}
              disabled={busy || working !== undefined}
              onClick={() => void handOff("check")}
            >
              {cell.state === "none" ? `Run ${column.label}` : "Run again"}
            </button>
          )}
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
 * A new column: ask the team's own agent to run a check on every project.
 * Its results come back as a column; anything else that holds the person's
 * key and can post a result makes one the same way.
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
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // Closing gives focus back to "Add a column". Focus moves in only after
  // that has noted where it came from.
  useReturnFocus(panel);
  useEffect(() => field.current?.focus(), []);
  const [key, setKey] = useState("");
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const clean = checkKeyOf(key);
  const projects = rows.flatMap((row) =>
    row.projectId ? [row.projectId] : [],
  );
  // The team's agent skills that fill a column come first, narrowed by what is
  // typed. A failed read is the same as none: free text still works.
  const offered = useTeamAgentSkills();
  const typed = key.trim().toLowerCase();
  const choices =
    offered.status === "ready"
      ? offered.skills
          .filter(
            (skill) =>
              skill.column !== null &&
              (typed === "" ||
                `${skill.name} ${skill.description}`
                  .toLowerCase()
                  .includes(typed)),
          )
          .slice(0, 5)
      : [];
  const run = async (chosen?: string) => {
    const analysis = chosen ?? clean;
    // Enter on a slow answer is not a second ask.
    if (working || analysis.length < 2) {
      return;
    }
    if (projects.length === 0) {
      setProblem("Add a project first. A check runs on your projects.");
      return;
    }
    setProblem(null);
    setWorking("Asking");
    try {
      await actions.handOffMany({ repos: projects, analysis });
      say({ text: addedSaid(analysis), irreversible: true });
      onClose();
    } catch (cause) {
      setProblem(addFailed(analysis, cause));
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
      {choices.length > 0 ? (
        <div
          className={styles["choices"]}
          role="group"
          aria-label="Agent skills"
        >
          {choices.map((skill) => (
            <Choice
              key={skill.name}
              name={skill.name}
              what={skill.description}
              disabled={working !== undefined}
              onPick={() => void run(skill.column?.key)}
            />
          ))}
        </div>
      ) : null}
      <label className={styles["field"]}>
        <Icon name="plus" size={16} />
        <input
          ref={field}
          aria-label="Check to run"
          aria-invalid={problem ? true : undefined}
          value={key}
          placeholder="A check to run: search, a11y, uptime"
          onChange={(event) => {
            setKey(event.target.value);
            setProblem(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void run();
            }
            if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <Key>↵</Key>
      </label>
      {problem ? (
        <p className={styles["muted"]} role="alert">
          {problem}
        </p>
      ) : null}
      <p className={styles["mono"]}>
        your agent runs it on each project and posts a result · any script or
        agent with your key can post one ·{" "}
        <Link href="/app/settings#sources" className={styles["quiet"]}>
          How
        </Link>
      </p>
      <div className={styles["resultMoves"]}>
        <Button
          variant="move"
          hint="↵"
          working={working}
          disabled={clean.length < 2}
          onClick={() => void run()}
        >
          {clean.length >= 2
            ? `Run ${clean} on ${projects.length}`
            : "Run it on every project"}
        </Button>
      </div>
    </m.div>
  );
}
