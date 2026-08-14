"use client";

import styles from "../DesignLab.module.css";
import {
  JOB_STATE_COPY,
  OPPORTUNITIES,
  isCohortSaved,
  isBlockingJobState,
  type DirectionProps,
  visibleWorkspaceUpdates,
} from "../model";
import { SourceThread } from "../SourceThread";

import { Button, Checkbox, Input, SegmentedControl } from "@/components/ui";

export function WorkshopCanvas({
  selection,
  session,
  actions,
}: DirectionProps) {
  return (
    <section className={styles["canvas"]} aria-labelledby="canvas-title">
      <p className={styles["fixtureLabel"]}>
        Prototype fixture · not live Jobs, Cohort, or Project data
      </p>
      <header className={styles["canvasHeader"]}>
        <div>
          <p>Direction 02 / working surface</p>
          <h1 id="canvas-title">Workshop Canvas</h1>
        </div>
        <p>Choose an object. Keep its context beside the work.</p>
      </header>
      {selection.journey === "jobs" ? (
        <CanvasJobs selection={selection} session={session} actions={actions} />
      ) : selection.journey === "cohort" ? (
        <CanvasCohort
          selection={selection}
          session={session}
          actions={actions}
        />
      ) : (
        <CanvasWorkspace
          selection={selection}
          session={session}
          actions={actions}
        />
      )}
    </section>
  );
}

function CanvasJobs({ selection, session, actions }: DirectionProps) {
  if (isBlockingJobState(selection.state)) {
    return (
      <div
        className={styles["canvasState"]}
        role={selection.state === "error" ? "alert" : "status"}
      >
        <span>Jobs / {selection.state}</span>
        <h2>{JOB_STATE_COPY[selection.state].title}</h2>
        <p>{JOB_STATE_COPY[selection.state].detail}</p>
      </div>
    );
  }
  const visible =
    selection.state === "source-unknown" ? [OPPORTUNITIES[1]!] : OPPORTUNITIES;
  const selected =
    visible.find(
      (opportunity) => opportunity.id === session.jobs.selectedOpportunityId,
    ) ?? visible[0]!;
  const saved =
    session.jobs.savedOpportunityIds.includes(selected.id) ||
    selection.state === "saved" ||
    selection.state === "success";
  const open =
    session.jobs.inspectedOpportunityIds.includes(selected.id) ||
    selection.state === "disclosure-open";
  return (
    <div className={styles["canvasGrid"]}>
      <nav aria-label="Opportunities" className={styles["objectRail"]}>
        <p>Objects / {String(visible.length).padStart(2, "0")}</p>
        {visible.map((opportunity, index) => (
          <button
            key={opportunity.id}
            type="button"
            aria-pressed={selected.id === opportunity.id}
            disabled={selection.state === "disabled"}
            onClick={() => actions.selectOpportunity(opportunity.id)}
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
          {selected.employer}
          <span>{selected.pay}</span>
        </p>
        <div className={styles["objectActions"]}>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={selection.state === "disabled"}
            onClick={() => actions.toggleSavedOpportunity(selected.id)}
          >
            {saved ? "Saved privately" : "Keep privately"}
          </Button>
          <span>{selected.sourceCondition}</span>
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
          facts={selected.facts}
          inference={selected.inference}
          unknowns={selected.unknowns}
          source={selected.source}
          open={open}
          onOpenChange={(value) =>
            actions.setOpportunityInspected(selected.id, value)
          }
        />
      </aside>
    </div>
  );
}

function CanvasCohort({ selection, session, actions }: DirectionProps) {
  const saved = isCohortSaved(selection.state, session.cohort.saved);
  const disabled = selection.state === "disabled";
  const consent = session.cohort.consent || selection.state === "selected";
  return (
    <div className={styles["canvasCohort"]}>
      <article className={styles["cohortObject"]}>
        <p>Room object / 469 Franklin</p>
        <h2>Put the unfinished thing on the table.</h2>
        <dl>
          <div>
            <dt>Cost</dt>
            <dd>Free</dd>
          </div>
          <div>
            <dt>Format</dt>
            <dd>In person</dd>
          </div>
          <div>
            <dt>Dates</dt>
            <dd>Not announced</dd>
          </div>
        </dl>
      </article>
      {saved ? (
        <aside className={styles["cohortTool"]} role="status">
          <strong>Interest saved</strong>
          <p>We’ll email when dates are ready.</p>
          <p>No account was created. No seat was promised.</p>
          <label>
            Optional planning note
            <textarea
              value={session.cohort.planningNote}
              onChange={(event) => actions.setPlanningNote(event.target.value)}
            />
          </label>
        </aside>
      ) : selection.state === "unavailable" ? (
        <aside className={styles["cohortTool"]} role="status">
          <strong>Interest registration is temporarily unavailable.</strong>
          <p>Nothing was saved.</p>
        </aside>
      ) : (
        <form
          className={styles["cohortTool"]}
          data-emphasized={selection.state === "active" || undefined}
          onSubmit={(event) => {
            event.preventDefault();
            if (session.cohort.email && consent) {
              actions.saveCohortInterest();
            }
          }}
        >
          <p>Interest tool</p>
          <Input
            type="email"
            label="Email"
            value={session.cohort.email}
            onChange={(event) => actions.setCohortEmail(event.target.value)}
            disabled={disabled}
            required
            error={
              selection.state === "error"
                ? "Enter a valid email address."
                : undefined
            }
          />
          <Checkbox
            checked={consent}
            onCheckedChange={actions.setCohortConsent}
            disabled={disabled}
            label="Email me when dates are ready"
            description="Cohort updates only."
          />
          <Button
            type="submit"
            disabled={
              !session.cohort.email ||
              !consent ||
              disabled ||
              selection.state === "loading"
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
    </div>
  );
}

function CanvasWorkspace({ selection, session, actions }: DirectionProps) {
  const disabled = selection.state === "disabled";
  const updates = visibleWorkspaceUpdates(
    selection.state,
    session.workspace.updates,
  );
  if (selection.state === "unavailable") {
    return (
      <div className={styles["canvasState"]} role="status">
        <span>Workspace / unavailable</span>
        <h2>This Project cannot be edited right now.</h2>
        <p>Nothing has been changed.</p>
      </div>
    );
  }
  return (
    <div className={styles["canvasProject"]}>
      <aside className={styles["projectTools"]}>
        <p>Status tool</p>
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
      </aside>
      <article className={styles["projectObject"]}>
        <p>Private Project / fixture</p>
        <h2>Make source conditions visible.</h2>
        <div className={styles["canvasUpdates"]}>
          <div>
            <strong>Updates</strong>
            <span>{updates.length}</span>
          </div>
          {updates.map((update, index) => (
            <p key={`${update}-${index}`}>{update}</p>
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
      </article>
      <aside className={styles["nextStepNote"]}>
        <form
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
        <small>Owner-controlled and private until explicitly shared.</small>
      </aside>
      {selection.state === "success" ? (
        <p className={styles["projectReceipt"]} role="status">
          Project changes saved
        </p>
      ) : null}
    </div>
  );
}
