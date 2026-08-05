import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MobileActionDock } from "./MobileActionDock";
import { SourceStatusDock } from "./SourceStatusDock";

function TestIcon() {
  return <span aria-hidden="true">I</span>;
}

describe("SourceStatusDock", () => {
  const items = [
    {
      id: "mcp",
      label: "MCP",
      detail: "Agents can write work.",
      state: "connected" as const,
      icon: <TestIcon />,
      href: "/app/settings#sources",
    },
    {
      id: "github",
      label: "GitHub",
      detail: "Repos can feed work.",
      state: "idle" as const,
      icon: <TestIcon />,
    },
    {
      id: "cli",
      label: "CLI",
      detail: "Local pushes are queued.",
      state: "soon" as const,
      icon: <TestIcon />,
    },
  ];

  it("renders source state without claiming unavailable sources are live", () => {
    render(
      <SourceStatusDock
        title="Source dock"
        caption="Real inputs only."
        items={items}
      />,
    );

    expect(screen.getByText("Source dock")).toBeInTheDocument();
    expect(screen.getByText("Real inputs only.")).toBeInTheDocument();
    expect(screen.getByText("MCP")).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("GitHub")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("CLI")).toBeInTheDocument();
    expect(screen.getByText("Soon")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /MCP/i })).toHaveAttribute(
      "href",
      "/app/settings#sources",
    );
  });

  it("can stack source rows for narrow inspector surfaces", () => {
    const { container } = render(
      <SourceStatusDock title="Sources" items={items} layout="stack" />,
    );

    const sourceGrid = container.querySelector(".mt-3.grid");
    expect(sourceGrid).not.toHaveClass("sm:grid-cols-3");
  });
});

describe("MobileActionDock", () => {
  it("renders mobile actions with one primary command", () => {
    const publish = vi.fn();

    render(
      <MobileActionDock
        actions={[
          {
            id: "publish",
            label: "Publish",
            icon: <TestIcon />,
            onClick: publish,
            primary: true,
          },
          {
            id: "settings",
            label: "Settings",
            href: "/app/settings",
          },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: /Publish/i })).toHaveClass(
      "bg-foreground",
    );
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/app/settings",
    );
  });
});
