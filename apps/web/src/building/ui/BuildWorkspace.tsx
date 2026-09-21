"use client";

import { useState } from "react";

import { AskPanel } from "./AskPanel";
import { useBuildWorkspace, type BuildWorkspaceController } from "./client";
import { CyclePanel } from "./CyclePanel";
import { ExhibitPanel } from "./ExhibitPanel";
import { ProductionPanel } from "./ProductionPanel";
import { ResponsesPanel } from "./ResponsesPanel";
import "./building.css";

import { Button } from "@/components/ui/Button";

type Section = "build" | "ask" | "exhibit" | "responses" | "production";
const sections: readonly { id: Section; label: string }[] = [
  { id: "build", label: "Your build" },
  { id: "ask", label: "Ask or offer" },
  { id: "exhibit", label: "Exhibit" },
  { id: "responses", label: "Responses" },
  { id: "production", label: "Weekly output" },
];

export function BuildWorkspaceView({
  controller,
}: {
  controller: BuildWorkspaceController;
}) {
  const [section, setSection] = useState<Section>("build");
  const [projectId, setProjectId] = useState("");
  const data = controller.data;
  const project =
    data?.projects.find(
      (item) => `${item.builderId}/${item.id}` === projectId,
    ) ?? data?.projects[0];
  return (
    <div className="build-workspace">
      <header className="build-heading">
        <div>
          <h1>Make progress on something real.</h1>
          <p>
            Your project, a focused build period, and useful help from Buffalo.
            You choose what becomes public.
          </p>
        </div>
        <div className="build-links">
          <a href="/app">All work</a>
          <a href="/asks">Public asks</a>
          <a href="/science-fair">Science fair</a>
        </div>
      </header>
      {controller.error ? (
        <div className="build-status build-error" role="alert">
          <p>{controller.error}</p>
          <Button
            variant="outline"
            disabled={controller.loading}
            onClick={() => {
              void controller.reload();
            }}
          >
            Reload saved work
          </Button>
        </div>
      ) : null}
      {controller.message ? (
        <p className="build-status" role="status">
          {controller.message}
        </p>
      ) : null}
      {controller.loading && !data ? (
        <p role="status" aria-busy="true">
          Loading your Projects and build records…
        </p>
      ) : null}
      {data && !data.projects.length ? (
        <div className="build-empty">
          <h2>Start with a Project.</h2>
          <p>
            Add your own work, or accept an existing Project invitation. You do
            not need to publish it to start building.
          </p>
          <a href="/app/projects/new">Create a private Project</a>
        </div>
      ) : null}
      {data && project ? (
        <>
          <label className="build-project-picker">
            <span>Current Project</span>
            <select
              value={`${project.builderId}/${project.id}`}
              onChange={(event) => setProjectId(event.target.value)}
            >
              {data.projects.map((item) => (
                <option
                  key={`${item.builderId}/${item.id}`}
                  value={`${item.builderId}/${item.id}`}
                >
                  {item.title} ({item.privacy})
                </option>
              ))}
            </select>
          </label>
          <nav className="build-tabs" aria-label="Build workspace sections">
            {sections
              .filter(
                (item) => item.id !== "production" || data.builder.teamOperator,
              )
              .map((item) => (
                <Button
                  variant="ghost"
                  key={item.id}
                  aria-current={section === item.id ? "page" : undefined}
                  onClick={() => setSection(item.id)}
                >
                  {item.label}
                </Button>
              ))}
          </nav>
          <div
            key={`${project.builderId}/${project.id}`}
            aria-busy={controller.busy}
          >
            {section === "build" ? (
              <CyclePanel controller={controller} project={project} />
            ) : null}
            {section === "ask" ? (
              <AskPanel controller={controller} project={project} />
            ) : null}
            {section === "exhibit" ? (
              <ExhibitPanel controller={controller} project={project} />
            ) : null}
            {section === "responses" ? (
              <ResponsesPanel controller={controller} />
            ) : null}
            {section === "production" ? (
              <ProductionPanel controller={controller} project={project} />
            ) : null}
          </div>
          <p className="build-divider">
            <small>
              Showing up to {data.recordLimit} records per section. Project work
              remains in the existing workspace. Public copies and printed
              exhibits cannot be recalled after someone saves them.
            </small>
          </p>
        </>
      ) : null}
    </div>
  );
}

export function BuildWorkspace() {
  const controller = useBuildWorkspace();
  return <BuildWorkspaceView controller={controller} />;
}
