"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  workspaceEvidenceSchema,
  type WorkspaceEvidence,
  type WorkspaceProject,
} from "../workspaceContracts";

import { buildingRequest, type BuildWorkspaceController } from "./client";
import { CheckField, PublicationControls, TextField, valueOf } from "./Fields";

import { Button } from "@/components/ui/Button";

export function ExhibitPanel({
  controller,
  project,
}: {
  controller: BuildWorkspaceController;
  project: WorkspaceProject;
}) {
  const [newId] = useState(() => globalThis.crypto.randomUUID());
  const [entries, setEntries] = useState<WorkspaceEvidence[]>([]);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const data = controller.data;
  const exhibit = data?.exhibits.find(
    (item) =>
      item.project.projectId === project.id &&
      item.project.ownerId === project.builderId,
  );
  const ask = data?.asks.find(
    (item) =>
      item.project.projectId === project.id &&
      item.project.ownerId === project.builderId,
  );
  useEffect(() => {
    const controller = new AbortController();
    setEntries([]);
    setEvidenceError(null);
    void buildingRequest(
      `/api/builder/work-entries?projectId=${encodeURIComponent(project.id)}&limit=100`,
      workspaceEvidenceSchema,
      undefined,
      "POST",
      fetch,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setEntries(result.entries);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setEvidenceError(
            error instanceof Error ? error.message : "Unable to load evidence",
          );
        }
      });
    return () => controller.abort();
  }, [project.id]);
  if (!data) {
    return null;
  }
  if (project.builderId !== data.builder.uid) {
    return (
      <p>
        The source Project’s owner controls its public exhibit. Contributions
        stay within your existing access.
      </p>
    );
  }
  const details = exhibit?.details;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await controller.send(
      "/api/building/exhibits",
      JSON.stringify({
        action: "save",
        id: exhibit?.id ?? newId,
        expectedRevision: exhibit?.revision ?? 0,
        project: { ownerId: project.builderId, projectId: project.id },
        details: {
          format: valueOf(form, "format"),
          question: valueOf(form, "question"),
          before: valueOf(form, "before"),
          now: valueOf(form, "now"),
          learned: valueOf(form, "learned"),
          nextNeed: valueOf(form, "nextNeed"),
          demoUrl: valueOf(form, "demoUrl") || null,
          allowScienceFairDisplay: form.has("scienceFair"),
        },
        workEntryIds: form.getAll("evidence").map(String),
        askId: form.has("linkAsk") ? (ask?.id ?? null) : null,
      }),
      "Exhibit draft saved. Review it before publication.",
    );
  }
  return (
    <section className="build-panel" aria-labelledby="exhibit-title">
      <h2 id="exhibit-title">Show the actual work</h2>
      <p>
        Make an exhibit from what exists, what changed and what you learned. A
        public exhibit does not book a science-fair table or publish a
        participant roster.
      </p>
      <form
        className="build-form"
        onSubmit={(event) => {
          void save(event);
        }}
        key={exhibit?.revision ?? 0}
      >
        <label className="build-field">
          <span>What kind of work?</span>
          <select name="format" defaultValue={details?.format ?? "software"}>
            <option value="software">Software</option>
            <option value="hardware">Hardware</option>
            <option value="research">Research</option>
            <option value="service">Service or business workflow</option>
            <option value="other">Other work</option>
          </select>
        </label>
        <TextField
          label="What were you trying to make happen?"
          name="question"
          required
          maxLength={500}
          value={details?.question ?? project.description ?? ""}
          multiline
        />
        <div className="build-columns">
          <TextField
            label="Before"
            name="before"
            required
            multiline
            value={details?.before}
          />
          <TextField
            label="Now"
            name="now"
            required
            multiline
            value={details?.now}
          />
        </div>
        <TextField
          label="What did you learn?"
          name="learned"
          multiline
          value={details?.learned}
        />
        <TextField
          label="What would help next?"
          name="nextNeed"
          multiline
          maxLength={1000}
          value={details?.nextNeed ?? project.currentAsk ?? ""}
        />
        <TextField
          label="Demo or artifact URL"
          name="demoUrl"
          type="url"
          value={details?.demoUrl ?? ""}
          maxLength={2048}
          hint="Optional. Use a link you have authority to share."
        />
        <fieldset className="build-evidence">
          <legend>Choose project evidence</legend>
          {evidenceError ? <p role="alert">{evidenceError}</p> : null}
          {!entries.length ? (
            <p>
              No work entries are available here yet. Add evidence to the
              existing Project, then return.
            </p>
          ) : null}
          {entries.map((entry) => (
            <label className="build-check" key={entry.id}>
              <input
                type="checkbox"
                name="evidence"
                value={entry.id}
                defaultChecked={
                  exhibit?.evidence.some(
                    (item) => item.workEntryId === entry.id,
                  ) ?? false
                }
              />
              <span>
                {entry.title}
                <small>
                  {" "}
                  · {entry.visibility}
                  {entry.agentDrafted ? "; awaiting your approval" : ""}
                </small>
              </span>
            </label>
          ))}
          <small>
            Up to 12 entries. Private or unapproved evidence can be prepared in
            a draft, but must be approved and public in the source Project
            before publication.
          </small>
        </fieldset>
        {ask ? (
          <CheckField name="linkAsk" checked={Boolean(exhibit?.askId)}>
            Link this Project’s ask for visitor follow-up.
          </CheckField>
        ) : (
          <p>Prepare a Project ask to give visitors a way to offer help.</p>
        )}
        <CheckField
          name="scienceFair"
          checked={details?.allowScienceFairDisplay}
        >
          Allow this exhibit to appear in the public science-fair gallery. This
          is separate from event registration.
        </CheckField>
        <Button type="submit" disabled={controller.busy}>
          Save private exhibit draft
        </Button>
      </form>
      {exhibit ? (
        <>
          <div className="build-preview">
            <strong>{exhibit.title}</strong>
            <p>{exhibit.details.question}</p>
            <p>Before: {exhibit.details.before}</p>
            <p>Now: {exhibit.details.now}</p>
            <p>Next: {exhibit.details.nextNeed || "No request listed"}</p>
            <p>{exhibit.evidence.length} selected evidence entries.</p>
          </div>
          <PublicationControls
            key={`${exhibit.id}-${exhibit.revision}`}
            publication={exhibit.publication}
            busy={controller.busy}
            url={`/exhibits/${exhibit.id}`}
            publish={() =>
              controller.send(
                "/api/building/exhibits",
                JSON.stringify({
                  action: "publish",
                  id: exhibit.id,
                  expectedRevision: exhibit.revision,
                  approveExactContent: true,
                }),
                "Exhibit published. Its source evidence remains under your control.",
              )
            }
            withdraw={() =>
              controller.send(
                "/api/building/exhibits",
                JSON.stringify({
                  action: "withdraw",
                  id: exhibit.id,
                  expectedRevision: exhibit.revision,
                }),
                "Exhibit withdrawn.",
              )
            }
          />
        </>
      ) : null}
    </section>
  );
}
