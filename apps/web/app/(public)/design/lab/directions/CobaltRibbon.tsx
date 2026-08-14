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

export function CobaltRibbon({ selection }: { selection: LabSelection }) {
  const [saved, setSaved] = useState(() => new Set<string>());
  const heading =
    selection.journey === "jobs"
      ? {
          eyebrow: "Source-backed Jobs / Buffalo + Western New York",
          title: "Follow the source before the suggestion.",
        }
      : selection.journey === "cohort"
        ? {
            eyebrow: "Open Cohort interest / planned free room",
            title: "Bring the thing you are still figuring out.",
          }
        : {
            eyebrow: "Private Builder Workspace / one Project",
            title: "Move one piece of work forward.",
          };

  return (
    <section className={styles["ribbon"]} aria-labelledby="ribbon-title">
      <aside className={styles["ribbonRail"]}>
        <p>Direction 03</p>
        <h1 id="ribbon-title">Cobalt Ribbon</h1>
        <ol>
          <li data-active="true">Find</li>
          <li>Inspect</li>
          <li>Keep</li>
        </ol>
        <span>{selection.state.replaceAll("-", " ")}</span>
      </aside>

      <div className={styles["ribbonContent"]}>
        <header>
          <p>{heading.eyebrow}</p>
          <h2>{heading.title}</h2>
        </header>
        {selection.journey === "jobs" ? (
          isBlockingJobState(selection.state) ? (
            <div
              className={styles["ribbonState"]}
              role={selection.state === "error" ? "alert" : "status"}
            >
              <span>{selection.state}</span>
              <h3>{JOB_STATE_COPY[selection.state].title}</h3>
              <p>{JOB_STATE_COPY[selection.state].detail}</p>
            </div>
          ) : (
            <div className={styles["ribbonList"]}>
              {OPPORTUNITIES.map((opportunity, index) => (
                <article
                  key={opportunity.id}
                  data-emphasized={
                    ((selection.state === "active" ||
                      selection.state === "selected") &&
                      index === 0) ||
                    undefined
                  }
                >
                  <div className={styles["ribbonMarker"]} aria-hidden>
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <div className={styles["ribbonOpportunity"]}>
                    <p>
                      {selection.state === "source-unknown" && index === 0
                        ? "Source status unknown"
                        : opportunity.sourceCondition}
                    </p>
                    <h3>{opportunity.title}</h3>
                    <p>
                      {opportunity.employer} · {opportunity.pay} ·{" "}
                      {opportunity.place}
                    </p>
                    <button
                      type="button"
                      disabled={selection.state === "disabled"}
                      onClick={() =>
                        setSaved((current) => {
                          const next = new Set(current);
                          if (next.has(opportunity.id)) {
                            next.delete(opportunity.id);
                          } else {
                            next.add(opportunity.id);
                          }
                          return next;
                        })
                      }
                    >
                      {saved.has(opportunity.id) ||
                      selection.state === "saved" ||
                      selection.state === "success"
                        ? "Saved privately"
                        : "Keep privately"}
                    </button>
                    <SourceThread
                      facts={opportunity.facts}
                      inference={opportunity.inference}
                      unknowns={opportunity.unknowns}
                      source={opportunity.source}
                      defaultOpen={selection.state === "disclosure-open"}
                    />
                  </div>
                </article>
              ))}
            </div>
          )
        ) : selection.journey === "cohort" ? (
          <div className={styles["ribbonInterest"]}>
            <InterestSignal
              key={selection.state}
              heading="Raise your hand. Keep your momentum."
              introduction="A planned free, in-person room for people learning and building with AI in Buffalo and Western New York."
              state={selection.state}
            />
          </div>
        ) : (
          <div className={styles["ribbonWorkspace"]}>
            <ProjectWorkSurface key={selection.state} state={selection.state} />
          </div>
        )}
      </div>
    </section>
  );
}
