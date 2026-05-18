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
    label: "Receipts",
    detail: "2 receipts waiting in the queue.",
    href: "/app",
    state: "ready",
  },
  {
    id: "compile",
    label: "Proof",
    detail: "4 evidence signals attached to this proof page.",
    href: "/app/project-1",
    state: "ready",
  },
  {
    id: "repair",
    label: "Trust gap",
    detail: "1 missing gap and 2 medium gaps before sending.",
    href: "/app/project-1",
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

describe("PacketPathPanel", () => {
  it("renders the receipt-to-proof loop for the active proof object", () => {
    render(
      <PacketPathPanel
        project={project}
        steps={steps}
        nextAction="Add one outcome signal before sending."
        primaryHref="/app/project-1"
      />,
    );

    expect(screen.getByText("Receipt loop")).toBeInTheDocument();
    expect(
      screen.getByText("Receipts are compounding into Campus Food Prototype."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 receipts waiting in the queue."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("4 evidence signals attached to this proof page."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 missing gap and 2 medium gaps before sending."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Add one outcome signal before sending."),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Open proof/i })).toHaveAttribute(
      "href",
      "/app/project-1",
    );
    expect(screen.getByRole("link", { name: /Trust gap/i })).toHaveAttribute(
      "href",
      "/app/project-1",
    );
  }, 10_000);
});
