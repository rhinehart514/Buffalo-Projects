import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProofPageJourney } from "../ProofPageJourney";
import type { Builder, Project, WorkEntry } from "@/types/domain";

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
] satisfies WorkEntry[];

describe("ProofPageJourney", () => {
  it("frames the public page as a work velocity record", () => {
    render(
      <ProofPageJourney
        builder={builder}
        milestones={[]}
        projects={projects}
        workEntries={workEntries}
        handle="jordan"
        vouchCount={2}
      />,
    );

    expect(
      screen.getByText("Public work velocity, newest first."),
    ).toBeInTheDocument();
    expect(screen.getByText("Public work velocity")).toBeInTheDocument();
    expect(screen.getAllByText("Shipped the public work ledger")).toHaveLength(
      2,
    );
    expect(
      screen.getByText("Logged by agent · Campus Launch Kit"),
    ).toBeInTheDocument();
    expect(screen.getByText("Work entries")).toBeInTheDocument();
    expect(screen.getByText("Sources")).toBeInTheDocument();
    expect(screen.getByText("Vouches")).toBeInTheDocument();
  });
});
