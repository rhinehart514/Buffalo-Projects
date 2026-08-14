"use client";

import { useState } from "react";

import styles from "../DesignLab.module.css";
import { InterestSignal } from "../InterestSignal";
import {
  OPPORTUNITIES,
  JOB_STATE_COPY,
  isBlockingJobState,
  type LabSelection,
  type OpportunityFixture,
} from "../model";
import { ProjectWorkSurface } from "../ProjectWorkSurface";
import { SourceThread } from "../SourceThread";

export function CivicLedger({ selection }: { selection: LabSelection }) {
  const [saved, setSaved] = useState(() => new Set<string>());
  const statement =
    selection.journey === "jobs"
      ? ["Source-backed work,", "without the guesswork."]
      : selection.journey === "cohort"
        ? ["A free room for", "unfinished work."]
        : ["Keep the work", "in motion."];

  return (
    <section className={styles["ledger"]} aria-labelledby="ledger-title">
      <header className={styles["ledgerHero"]}>
        <div>
          <p>Buffalo Projects / Direction 01</p>
          <h1 id="ledger-title">Civic Ledger</h1>
        </div>
        <p className={styles["ledgerStatement"]}>
          {statement[0]}
          <br /> {statement[1]}
        </p>
        <dl>
          <div>
            <dt>Journey</dt>
            <dd>{selection.journey}</dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>{selection.state.replaceAll("-", " ")}</dd>
          </div>
          <div>
            <dt>Field</dt>
            <dd>Buffalo + WNY</dd>
          </div>
        </dl>
      </header>

      {selection.journey === "jobs" ? (
        <div className={styles["ledgerBody"]}>
          <div className={styles["ledgerIndex"]}>
            <span>
              {isBlockingJobState(selection.state)
                ? "Index state"
                : "02 opportunities"}
            </span>
            <span>Source condition shown at every claim</span>
            <button type="button">Filter index</button>
          </div>
          {isBlockingJobState(selection.state) ? (
            <div
              className={styles["ledgerState"]}
              role={selection.state === "error" ? "alert" : "status"}
            >
              <strong>{JOB_STATE_COPY[selection.state].title}</strong>
              <span>{JOB_STATE_COPY[selection.state].detail}</span>
            </div>
          ) : (
            OPPORTUNITIES.map((opportunity, index) => (
              <LedgerOpportunity
                key={opportunity.id}
                opportunity={opportunity}
                index={index + 1}
                saved={
                  saved.has(opportunity.id) ||
                  selection.state === "saved" ||
                  selection.state === "success"
                }
                defaultOpen={selection.state === "disclosure-open"}
                forceUnknown={
                  selection.state === "source-unknown" && index === 0
                }
                disabled={selection.state === "disabled"}
                emphasized={
                  (selection.state === "active" ||
                    selection.state === "selected") &&
                  index === 0
                }
                onSave={() =>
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
              />
            ))
          )}
        </div>
      ) : selection.journey === "cohort" ? (
        <div className={styles["ledgerJourney"]}>
          <InterestSignal
            key={selection.state}
            heading="Bring the thing you’re building."
            introduction="Raise your hand for a planned free, in-person working room for Buffalo and Western New York builders. Beginners and unfinished ideas are welcome."
            state={selection.state}
          />
        </div>
      ) : (
        <div className={styles["ledgerJourney"]}>
          <ProjectWorkSurface key={selection.state} state={selection.state} />
        </div>
      )}
    </section>
  );
}

function LedgerOpportunity({
  opportunity,
  index,
  saved,
  defaultOpen,
  forceUnknown,
  disabled,
  emphasized,
  onSave,
}: {
  opportunity: OpportunityFixture;
  index: number;
  saved: boolean;
  defaultOpen: boolean;
  forceUnknown: boolean;
  disabled: boolean;
  emphasized: boolean;
  onSave: () => void;
}) {
  return (
    <article
      className={styles["ledgerOpportunity"]}
      data-emphasized={emphasized || undefined}
    >
      <span className={styles["rowNumber"]}>
        {String(index).padStart(2, "0")}
      </span>
      <div className={styles["rowTitle"]}>
        <h2>{opportunity.title}</h2>
        <p>
          {opportunity.employer} · {opportunity.pay}
        </p>
        <p>{opportunity.place}</p>
      </div>
      <div className={styles["rowSource"]}>
        <strong>
          {forceUnknown ? "Source status unknown" : opportunity.sourceCondition}
        </strong>
        <span>{opportunity.checkedAt}</span>
      </div>
      <button
        className={styles["saveAction"]}
        type="button"
        onClick={onSave}
        disabled={disabled}
      >
        {saved ? "Saved privately" : "Keep privately"}
      </button>
      <SourceThread
        facts={opportunity.facts}
        inference={opportunity.inference}
        unknowns={opportunity.unknowns}
        source={opportunity.source}
        defaultOpen={defaultOpen}
        className={styles["ledgerThread"]}
      />
    </article>
  );
}
