"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import styles from "./DesignLab.module.css";
import { CivicLedger } from "./directions/CivicLedger";
import { CobaltRibbon } from "./directions/CobaltRibbon";
import { WorkshopCanvas } from "./directions/WorkshopCanvas";
import {
  DIRECTIONS,
  JOURNEYS,
  JOURNEY_STATES,
  type DesignDirection,
  type LabActions,
  type LabJourney,
  type LabSelection,
  INITIAL_LAB_SESSION,
  isStateAvailable,
  type SpecimenState,
} from "./model";

const DIRECTION_LABEL: Record<DesignDirection, string> = {
  ledger: "Civic Ledger",
  canvas: "Workshop Canvas",
  ribbon: "Cobalt Ribbon",
};

const JOURNEY_LABEL: Record<LabJourney, string> = {
  jobs: "Jobs",
  cohort: "Open Cohort",
  workspace: "Builder Workspace",
};

const STATE_LABEL: Record<SpecimenState, string> = {
  ready: "Ready",
  loading: "Loading",
  empty: "Empty",
  active: "Active",
  selected: "Selected",
  disabled: "Disabled",
  error: "Error",
  success: "Success",
  saved: "Saved",
  "source-unknown": "Source unknown",
  "disclosure-open": "Disclosure open",
  unavailable: "Unavailable",
};

export function DesignLab({
  initialSelection,
}: {
  initialSelection: LabSelection;
}) {
  const [selection, setSelection] = useState(initialSelection);
  const [session, setSession] = useState(INITIAL_LAB_SESSION);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("direction", selection.direction);
    params.set("journey", selection.journey);
    params.set("state", selection.state);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params}`,
    );
  }, [selection]);

  const update = (next: Partial<LabSelection>) => {
    setSelection((current) => {
      const journey = next.journey ?? current.journey;
      const journeyChanged =
        next.journey !== undefined && next.journey !== current.journey;
      const requestedState =
        next.state ?? (journeyChanged ? "ready" : current.state);
      return {
        ...current,
        ...next,
        state: isStateAvailable(journey, requestedState)
          ? requestedState
          : "ready",
      };
    });
  };

  const actions: LabActions = {
    selectOpportunity: (id) =>
      setSession((current) => ({
        ...current,
        jobs: { ...current.jobs, selectedOpportunityId: id },
      })),
    toggleSavedOpportunity: (id) =>
      setSession((current) => ({
        ...current,
        jobs: {
          ...current.jobs,
          savedOpportunityIds: current.jobs.savedOpportunityIds.includes(id)
            ? current.jobs.savedOpportunityIds.filter(
                (savedId) => savedId !== id,
              )
            : [...current.jobs.savedOpportunityIds, id],
        },
      })),
    setOpportunityInspected: (id, inspected) =>
      setSession((current) => ({
        ...current,
        jobs: {
          ...current.jobs,
          inspectedOpportunityIds: inspected
            ? Array.from(new Set([...current.jobs.inspectedOpportunityIds, id]))
            : current.jobs.inspectedOpportunityIds.filter(
                (inspectedId) => inspectedId !== id,
              ),
        },
      })),
    setCohortEmail: (email) =>
      setSession((current) => ({
        ...current,
        cohort: { ...current.cohort, email },
      })),
    setCohortConsent: (consent) =>
      setSession((current) => ({
        ...current,
        cohort: { ...current.cohort, consent },
      })),
    saveCohortInterest: () => {
      setSession((current) => ({
        ...current,
        cohort: { ...current.cohort, saved: true },
      }));
      setSelection((current) => ({ ...current, state: "success" }));
    },
    setPlanningNote: (planningNote) =>
      setSession((current) => ({
        ...current,
        cohort: { ...current.cohort, planningNote },
      })),
    setProjectStatus: (status) =>
      setSession((current) => ({
        ...current,
        workspace: { ...current.workspace, status },
      })),
    setUpdateDraft: (updateDraft) =>
      setSession((current) => ({
        ...current,
        workspace: { ...current.workspace, updateDraft },
      })),
    addUpdate: () =>
      setSession((current) => {
        const update = current.workspace.updateDraft.trim();
        return update
          ? {
              ...current,
              workspace: {
                ...current.workspace,
                updates: [...current.workspace.updates, update],
                updateDraft: "",
              },
            }
          : current;
      }),
    setNextStep: (nextStep) =>
      setSession((current) => ({
        ...current,
        workspace: {
          ...current.workspace,
          nextStep,
          nextStepSaved: false,
        },
      })),
    saveNextStep: () =>
      setSession((current) => ({
        ...current,
        workspace: { ...current.workspace, nextStepSaved: true },
      })),
  };

  return (
    <div className={styles["lab"]} data-design-lab="true">
      <header className={styles["labBar"]}>
        <div className={styles["labIdentity"]}>
          <span className={styles["identityMark"]} aria-hidden />
          <span>
            <strong>Buffalo Projects</strong>
            <small>Design directions</small>
          </span>
        </div>

        <div className={styles["barControls"]}>
          <ControlGroup label="Direction">
            {DIRECTIONS.map((direction) => (
              <LabButton
                key={direction}
                active={selection.direction === direction}
                onClick={() => update({ direction })}
              >
                {DIRECTION_LABEL[direction]}
              </LabButton>
            ))}
          </ControlGroup>
          <ControlGroup label="Journey">
            {JOURNEYS.map((journey) => (
              <LabButton
                key={journey}
                active={selection.journey === journey}
                onClick={() => update({ journey })}
              >
                {JOURNEY_LABEL[journey]}
              </LabButton>
            ))}
          </ControlGroup>
          <label className={styles["stateSelect"]}>
            <span>State</span>
            <select
              value={selection.state}
              onChange={(event) =>
                update({ state: event.target.value as SpecimenState })
              }
            >
              {JOURNEY_STATES[selection.journey].map((state) => (
                <option key={state} value={state}>
                  {STATE_LABEL[state]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <Link className={styles["inventoryLink"]} href="/design/components">
          Components <span aria-hidden>↗</span>
        </Link>
      </header>

      <main className={styles["stage"]}>
        {selection.direction === "ledger" ? (
          <CivicLedger
            selection={selection}
            session={session}
            actions={actions}
          />
        ) : null}
        {selection.direction === "canvas" ? (
          <WorkshopCanvas
            selection={selection}
            session={session}
            actions={actions}
          />
        ) : null}
        {selection.direction === "ribbon" ? (
          <CobaltRibbon
            selection={selection}
            session={session}
            actions={actions}
          />
        ) : null}
      </main>
    </div>
  );
}

function ControlGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles["controlGroup"]} role="group" aria-label={label}>
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function LabButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}
