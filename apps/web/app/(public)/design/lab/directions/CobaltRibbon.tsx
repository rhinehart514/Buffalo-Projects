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

const RAILS = {
  jobs: ["Find", "Inspect", "Keep"],
  cohort: ["Contact", "Consent", "Saved"],
  workspace: ["Status", "Update", "Next"],
} as const;

function activeRailStep({
  selection,
  session,
}: Pick<DirectionProps, "selection" | "session">) {
  if (selection.journey === "jobs") {
    return selection.state === "saved" || selection.state === "success"
      ? 2
      : selection.state === "disclosure-open"
        ? 1
        : session.jobs.savedOpportunityIds.length
          ? 2
          : session.jobs.inspectedOpportunityIds.length
            ? 1
            : 0;
  }
  if (selection.journey === "cohort") {
    return selection.state === "saved" || selection.state === "success"
      ? 2
      : selection.state === "selected"
        ? 1
        : session.cohort.saved
          ? 2
          : session.cohort.consent
            ? 1
            : 0;
  }
  return selection.state === "success"
    ? 2
    : selection.state === "active" || selection.state === "selected"
      ? 1
      : session.workspace.nextStepSaved
        ? 2
        : session.workspace.updates.length > 1
          ? 1
          : 0;
}

export function CobaltRibbon({ selection, session, actions }: DirectionProps) {
  const rail = RAILS[selection.journey];
  const active = activeRailStep({ selection, session });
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
          {rail.map((label, index) => (
            <li
              key={label}
              data-active={index === active ? "true" : undefined}
              aria-current={index === active ? "step" : undefined}
            >
              {label}
            </li>
          ))}
        </ol>
        <span>{selection.state.replaceAll("-", " ")}</span>
      </aside>
      <div className={styles["ribbonContent"]}>
        <p className={styles["fixtureLabel"]}>
          Prototype fixture · not live Jobs, Cohort, or Project data
        </p>
        <header>
          <p>{heading.eyebrow}</p>
          <h2>{heading.title}</h2>
        </header>
        {selection.journey === "jobs" ? (
          <RibbonJobs
            selection={selection}
            session={session}
            actions={actions}
          />
        ) : selection.journey === "cohort" ? (
          <RibbonCohort
            selection={selection}
            session={session}
            actions={actions}
          />
        ) : (
          <RibbonWorkspace
            selection={selection}
            session={session}
            actions={actions}
          />
        )}
      </div>
    </section>
  );
}

function RibbonJobs({ selection, session, actions }: DirectionProps) {
  if (isBlockingJobState(selection.state)) {
    return (
      <div
        className={styles["ribbonState"]}
        role={selection.state === "error" ? "alert" : "status"}
      >
        <span>{selection.state}</span>
        <h3>{JOB_STATE_COPY[selection.state].title}</h3>
        <p>{JOB_STATE_COPY[selection.state].detail}</p>
      </div>
    );
  }
  const opportunities =
    selection.state === "source-unknown" ? [OPPORTUNITIES[1]!] : OPPORTUNITIES;
  return (
    <div className={styles["ribbonList"]}>
      {opportunities.map((opportunity, index) => {
        const saved =
          session.jobs.savedOpportunityIds.includes(opportunity.id) ||
          selection.state === "saved" ||
          selection.state === "success";
        const open =
          session.jobs.inspectedOpportunityIds.includes(opportunity.id) ||
          selection.state === "disclosure-open";
        return (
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
              <p>{opportunity.sourceCondition}</p>
              <h3>{opportunity.title}</h3>
              <p>
                {opportunity.employer} · {opportunity.pay} · {opportunity.place}
              </p>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                disabled={selection.state === "disabled"}
                onClick={() => {
                  actions.selectOpportunity(opportunity.id);
                  actions.toggleSavedOpportunity(opportunity.id);
                }}
              >
                {saved ? "Saved privately" : "Keep privately"}
              </Button>
              <SourceThread
                facts={opportunity.facts}
                inference={opportunity.inference}
                unknowns={opportunity.unknowns}
                source={opportunity.source}
                open={open}
                onOpenChange={(value) =>
                  actions.setOpportunityInspected(opportunity.id, value)
                }
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RibbonCohort({ selection, session, actions }: DirectionProps) {
  const saved = isCohortSaved(selection.state, session.cohort.saved);
  const disabled = selection.state === "disabled";
  const consent = session.cohort.consent || selection.state === "selected";
  return (
    <div className={styles["ribbonCohort"]}>
      <div className={styles["ribbonPromise"]}>
        <strong>Always free.</strong>
        <span>Accountless interest</span>
        <span>No seat promise</span>
        <span>Buffalo + WNY</span>
      </div>
      {saved ? (
        <div className={styles["ribbonReceipt"]} role="status">
          <p>Interest saved</p>
          <h3>We have your signal.</h3>
          <p>
            We’ll email when dates are ready. No account was created and no seat
            was promised.
          </p>
        </div>
      ) : selection.state === "unavailable" ? (
        <div className={styles["ribbonReceipt"]} role="status">
          <p>Interest registration unavailable</p>
          <h3>Nothing was saved.</h3>
          <p>Try the interest surface again later.</p>
        </div>
      ) : (
        <form
          className={styles["ribbonForm"]}
          data-emphasized={selection.state === "active" || undefined}
          onSubmit={(event) => {
            event.preventDefault();
            if (session.cohort.email && consent) {
              actions.saveCohortInterest();
            }
          }}
        >
          <div>
            <span>01 / Contact</span>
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
          </div>
          <div>
            <span>02 / Permission</span>
            <Checkbox
              checked={consent}
              onCheckedChange={actions.setCohortConsent}
              disabled={disabled}
              label="Email me when dates are ready"
              description="Only cohort updates. Unsubscribe any time."
            />
          </div>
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

function RibbonWorkspace({ selection, session, actions }: DirectionProps) {
  const disabled = selection.state === "disabled";
  const updates = visibleWorkspaceUpdates(
    selection.state,
    session.workspace.updates,
  );
  if (selection.state === "unavailable") {
    return (
      <div className={styles["ribbonState"]} role="status">
        <span>Workspace / unavailable</span>
        <h3>This Project cannot be edited right now.</h3>
        <p>Nothing has been changed.</p>
      </div>
    );
  }
  return (
    <div className={styles["ribbonProject"]}>
      <section>
        <span>01 / Set the condition</span>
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
      </section>
      <section>
        <span>02 / Leave evidence</span>
        <div className={styles["ribbonUpdates"]}>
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
        </div>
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
      </section>
      <section>
        <span>03 / Name the next move</span>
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
        <small>
          Prototype private Project. Nothing here is live or public.
        </small>
      </section>
      {selection.state === "success" ? (
        <p className={styles["projectReceipt"]} role="status">
          Project changes saved
        </p>
      ) : null}
    </div>
  );
}
