"use client";

import { useState, type FormEvent } from "react";

import { calendarDay, weekStart } from "../calendar";
import type { WorkspaceProject } from "../workspaceContracts";

import type { BuildWorkspaceController } from "./client";
import { CheckField, PublicationControls, TextField, valueOf } from "./Fields";

import { Button } from "@/components/ui/Button";

export function ProductionPanel({
  controller,
  project,
}: {
  controller: BuildWorkspaceController;
  project: WorkspaceProject;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [newId, setNewId] = useState(() => globalThis.crypto.randomUUID());
  const [shipped, setShipped] = useState(true);
  const [opened, setOpened] = useState(false);
  const data = controller.data;
  if (!data) {
    return null;
  }
  if (!data.builder.teamOperator) {
    return (
      <p>
        Weekly BP × 469 output publication is reserved for team operators.
        Participants do not inherit the weekly open-source obligation.
      </p>
    );
  }
  if (project.builderId !== data.builder.uid) {
    return <p>Select a team Project you own before recording an output.</p>;
  }
  const outputs = data.outputs.filter(
    (output) =>
      output.project.ownerId === project.builderId &&
      output.project.projectId === project.id,
  );
  const record = outputs.find((output) => output.id === selectedId);
  const details = record?.details;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = record?.id ?? newId;
    const done = await controller.send(
      "/api/building/production",
      JSON.stringify({
        action: "save",
        id,
        expectedRevision: record?.revision ?? 0,
        project: { ownerId: project.builderId, projectId: project.id },
        details: {
          week: valueOf(form, "week"),
          title: valueOf(form, "title"),
          result: valueOf(form, "result"),
          qualifiedOn: valueOf(form, "qualifiedOn"),
          artifactUrl: valueOf(form, "artifactUrl"),
          artifactVersion: valueOf(form, "artifactVersion"),
          maintainer: valueOf(form, "maintainer"),
          shipment: shipped
            ? {
                deliveryEvidenceUrl: valueOf(form, "deliveryEvidenceUrl"),
                usableResult: form.has("usableResult"),
              }
            : null,
          opened: opened
            ? {
                sourceUrl: valueOf(form, "sourceUrl"),
                license: valueOf(form, "license"),
                licenseUrl: valueOf(form, "licenseUrl"),
                readmeUrl: valueOf(form, "readmeUrl"),
                instructionsUrl: valueOf(form, "instructionsUrl"),
                limitations: valueOf(form, "limitations"),
                contributionUrl: valueOf(form, "contributionUrl"),
                rightsConfirmed: form.has("rightsConfirmed"),
                cleanCheckoutVerified: form.has("cleanCheckoutVerified"),
              }
            : null,
        },
      }),
      "Output saved as a private record. The ledger changes only after explicit publication.",
    );
    if (done) {
      setSelectedId(id);
    }
  }
  return (
    <section className="build-panel" aria-labelledby="production-title">
      <h2 id="production-title">Ship or open this week</h2>
      <p>
        This is the BP × 469 team’s commitment. A record is an attestation with
        inspectable evidence, not automatic proof of customer adoption.
      </p>
      <label className="build-field">
        <span>Output record</span>
        <select
          value={selectedId}
          onChange={(event) => {
            setSelectedId(event.target.value);
            const chosen = outputs.find(
              (output) => output.id === event.target.value,
            );
            setShipped(chosen ? Boolean(chosen.details.shipment) : true);
            setOpened(Boolean(chosen?.details.opened));
          }}
        >
          <option value="">New output</option>
          {outputs.map((output) => (
            <option key={output.id} value={output.id}>
              {output.details.week}: {output.details.title} (
              {output.publication})
            </option>
          ))}
        </select>
      </label>
      <form
        className="build-form"
        onSubmit={(event) => {
          void save(event);
        }}
        key={`${selectedId}-${record?.revision ?? newId}`}
      >
        <div className="build-columns">
          <TextField
            label="Operating week, Monday"
            name="week"
            type="date"
            required
            value={
              details?.week ?? weekStart(calendarDay(new Date(data.loadedAt)))
            }
            hint={
              record
                ? "The week cannot be moved after the record is created."
                : "Monday through Sunday in America/New_York."
            }
          />
          <TextField
            label="Date it became usable"
            name="qualifiedOn"
            type="date"
            required
            value={details?.qualifiedOn ?? calendarDay(new Date(data.loadedAt))}
          />
        </div>
        <TextField
          label="Output title"
          name="title"
          required
          maxLength={160}
          value={details?.title ?? project.title}
        />
        <TextField
          label="What became usable, and by whom?"
          name="result"
          required
          multiline
          value={details?.result}
        />
        <TextField
          label="Artifact URL"
          name="artifactUrl"
          type="url"
          required
          maxLength={2048}
          value={details?.artifactUrl}
        />
        <div className="build-columns">
          <TextField
            label="Version or revision"
            name="artifactVersion"
            required
            maxLength={128}
            value={details?.artifactVersion}
          />
          <TextField
            label="Maintenance owner or unsupported status"
            name="maintainer"
            required
            maxLength={160}
            value={details?.maintainer}
          />
        </div>
        <label className="build-check">
          <input
            type="checkbox"
            checked={shipped}
            onChange={(event) => setShipped(event.target.checked)}
          />
          <span>Shipped to its intended users</span>
        </label>
        {shipped ? (
          <div className="build-form">
            <TextField
              label="Delivery evidence URL"
              name="deliveryEvidenceUrl"
              type="url"
              required
              maxLength={2048}
              value={details?.shipment?.deliveryEvidenceUrl}
            />
            <CheckField
              name="usableResult"
              checked={Boolean(details?.shipment)}
            >
              I verified that the delivered result is usable, not just committed
              or demonstrated internally.
            </CheckField>
          </div>
        ) : null}
        <label className="build-check">
          <input
            type="checkbox"
            checked={opened}
            onChange={(event) => setOpened(event.target.checked)}
          />
          <span>Opened for others to use and build on</span>
        </label>
        {opened ? (
          <div className="build-form build-divider">
            <TextField
              label="Public source or editable design files"
              name="sourceUrl"
              type="url"
              required
              maxLength={2048}
              value={details?.opened?.sourceUrl}
            />
            <div className="build-columns">
              <TextField
                label="License"
                name="license"
                required
                maxLength={128}
                value={details?.opened?.license}
              />
              <TextField
                label="License URL"
                name="licenseUrl"
                type="url"
                required
                maxLength={2048}
                value={details?.opened?.licenseUrl}
              />
            </div>
            <TextField
              label="README or project description URL"
              name="readmeUrl"
              type="url"
              required
              maxLength={2048}
              value={details?.opened?.readmeUrl}
            />
            <TextField
              label="Run, build or use instructions URL"
              name="instructionsUrl"
              type="url"
              required
              maxLength={2048}
              value={details?.opened?.instructionsUrl}
            />
            <TextField
              label="Known limitations"
              name="limitations"
              multiline
              required
              maxLength={1000}
              value={details?.opened?.limitations}
            />
            <TextField
              label="Contribution or fork instructions URL"
              name="contributionUrl"
              type="url"
              required
              maxLength={2048}
              value={details?.opened?.contributionUrl}
            />
            <CheckField
              name="rightsConfirmed"
              checked={Boolean(details?.opened)}
            >
              The team has publication rights. No private participant, customer
              or partner material is included without authority.
            </CheckField>
            <CheckField
              name="cleanCheckoutVerified"
              checked={Boolean(details?.opened)}
            >
              A clean checkout or reproduction was verified without private
              credentials.
            </CheckField>
          </div>
        ) : null}
        <Button
          type="submit"
          disabled={controller.busy || (!shipped && !opened)}
        >
          Save output record
        </Button>
      </form>
      {record ? (
        <>
          <div className="build-preview">
            <strong>{record.details.title}</strong>
            <p>{record.details.result}</p>
            <p>
              {record.details.week}: {record.details.shipment ? "shipped" : ""}
              {record.details.shipment && record.details.opened ? " and " : ""}
              {record.details.opened ? "opened" : ""}
            </p>
            <p>Artifact: {record.details.artifactUrl}</p>
          </div>
          <PublicationControls
            key={`${record.id}-${record.revision}`}
            publication={record.publication}
            busy={controller.busy}
            url={`/production/${record.id}`}
            publish={() =>
              controller.send(
                "/api/building/production",
                JSON.stringify({
                  action: "publish",
                  id: record.id,
                  expectedRevision: record.revision,
                  approveExactContent: true,
                }),
                "Output published to the production record.",
              )
            }
            withdraw={() =>
              controller.send(
                "/api/building/production",
                JSON.stringify({
                  action: "withdraw",
                  id: record.id,
                  expectedRevision: record.revision,
                }),
                "Output withdrawn from public reads.",
              )
            }
          />
          <Button
            variant="outline"
            onClick={() => {
              setSelectedId("");
              setNewId(globalThis.crypto.randomUUID());
              setShipped(true);
              setOpened(false);
            }}
          >
            Prepare another output
          </Button>
        </>
      ) : null}
    </section>
  );
}
