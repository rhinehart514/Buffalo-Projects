import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { ProofPageJourney } from "../ProofPageJourney";
import { LazyMotionProvider } from "@/components/motion";
import type { Builder, Project, WorkEntry } from "@/types/domain";

// ProofPageJourney now lands new work via the CATCH gesture (framer `m`
// components under a strict LazyMotion). Provide the same provider the app
// mounts so the motion components render in isolation.
function renderJourney(ui: ReactElement) {
  return render(<LazyMotionProvider>{ui}</LazyMotionProvider>);
}

const builder = {
  uid: "builder-1",
  name: "Jordan Builder",
  handle: "jordan",
  privacy: "public",
  tags: [],
  createdAt: new Date("2026-05-01T12:00:00Z"),
  lastActiveAt: new Date("2026-05-30T12:00:00Z"),
} as Builder;

const projects = [
  {
    id: "project-1",
    builderId: "builder-1",
    title: "Campus Launch Kit",
    description: "A shipped tool for campus event teams.",
    privacy: "public",
    order: 0,
    createdAt: new Date("2026-05-01T12:00:00Z"),
    lastActiveAt: new Date("2026-05-30T12:00:00Z"),
  },
] satisfies Project[];

const workEntries = [
  {
    id: "entry-1",
    builderId: "builder-1",
    projectId: "project-1",
    source: "mcp",
    title: "Shipped the public work ledger",
    annotation: "Made velocity inspectable from the public page.",
    visibility: "public",
    dateKey: "2026-05-30",
    occurredAt: new Date("2026-05-30T12:00:00Z"),
    createdAt: new Date("2026-05-30T12:00:00Z"),
  },
  // A milestone-grade entry, folded into the work-entry shape by getWorkLog.
  {
    id: "entry-narrative",
    builderId: "builder-1",
    projectId: "project-1",
    source: "manual",
    title: "Launched v1 to the campus team",
    visibility: "public",
    dateKey: "2026-05-29",
    narrative: {
      shipped: "Launched v1 to the campus team",
      learned: "Event leads want one-click exports",
      next: "",
    },
    occurredAt: new Date("2026-05-29T12:00:00Z"),
    createdAt: new Date("2026-05-29T12:00:00Z"),
  },
] satisfies WorkEntry[];

describe("ProofPageJourney", () => {
  it("frames the public page as a record of shipped work", () => {
    renderJourney(
      <ProofPageJourney
        builder={builder}
        projects={projects}
        workEntries={workEntries}
        handle="jordan"
      />,
    );

    expect(
      screen.getByText("What's shipped, newest first."),
    ).toBeInTheDocument();
    // Bare entry renders as a log line with its actor + project.
    expect(
      screen.getByText("Shipped the public work ledger"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("From AI assistant · Campus Launch Kit"),
    ).toBeInTheDocument();
  });

  it("folds a milestone-grade narrative entry into the timeline", () => {
    renderJourney(
      <ProofPageJourney
        builder={builder}
        projects={projects}
        workEntries={workEntries}
        handle="jordan"
      />,
    );

    // The narrative entry renders its shipped/learned lines...
    expect(
      screen.getByText("Launched v1 to the campus team"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Event leads want one-click exports"),
    ).toBeInTheDocument();
    // ...but an empty "next" line renders as nothing (no-filler rule).
    expect(screen.queryByText("Next")).not.toBeInTheDocument();
  });
});
