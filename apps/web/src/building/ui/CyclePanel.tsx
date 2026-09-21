"use client";

import { useState } from "react";

import type { WorkspaceProject } from "../workspaceContracts";

import type { BuildWorkspaceController } from "./client";

import { cycleModeSchema } from "@/buildCycles/contracts";
import { cycleProgress } from "@/buildCycles/core";
import { Button } from "@/components/ui/Button";

export function CyclePanel({
  controller,
  project,
}: {
  controller: BuildWorkspaceController;
  project: WorkspaceProject;
}) {
  const [id] = useState(() => globalThis.crypto.randomUUID());
  const [mode, setMode] = useState<
    "own-project" | "join-project" | "contribute"
  >("own-project");
  const data = controller.data;
  if (!data) {
    return null;
  }
  const active = data.cycles.find(
    (cycle) => cycle.status === "running" || cycle.status === "paused",
  );
  const selectedOwner = project.builderId === data.builder.uid;
  const progress = active
    ? cycleProgress(active, new Date(data.loadedAt))
    : null;
  const history = data.cycles.filter(
    (cycle) => cycle.status === "completed" || cycle.status === "withdrawn",
  );
  return (
    <section className="build-panel" aria-labelledby="cycle-title">
      <h2 id="cycle-title">Your 12-week build</h2>
      <p>
        Your project sets the work. Shared sessions do not reset your clock, and
        attendance is not a score.
      </p>
      {active && progress ? (
        <div className="build-cycle-summary">
          <h3>
            Week {progress.week} of 12 · {active.status}
          </h3>
          <p>
            {data.projects.find(
              (item) =>
                item.id === active.project.projectId &&
                item.builderId === active.project.ownerId,
            )?.title ?? "Your existing project"}
          </p>
          <p>
            Started {active.startedOn}. {progress.pausedDays} paused days.{" "}
            {progress.remainingDays} active days remain.
          </p>
          <p>
            {progress.targetDateIsProvisional ? "Provisional" : "Current"} end
            date: {progress.targetDate}. Ending a timebox does not claim the
            project succeeded.
          </p>
          <div className="build-actions">
            <Button
              variant="outline"
              disabled={controller.busy}
              onClick={() => {
                void controller.send(
                  "/api/building/cycles",
                  JSON.stringify({
                    action: active.status === "paused" ? "resume" : "pause",
                    id: active.id,
                    expectedRevision: active.revision,
                  }),
                  active.status === "paused"
                    ? "Build resumed."
                    : "Build paused.",
                );
              }}
            >
              {active.status === "paused" ? "Resume" : "Pause"}
            </Button>
            <Button
              variant="outline"
              disabled={controller.busy}
              onClick={() => {
                void controller.send(
                  "/api/building/cycles",
                  JSON.stringify({
                    action: "finish",
                    id: active.id,
                    expectedRevision: active.revision,
                  }),
                  "This timebox is complete. Your project and work remain yours.",
                );
              }}
            >
              Finish this timebox
            </Button>
            <Button
              variant="ghost"
              disabled={controller.busy}
              onClick={() => {
                void controller.send(
                  "/api/building/cycles",
                  JSON.stringify({
                    action: "withdraw",
                    id: active.id,
                    expectedRevision: active.revision,
                  }),
                  "You left this timebox. Your work was not deleted or published.",
                );
              }}
            >
              Leave this timebox
            </Button>
          </div>
        </div>
      ) : (
        <div className="build-form">
          <label className="build-field">
            <span>How are you participating?</span>
            <select
              value={
                selectedOwner
                  ? mode
                  : mode === "own-project"
                    ? "join-project"
                    : mode
              }
              onChange={(event) =>
                setMode(cycleModeSchema.parse(event.target.value))
              }
            >
              {selectedOwner ? (
                <option value="own-project">Bring my own project</option>
              ) : null}
              <option value="join-project">
                Join a project I already have access to
              </option>
              <option value="contribute">Contribute to a shared build</option>
            </select>
          </label>
          <p>
            You will start with <strong>{project.title}</strong>. Starting does
            not publish your profile or reserve equipment.
          </p>
          <Button
            disabled={controller.busy}
            onClick={() => {
              void controller.send(
                "/api/building/cycles",
                JSON.stringify({
                  action: "start",
                  id,
                  expectedRevision: 0,
                  project: {
                    ownerId: project.builderId,
                    projectId: project.id,
                  },
                  mode: selectedOwner
                    ? mode
                    : mode === "own-project"
                      ? "join-project"
                      : mode,
                }),
                "Your 12-week build has started.",
              );
            }}
          >
            Start my 12 weeks
          </Button>
        </div>
      )}
      {history.length ? (
        <div className="build-divider">
          <h3>Earlier timeboxes</h3>
          {history.map((cycle) => (
            <p key={cycle.id}>
              {cycle.startedOn} to {cycle.endedOn}: {cycle.status}
            </p>
          ))}
        </div>
      ) : null}
      <div className="build-links">
        <a href="/open-cohort">Shared room and session information</a>
        <a href="/app">Continue your project work</a>
      </div>
    </section>
  );
}
