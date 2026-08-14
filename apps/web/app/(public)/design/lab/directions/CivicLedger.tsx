"use client";

import styles from "../DesignLab.module.css";
import {
  JOB_STATE_COPY,
  OPPORTUNITIES,
  isCohortSaved,
  isBlockingJobState,
  type DirectionProps,
  type OpportunityFixture,
  visibleWorkspaceUpdates,
} from "../model";
import { SourceThread } from "../SourceThread";

import { Button, Checkbox, Input, SegmentedControl } from "@/components/ui";

export function CivicLedger({ selection, session, actions }: DirectionProps) {
  const statement =
    selection.journey === "jobs"
      ? ["Source-backed work,", "without the guesswork."]
      : selection.journey === "cohort"
        ? ["A free room for", "unfinished work."]
        : ["Keep the work", "in motion."];

  return (
    <section className={styles["ledger"]} aria-labelledby="ledger-title">
      <p className={styles["fixtureLabel"]}>
        Prototype fixture · not live Jobs, Cohort, or Project data
      </p>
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
        <LedgerJobs selection={selection} session={session} actions={actions} />
      ) : selection.journey === "cohort" ? (
        <LedgerCohort
          selection={selection}
          session={session}
          actions={actions}
        />
      ) : (
        <LedgerWorkspace
          selection={selection}
          session={session}
          actions={actions}
        />
      )}
    </section>
  );
}

function LedgerJobs({ selection, session, actions }: DirectionProps) {
  const opportunities =
    selection.state === "source-unknown" ? [OPPORTUNITIES[1]!] : OPPORTUNITIES;
  return (
    <div className={styles["ledgerBody"]}>
      <div className={styles["ledgerIndex"]}>
        <span>
          {isBlockingJobState(selection.state)
            ? "Index state"
            : `${String(opportunities.length).padStart(2, "0")} opportunities`}
        </span>
        <span>Source condition shown at every claim</span>
        <span>Local view</span>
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
        opportunities.map((opportunity, index) => (
          <LedgerOpportunity
            key={opportunity.id}
            opportunity={opportunity}
            index={index + 1}
            saved={
              session.jobs.savedOpportunityIds.includes(opportunity.id) ||
              selection.state === "saved" ||
              selection.state === "success"
            }
            open={
              session.jobs.inspectedOpportunityIds.includes(opportunity.id) ||
              selection.state === "disclosure-open"
            }
            disabled={selection.state === "disabled"}
            emphasized={
              (selection.state === "active" ||
                selection.state === "selected") &&
              index === 0
            }
            onOpenChange={(open) =>
              actions.setOpportunityInspected(opportunity.id, open)
            }
            onSave={() => {
              actions.selectOpportunity(opportunity.id);
              actions.toggleSavedOpportunity(opportunity.id);
            }}
          />
        ))
      )}
    </div>
  );
}

function LedgerOpportunity({
  opportunity,
  index,
  saved,
  open,
  disabled,
  emphasized,
  onSave,
  onOpenChange,
}: {
  opportunity: OpportunityFixture;
  index: number;
  saved: boolean;
  open: boolean;
  disabled: boolean;
  emphasized: boolean;
  onSave: () => void;
  onOpenChange: (open: boolean) => void;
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
        <strong>{opportunity.sourceCondition}</strong>
        <span>{opportunity.checkedAt}</span>
      </div>
      <Button
        className={styles["saveAction"]}
        variant="ghost"
        size="sm"
        type="button"
        onClick={onSave}
        disabled={disabled}
      >
        {saved ? "Saved privately" : "Keep privately"}
      </Button>
      <SourceThread
        facts={opportunity.facts}
        inference={opportunity.inference}
        unknowns={opportunity.unknowns}
        source={opportunity.source}
        open={open}
        onOpenChange={onOpenChange}
        className={styles["ledgerThread"]}
      />
    </article>
  );
}

function LedgerCohort({ selection, session, actions }: DirectionProps) {
  const saved = isCohortSaved(selection.state, session.cohort.saved);
  const disabled = selection.state === "disabled";
  const consent = session.cohort.consent || selection.state === "selected";
  return (
    <section
      className={styles["ledgerCohort"]}
      aria-labelledby="ledger-cohort-title"
    >
      <div className={styles["ledgerDocketIntro"]}>
        <p>Open Cohort / interest docket</p>
        <h2 id="ledger-cohort-title">Raise your hand for the room.</h2>
        <p>
          Planned, free, in person at 469 Franklin. No dates are announced, no
          cohort is active, and beginners are welcome.
        </p>
      </div>
      {saved ? (
        <div className={styles["ledgerReceipt"]} role="status">
          <strong>Interest saved</strong>
          <span>
            We’ll email when dates are ready. No account was created and no seat
            was promised.
          </span>
        </div>
      ) : selection.state === "unavailable" ? (
        <p className={styles["ledgerReceipt"]}>
          Interest registration is temporarily unavailable. Nothing was saved.
        </p>
      ) : (
        <form
          className={styles["ledgerDocketForm"]}
          data-emphasized={selection.state === "active" || undefined}
          onSubmit={(event) => {
            event.preventDefault();
            if (session.cohort.email && consent) {
              actions.saveCohortInterest();
            }
          }}
        >
          <span>01</span>
          <Input
            type="email"
            label="Email"
            value={session.cohort.email}
            onChange={(event) => actions.setCohortEmail(event.target.value)}
            required
            disabled={disabled}
            error={
              selection.state === "error"
                ? "Enter a valid email address."
                : undefined
            }
          />
          <span>02</span>
          <Checkbox
            checked={consent}
            onCheckedChange={actions.setCohortConsent}
            disabled={disabled}
            label="Email me when dates are ready"
            description="Cohort updates only. Unsubscribe any time."
          />
          <span>03</span>
          <Button
            type="submit"
            disabled={
              !session.cohort.email ||
              !consent ||
              selection.state === "loading" ||
              disabled
            }
            isLoading={selection.state === "loading"}
          >
            Register interest
          </Button>
          {selection.state === "empty" ? (
            <p className={styles["inlineState"]}>
              No dates are announced and no cohort is active. This only saves a
              request for an update.
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}

function LedgerWorkspace({ selection, session, actions }: DirectionProps) {
  const disabled = selection.state === "disabled";
  const updates = visibleWorkspaceUpdates(
    selection.state,
    session.workspace.updates,
  );
  if (selection.state === "unavailable") {
    return (
      <div className={styles["journeyState"]} role="status">
        <strong>This Project cannot be edited right now.</strong>
        <span>Nothing has been changed.</span>
      </div>
    );
  }
  return (
    <section
      className={styles["ledgerWorkspace"]}
      aria-labelledby="ledger-project-title"
    >
      <header>
        <div>
          <p>Private Project / fixture</p>
          <h2 id="ledger-project-title">Make source conditions visible.</h2>
        </div>
        <SegmentedControl
          aria-label="Project Status"
          value={session.workspace.status}
          onValueChange={actions.setProjectStatus}
          options={[
            { value: "active", label: "Active", disabled },
            { value: "paused", label: "Paused", disabled },
            { value: "finished", label: "Finished", disabled },
          ]}
        />
      </header>
      <div className={styles["ledgerWorkRows"]}>
        <div>
          <strong>Updates</strong>
          <span>{updates.length} recorded</span>
        </div>
        {updates.map((update, index) => (
          <p key={`${update}-${index}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {update}
          </p>
        ))}
        {updates.length === 0 ? (
          <p className={styles["emptyWork"]}>
            No Updates yet. Record an attempt, change, or decision when it
            happens.
          </p>
        ) : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            actions.addUpdate();
          }}
        >
          <Input
            label="What changed?"
            value={session.workspace.updateDraft}
            onChange={(event) => actions.setUpdateDraft(event.target.value)}
            disabled={disabled}
            error={
              selection.state === "error"
                ? "An Update needs a short description."
                : undefined
            }
          />
          <Button
            type="submit"
            disabled={
              !session.workspace.updateDraft.trim() ||
              disabled ||
              selection.state === "loading"
            }
            isLoading={selection.state === "loading"}
          >
            Add Update
          </Button>
        </form>
      </div>
      <form
        className={styles["ledgerNextStep"]}
        onSubmit={(event) => {
          event.preventDefault();
          actions.saveNextStep();
        }}
      >
        <Input
          label="Next step"
          value={session.workspace.nextStep}
          onChange={(event) => actions.setNextStep(event.target.value)}
          disabled={disabled}
        />
        <Button
          type="submit"
          disabled={!session.workspace.nextStep.trim() || disabled}
        >
          Save next step
        </Button>
        {session.workspace.nextStepSaved ? (
          <p role="status">Next step saved</p>
        ) : null}
      </form>
      {selection.state === "success" ? (
        <p className={styles["projectReceipt"]} role="status">
          Project changes saved
        </p>
      ) : null}
    </section>
  );
}
