import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectBriefs } from "./ProjectBriefs";

describe("project briefs on your profile", () => {
  it("shows the brief's wording beside the exact confirmed work line", () => {
    render(
      <ProjectBriefs
        onRetry={() => undefined}
        matches={[
          {
            organizationId: "org",
            organizationName: "Demo organization",
            offeringId: "brief",
            title: "CNC enclosure",
            description: "Make a protective case",
            deadline: null,
            path: "/app/connect/org?offering=brief",
            projectId: "p",
            projectTitle: "Your work",
            because: ["CNC"],
            shownSkill: {
              label: "CNC",
              briefQuote: "CNC enclosure",
              workLine: "CNC-routed the enclosure",
            },
          },
        ]}
      />,
    );
    expect(
      screen.getByText(/The brief names CNC: “CNC enclosure”/),
    ).toBeVisible();
    expect(
      screen.getByText(/Your work says: “CNC-routed the enclosure”/),
    ).toBeVisible();
  });
  it("links to the precise organization brief and explains the match", () => {
    render(
      <ProjectBriefs
        onRetry={() => undefined}
        matches={[
          {
            organizationId: "org",
            organizationName: "Demo organization",
            offeringId: "brief",
            title: "Community event signup",
            description: "Build an attendance form",
            deadline: null,
            path: "/app/connect/org?offering=brief",
            projectId: "p",
            projectTitle: "Door list",
            because: ["community", "event"],
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Read brief/ })).toHaveAttribute(
      "href",
      "/app/connect/org?offering=brief",
    );
    expect(
      screen.getByText(/Shares “community, event” with Door list/),
    ).toBeInTheDocument();
  });
  it("distinguishes a failed read from no matching work and offers retry", () => {
    const retry = vi.fn();
    const { rerender } = render(
      <ProjectBriefs matches={null} onRetry={retry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try briefs again" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(
      screen.queryByText(/No matching briefs yet/),
    ).not.toBeInTheDocument();
    rerender(<ProjectBriefs matches={[]} onRetry={retry} />);
    expect(screen.getByText(/No matching briefs yet/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Try briefs again" }),
    ).not.toBeInTheDocument();
  });
});
