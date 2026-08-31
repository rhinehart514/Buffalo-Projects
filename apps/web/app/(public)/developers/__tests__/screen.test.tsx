import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import cliPackage from "../../../../../cli/package.json";
import mcpPackage from "../../../../../mcp/package.json";
import { DevelopersScreen } from "../screen";

describe("DevelopersScreen", () => {
  it("renders a compact, accurate existing-account compatibility contract", () => {
    render(<DevelopersScreen />);

    expect(
      screen.getByRole("heading", { name: "Tools for existing accounts." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Owner-authorized continuity." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Structured JSON for shared builder records.",
      }),
    ).toBeInTheDocument();

    const examples = document.querySelectorAll("pre[tabindex='0']");
    expect(examples).toHaveLength(3);
    for (const example of examples) {
      expect(example).toHaveAttribute("tabindex", "0");
    }

    expect(screen.getAllByText(/buffalo --help/).length).toBeGreaterThan(0);
    expect(screen.getByText(/GET \/b\/\{handle\}\/json/)).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: `${cliPackage.name} on npm` }),
    ).toHaveAttribute(
      "href",
      `https://www.npmjs.com/package/${cliPackage.name}`,
    );
    expect(
      screen.getByRole("link", { name: `${mcpPackage.name} on npm` }),
    ).toHaveAttribute(
      "href",
      `https://www.npmjs.com/package/${mcpPackage.name}`,
    );

    expect(
      screen.getByRole("link", { name: "Explore Buffalo Projects" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Working room" })).toHaveAttribute(
      "href",
      "/open-cohort",
    );
  });

  it("does not copy a stale tool catalog or point at the Buffalo Apply repo", () => {
    render(<DevelopersScreen />);

    expect(screen.queryByText("buffalo.check_density")).not.toBeInTheDocument();
    expect(screen.queryByText("buffalo.match_targets")).not.toBeInTheDocument();
    expect(
      document.querySelector(
        'a[href="https://github.com/rhinehart514/buffalo-projects-tools"]',
      ),
    ).not.toBeInTheDocument();
    for (const id of [
      "auth",
      "boundary",
      "cli",
      "install",
      "json",
      "mcp-prompts",
      "mcp-tools",
      "resources",
    ]) {
      expect(document.getElementById(id)).toBeInTheDocument();
    }
  });
});
