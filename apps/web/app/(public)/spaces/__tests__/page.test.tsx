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
      screen.getByText(/Each Space is run by its own operator/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Each Space is run by its own operator\. Find what a place currently offers/i,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Browse current Events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("keeps the active list honest while offering the planned 469 connection", async () => {
    render(await SpacesPage());

    expect(
      screen.getByRole("heading", {
        name: "No active Spaces are published yet.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /A Space appears here after its operator confirms the place/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "469 Franklin" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open the planning reference" }),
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
