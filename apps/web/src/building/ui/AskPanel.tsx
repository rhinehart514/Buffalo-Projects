"use client";

import { useState, type FormEvent } from "react";

import { addDays, calendarDay } from "../calendar";
import type { WorkspaceProject } from "../workspaceContracts";

import type { BuildWorkspaceController } from "./client";
import { PublicationControls, TextField, valueOf } from "./Fields";

import { Button } from "@/components/ui/Button";

export function AskPanel({
  controller,
  project,
}: {
  controller: BuildWorkspaceController;
  project: WorkspaceProject;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const data = controller.data;
  if (!data) {
    return null;
  }
  const ask = data.asks.find(
    (item) =>
      item.project.projectId === project.id &&
      item.project.ownerId === project.builderId,
  );
  if (project.builderId !== data.builder.uid) {
    return (
      <p>
        This project’s owner controls public asks. You can still contribute
        through its existing project access.
      </p>
    );
  }
  async function saveSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await controller.send(
      `/api/builder/projects/${encodeURIComponent(project.id)}`,
      JSON.stringify({ currentAsk: valueOf(form, "text") }),
      "The current ask was saved to your Project. Review it below before publishing.",
      "PUT",
    );
  }
  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!project.currentAsk?.trim()) {
      setFormError("Save a current ask to your Project first.");
      return;
    }
    const form = new FormData(event.currentTarget);
    await controller.send(
      "/api/building/asks",
      JSON.stringify({
        action: "save",
        expectedRevision: ask?.revision ?? 0,
        project: { ownerId: project.builderId, projectId: project.id },
        kind: valueOf(form, "kind"),
        expiresOn: valueOf(form, "expiresOn"),
      }),
      "Private ask draft saved. Nothing was sent to a partner.",
    );
  }
  return (
    <section className="build-panel" aria-labelledby="ask-title">
      <h2 id="ask-title">What would help this project?</h2>
      <p>
        Start from your Project’s current ask. Publication, responses and
        resolution stay attached to the same source.
      </p>
      <form
        className="build-form"
        onSubmit={(event) => {
          void saveSource(event);
        }}
        key={`${project.id}-${project.currentAsk}`}
      >
        <TextField
          label="Current ask"
          name="text"
          value={project.currentAsk ?? ""}
          multiline
          maxLength={500}
          hint="Describe the help, person, resource or contribution you need. Do not include private contact information."
        />
        <Button type="submit" variant="outline" disabled={controller.busy}>
          Save to Project
        </Button>
      </form>
      <form
        className="build-form build-divider"
        onSubmit={(event) => {
          void saveDraft(event);
        }}
        key={ask?.revision ?? 0}
      >
        <label className="build-field">
          <span>Type</span>
          <select name="kind" defaultValue={ask?.kind ?? "need"}>
            <option value="need">I need help</option>
            <option value="offer">I am offering help</option>
          </select>
        </label>
        <TextField
          label="Expires on"
          name="expiresOn"
          type="date"
          required
          value={
            ask?.expiresOn ?? addDays(calendarDay(new Date(data.loadedAt)), 30)
          }
          hint="Choose a date within 90 days. Expired asks stop appearing in discovery."
        />
        <Button
          type="submit"
          disabled={controller.busy || !project.currentAsk?.trim()}
        >
          Prepare private draft
        </Button>
        {formError ? <p role="alert">{formError}</p> : null}
      </form>
      {ask ? (
        <>
          <div className="build-preview">
            <strong>Saved version: {ask.title}</strong>
            <p>{ask.text}</p>
            <small>
              {ask.kind} · {ask.lifecycle} · expires {ask.expiresOn}
            </small>
          </div>
          <PublicationControls
            key={`${ask.id}-${ask.revision}`}
            publication={ask.publication}
            busy={controller.busy}
            url={`/asks/${ask.id}`}
            publish={() =>
              controller.send(
                "/api/building/asks",
                JSON.stringify({
                  action: "publish",
                  id: ask.id,
                  expectedRevision: ask.revision,
                  approveExactContent: true,
                }),
                "Your ask is public. No private channel was contacted.",
              )
            }
            withdraw={() =>
              controller.send(
                "/api/building/asks",
                JSON.stringify({
                  action: "withdraw",
                  id: ask.id,
                  expectedRevision: ask.revision,
                }),
                "Your ask was withdrawn from Buffalo-controlled reads.",
              )
            }
          />
          {ask.lifecycle === "open" ? (
            <form
              className="build-form"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void controller.send(
                  "/api/building/asks",
                  JSON.stringify({
                    action: "resolve",
                    id: ask.id,
                    expectedRevision: ask.revision,
                    resolution: valueOf(form, "resolution"),
                  }),
                  "Ask resolved.",
                );
              }}
            >
              <TextField
                label="What resolved it?"
                name="resolution"
                maxLength={1000}
                hint="Optional. This explanation follows the ask’s publication setting."
              />
              <Button
                type="submit"
                variant="outline"
                disabled={controller.busy}
              >
                Mark resolved
              </Button>
            </form>
          ) : null}
        </>
      ) : null}
      {project.privacy !== "public" ? (
        <p>
          Your Project is currently {project.privacy}. Its owner must
          deliberately publish the Project before its ask can appear publicly.{" "}
          <a href="/app">Open project controls</a>.
        </p>
      ) : null}
    </section>
  );
}
