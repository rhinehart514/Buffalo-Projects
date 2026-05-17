import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PacketPathPanel, type PacketPathStep } from "../NowPanels";

import type { Project } from "@/types/accelerator";

const project = {
  id: "project-1",
  builderId: "builder-1",
  title: "Campus Food Prototype",
  description: "A student ordering workflow for three dining halls.",
  privacy: "link",
  order: 0,
  createdAt: new Date("2026-05-01T12:00:00Z"),
  lastActiveAt: new Date("2026-05-10T12:00:00Z"),
} satisfies Project;

const steps = [
  {
    id: "capture",
    label: "Capture",
    detail: "2 drafts waiting in the project queue.",
    href: "/app",
    state: "ready",
  },
  {
    id: "compile",
    label: "Compile",
    detail: "4 evidence signals attached to this project.",
    href: "/app/projects/project-1/project",
    state: "ready",
  },
  {
    id: "repair",
    label: "Repair",
    detail: "1 missing gap and 2 medium gaps to strengthen.",
    href: "/app/projects/project-1/improve",
    state: "active",
  },
  {
    id: "send",
    label: "Send",
    detail: "Visibility is link; the project can travel.",
    href: "/app/projects/project-1/share",
    state: "ready",
  },
] satisfies PacketPathStep[];

describe("ProjectPathPanel", () => {
  it("renders the compile-to-send path for the active project page", () => {
    render(
      <PacketPathPanel
        project={project}
        steps={steps}
        nextAction="Add one outcome signal before sending."
        primaryHref="/app/projects/project-1/improve"
      />,
    );

    expect(screen.getByText("Project path")).toBeInTheDocument();
    expect(
      screen.getByText("Current project: Campus Food Prototype"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 drafts waiting in the project queue."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("4 evidence signals attached to this project."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 missing gap and 2 medium gaps to strengthen."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Add one outcome signal before sending."),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /Open next step/i }),
    ).toHaveAttribute("href", "/app/projects/project-1/improve");
    expect(screen.getByRole("link", { name: /Repair/i })).toHaveAttribute(
      "href",
      "/app/projects/project-1/improve",
    );
  }, 10_000);
});
