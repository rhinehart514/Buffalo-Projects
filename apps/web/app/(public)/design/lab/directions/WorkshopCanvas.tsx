"use client";

import { useState } from "react";

import styles from "../DesignLab.module.css";
import { InterestSignal } from "../InterestSignal";
import {
  JOB_STATE_COPY,
  OPPORTUNITIES,
  isBlockingJobState,
  type LabSelection,
} from "../model";
import { ProjectWorkSurface } from "../ProjectWorkSurface";
import { SourceThread } from "../SourceThread";

export function WorkshopCanvas({ selection }: { selection: LabSelection }) {
  const [selected, setSelected] = useState(OPPORTUNITIES[0]!);
  const [saved, setSaved] = useState(false);

  return (
    <section className={styles["canvas"]} aria-labelledby="canvas-title">
      <header className={styles["canvasHeader"]}>
        <div>
          <p>Direction 02 / working surface</p>
          <h1 id="canvas-title">Workshop Canvas</h1>
        </div>
        <p>Choose an object. Keep its context beside the work.</p>
      </header>

      {selection.journey === "jobs" ? (
        isBlockingJobState(selection.state) ? (
          <div
            className={styles["canvasState"]}
            role={selection.state === "error" ? "alert" : "status"}
          >
            <span>Jobs / {selection.state}</span>
            <h2>{JOB_STATE_COPY[selection.state].title}</h2>
            <p>{JOB_STATE_COPY[selection.state].detail}</p>
          </div>
        ) : (
          <div className={styles["canvasGrid"]}>
            <nav aria-label="Opportunities" className={styles["objectRail"]}>
              <p>Objects / 02</p>
              {OPPORTUNITIES.map((opportunity, index) => (
                <button
                  key={opportunity.id}
                  type="button"
                  aria-pressed={selected.id === opportunity.id}
                  disabled={selection.state === "disabled"}
                  onClick={() => {
                    setSelected(opportunity);
                    setSaved(false);
                  }}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{opportunity.title}</strong>
                  <small>{opportunity.sourceCondition}</small>
                </button>
              ))}
            </nav>

            <article
              className={styles["workObject"]}
              data-emphasized={
                selection.state === "active" ||
                selection.state === "selected" ||
                undefined
              }
            >
              <p className={styles["objectMeta"]}>
                Selected opportunity · {selected.place}
              </p>
              <h2>{selected.title}</h2>
              <p className={styles["objectEmployer"]}>
                {selected.employer} <span>{selected.pay}</span>
              </p>
              <div className={styles["objectActions"]}>
                <button
                  type="button"
                  disabled={selection.state === "disabled"}
                  onClick={() => setSaved((value) => !value)}
                >
                  {saved ||
                  selection.state === "saved" ||
                  selection.state === "success"
                    ? "Saved privately"
                    : "Keep privately"}
                </button>
                <span>
                  {selection.state === "source-unknown"
                    ? "Source status unknown"
                    : selected.sourceCondition}
                </span>
              </div>
              <div className={styles["workNotes"]}>
                <p>What this asks</p>
                <p>
                  Coordinate digital work, document what changed, and keep small
                  projects moving across people and tools.
                </p>
              </div>
            </article>

            <aside className={styles["contextTray"]}>
              <p>Context tray</p>
              <SourceThread
                key={selected.id}
                facts={selected.facts}
                inference={selected.inference}
                unknowns={selected.unknowns}
                source={selected.source}
                defaultOpen={selection.state === "disclosure-open"}
              />
            </aside>
          </div>
        )
      ) : selection.journey === "cohort" ? (
        <div className={styles["canvasInterest"]}>
          <InterestSignal
            key={selection.state}
            heading="Put the unfinished thing on the table."
            introduction="Register interest in a planned free working room. You do not need a finished project, a credential, or an account."
            state={selection.state}
          />
        </div>
      ) : (
        <div className={styles["canvasWorkspace"]}>
          <ProjectWorkSurface key={selection.state} state={selection.state} />
        </div>
      )}
    </section>
  );
}
