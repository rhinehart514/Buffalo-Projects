"use client";

import { useEffect, useState } from "react";

import {
  CrosshairProvider,
  LaneChart,
  MeasureCell,
  measureViews,
} from "./charts";
import { HealthOpen } from "./HealthOpen";
import styles from "./MeasuresOpen.module.css";
import { dateWord, FORMULAS, LANE_WORDS } from "./words";

import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { readYourReadings } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { ProjectReadings } from "@/projectRecord/readings";

type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly value: ProjectReadings | null };

/** One project's readings, read for its own page. */
export function useProjectReadings(projectId: string) {
  const [read, setRead] = useState<Read>({ status: "loading" });
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => readYourReadings(token, [projectId]))
      .catch(() => ({ ok: false as const }))
      .then((result) => {
        if (live) {
          setRead(
            result.ok
              ? { status: "ready", value: result.value[projectId] ?? null }
              : { status: "failed" },
          );
        }
      });
    return () => {
      live = false;
    };
  }, [projectId, asked]);
  return { read, again: () => setAsked((n) => n + 1) };
}

/**
 * A project's measures opened up: the one fact that heads it, a twelve-week
 * timeline with a lane per kind of evidence, then every measure large with
 * how it is worked out. One crosshair runs through all of it.
 */
export function MeasuresOpen({
  read,
  again,
  onConnect,
}: {
  read: Read;
  again: () => void;
  /** Opens Sources on this page. */
  onConnect: () => void;
}) {
  if (read.status === "loading") {
    return (
      <section
        className={styles["open"]}
        aria-busy="true"
        aria-label="Measures"
      >
        <Skeleton variant="text" />
        <Skeleton variant="block" />
      </section>
    );
  }
  if (read.status === "failed" || !read.value) {
    return (
      <section className={styles["open"]} aria-label="Measures">
        <p className={styles["quiet"]}>
          The measures didn’t load.{" "}
          <Button variant="link" size="xs" onClick={again}>
            Try again
          </Button>
        </p>
      </section>
    );
  }
  const r = read.value;
  if (!r.connected.length) {
    return (
      <section className={styles["open"]} aria-label="Measures">
        <p className={styles["focus"]}>{r.focus}</p>
        <p className={styles["quiet"]}>
          Days worked, pace, quiet stretches and the rest are read from a
          connected source, never typed.{" "}
          <Button variant="link" size="xs" onClick={onConnect}>
            Connect a source
          </Button>
        </p>
      </section>
    );
  }
  const lanes = (Object.keys(LANE_WORDS) as (keyof typeof LANE_WORDS)[]).filter(
    (lane) => lane === "made" || r.lanes[lane].some((n) => n > 0),
  );
  return (
    <CrosshairProvider>
      <section className={styles["open"]} aria-label="Measures">
        <p className={styles["focus"]}>{r.focus}</p>
        <HealthOpen health={r.health} onConnect={onConnect} />
        <div className={styles["timeline"]}>
          <h2 className={styles["head"]}>Twelve weeks</h2>
          {lanes.map((lane) => (
            <div key={lane} className={styles["lane"]}>
              <span className={styles["laneName"]}>{LANE_WORDS[lane]}</span>
              <LaneChart
                r={r}
                lane={lane}
                label={LANE_WORDS[lane]}
                height={20}
              />
            </div>
          ))}
          <div className={styles["lane"]}>
            <span />
            <span className={styles["axis"]}>
              <span>{dateWord(r.from, 0)}</span>
              <span>{dateWord(r.from, 42)}</span>
              <span>Today</span>
            </span>
          </div>
        </div>
        <div className={styles["measures"]}>
          {measureViews(r).map((view) => (
            <article key={view.key} className={styles["measure"]}>
              <MeasureCell view={view} height={64} named />
              <p className={styles["formula"]}>{FORMULAS[view.key].formula}</p>
            </article>
          ))}
        </div>
      </section>
    </CrosshairProvider>
  );
}
