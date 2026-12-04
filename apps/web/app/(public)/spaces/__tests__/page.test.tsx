import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import SpacesPage, { metadata } from "../page";

describe("SpacesPage", () => {
  it("introduces Spaces without turning Events or venues into Buffalo Projects property", async () => {
    render(await SpacesPage());

    expect(
      screen.getByRole("heading", {
        name: "Spaces in Buffalo",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Register a place you operate/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Spaces is in beta/)).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Register your space" }),
    ).toHaveAttribute("href", "/spaces/register");
  });

  it("introduces the flagship separately from published active Spaces", async () => {
    render(await SpacesPage());

    // No published Spaces: no directory, only the planned flagship.
    expect(
      screen.queryByRole("heading", { name: "Spaces" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("469 Franklin · Spaces beta")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "469 Franklin" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explore 469 Franklin" }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
  });

  it("publishes accurate index metadata", () => {
    expect(metadata.title).toEqual({
      absolute: "Spaces in Buffalo | Buffalo Projects",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/spaces",
    });
    expect(metadata.description).toMatch(/operator-published Spaces/i);
  });
});
