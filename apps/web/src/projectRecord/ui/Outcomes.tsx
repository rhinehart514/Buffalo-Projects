"use client";

import {
  fanoutRowSchema,
  recordOutcomeSchema,
  type FanoutRow,
  type RecordOutcome,
} from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import type { BriefView } from "../contracts";

import styles from "./Outcomes.module.css";
import { recordClient } from "./recordClient";
import { ago } from "./words";

import { Link } from "@/components/common/Link";
import { DetailSection } from "@/components/patterns/Detail";
import { say } from "@/components/patterns/Say/say";
import { Switch } from "@/components/ui/Switch";
import { authorizedRequest } from "@/lib/http/clientRequest";

/*
 * Two reads of work already recorded: one run across many projects as one
 * table, and what moved after each ship on a project. Before and after,
 * never why.
 */

const fanoutResponseSchema = z.object({
  rows: z.array(fanoutRowSchema),
  summary: z.string(),
});
const outcomesResponseSchema = z.object({
  outcomes: z.array(recordOutcomeSchema),
  pool: z.boolean(),
});

async function read<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
): Promise<z.output<Schema>> {
  const response = await authorizedRequest(path, { cache: "no-store" });
  return schema.parse(await response.json());
}

const STATUS_WORD: Readonly<Record<FanoutRow["status"], string>> = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  dropped: "Dropped",
  skipped: "Skipped",
};
const RESULT_WORD = { pass: "Pass", warn: "Watch", fail: "Fail" } as const;

/** One run, opened: every project's answer in one table, failures first. */
export function RunResults({
  runId,
  fallback,
}: {
  readonly runId: string;
  readonly fallback: readonly {
    readonly projectId: string;
    readonly projectName: string;
  }[];
}) {
  const [table, setTable] = useState<z.output<
    typeof fanoutResponseSchema
  > | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    read(
      `/api/projects/fanout/${encodeURIComponent(runId)}`,
      fanoutResponseSchema,
    )
      .then((next) => live && setTable(next))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [runId]);
  if (!table) {
    return (
      <ul className={styles["results"]} aria-busy={!failed}>
        {fallback.map((item) => (
          <li key={item.projectId} className={styles["result"]}>
            <span className={styles["status"]}>{failed ? "" : "Loading"}</span>
            <Link href={`/app/p/${item.projectId}`}>{item.projectName}</Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={styles["table"]}>
      <p className={styles["summary"]}>{table.summary}</p>
      <ul className={styles["results"]}>
        {table.rows.map((row) => (
          <li key={row.projectId} className={styles["result"]}>
            <span
              className={styles["status"]}
              data-result={row.result ?? row.status}
            >
              {row.result ? RESULT_WORD[row.result] : STATUS_WORD[row.status]}
            </span>
            <Link href={`/app/p/${row.projectId}`}>{row.projectName}</Link>
            {row.line ? (
              <span className={styles["line"]}>{row.line}</span>
            ) : null}
            {row.by && row.result ? (
              <span className={styles["meta"]}>
                {row.by}
                {row.at ? `, ${ago(row.at)}` : ""}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SHIP_WORD = {
  deploy: "Deploy",
  release: "Release",
  task: "Done",
} as const;

function number(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function signed(value: number): string {
  return value > 0 ? `+${number(value)}` : number(value);
}

/** The lines that moved after one ship; empty when nothing measured did. */
function movesOf(outcome: RecordOutcome): string[] {
  const measures = outcome.measures.flatMap((m) =>
    m.before && m.after && m.delta !== null && m.delta !== 0
      ? [
          `${m.name} ${number(m.before.value)} → ${number(m.after.value)}${m.unit ? ` ${m.unit}` : ""} (${signed(m.delta)})`,
        ]
      : [],
  );
  const checks = outcome.checks.map(
    (c) => `${c.name} ${RESULT_WORD[c.before]} → ${RESULT_WORD[c.after]}`,
  );
  const { before, after } = outcome.serious;
  const serious =
    before !== null && after !== null && before !== after
      ? [`Serious open work ${before} → ${after}`]
      : [];
  return [...measures, ...checks, ...serious];
}

const SHOWN = 5;

/**
 * What moved on this project after each ship in the last 90 days: its
 * measures, the checks whose result changed, serious open work. A ship still
 * inside its week says so; nothing here claims a cause.
 */
export function WhatMoved({
  view,
  reload,
}: {
  readonly view: BriefView;
  readonly reload: () => Promise<void>;
}) {
  const project = view.project;
  const [state, setState] = useState<z.output<
    typeof outcomesResponseSchema
  > | null>(null);
  const [sharing, setSharing] = useState<boolean | null>(null);
  const load = useCallback(() => {
    read(
      `/api/projects/outcomes?projectId=${encodeURIComponent(project.id)}&limit=50`,
      outcomesResponseSchema,
    )
      .then(setState)
      .catch(() => undefined);
  }, [project.id]);
  useEffect(load, [load, project.revision]);
  const ships = (state?.outcomes ?? [])
    .map((outcome) => ({ outcome, moves: movesOf(outcome) }))
    .filter((ship) => ship.moves.length > 0 || !ship.outcome.settled)
    .sort((a, b) => b.outcome.ship.at.localeCompare(a.outcome.ship.at));
  const shares = sharing ?? project.shareOutcomes;
  if (!state || (ships.length === 0 && !state.pool)) {
    return null;
  }
  return (
    <DetailSection
      id="what-moved"
      title="What moved"
      aside={
        <span className={styles["meta"]}>
          A week before and after each ship
        </span>
      }
    >
      {ships.length === 0 ? (
        <p className={styles["meta"]}>
          Nothing measured has moved after a ship yet.
        </p>
      ) : (
        <ul className={styles["ships"]}>
          {ships.slice(0, SHOWN).map(({ outcome, moves }) => (
            <li key={outcome.id} className={styles["ship"]}>
              <span className={styles["shipLine"]}>
                <span className={styles["shipKind"]}>
                  {SHIP_WORD[outcome.ship.kind]}
                </span>
                <span className={styles["shipTitle"]}>
                  {outcome.ship.title}
                </span>
                <span className={styles["meta"]}>
                  {outcome.ship.by ? `${outcome.ship.by}, ` : ""}
                  {ago(outcome.ship.at)}
                </span>
              </span>
              {moves.length ? (
                <ul className={styles["moves"]}>
                  {moves.map((move) => (
                    <li key={move} className={styles["move"]}>
                      {move}
                    </li>
                  ))}
                </ul>
              ) : null}
              {outcome.settled ? null : (
                <span className={styles["meta"]}>
                  Still inside its week; this can change.
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {state.pool ? (
        <div className={styles["share"]}>
          <span>
            Share what moved with other Buffalo builders, without names, titles
            or dates
          </span>
          <Switch
            label="Share what moved, without names"
            checked={shares}
            onChange={(next) => {
              setSharing(next);
              recordClient
                .update(project.id, {
                  expectedRevision: project.revision,
                  shareOutcomes: next,
                })
                .then(async () => {
                  say({
                    text: next ? "Sharing" : "Not sharing",
                    irreversible: true,
                  });
                  await reload();
                  setSharing(null);
                })
                .catch((error) => {
                  setSharing(null);
                  say({
                    text:
                      error instanceof Error
                        ? error.message
                        : "That didn’t go through.",
                    look: "toast",
                    tone: "failed",
                    irreversible: true,
                  });
                });
            }}
          />
        </div>
      ) : null}
    </DetailSection>
  );
}
