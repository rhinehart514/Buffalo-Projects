import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import SpacesPage, { metadata } from "../page";

describe("SpacesPage", () => {
  it("introduces Spaces without turning Events or venues into Buffalo Projects property", () => {
    render(<SpacesPage />);

    expect(
      screen.getByRole("heading", {
        name: "Places to build with Buffalo Projects.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Events are things people can attend\. Spaces are places where people can build with Buffalo Projects technology/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/independently owned and operated/i),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Browse all events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows 469 Franklin as the planned flagship and points to the honest next step", () => {
    render(<SpacesPage />);

    expect(screen.getByText("Planned flagship")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Buffalo Projects at 469 Franklin" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/There is no active Space or recurring schedule yet/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "See the planned Space" }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
    expect(
      screen.getByRole("link", { name: "Register interest" }),
    ).toHaveAttribute("href", "/open-cohort");
  });

  it("publishes accurate index metadata", () => {
    expect(metadata.title).toEqual({
      absolute: "Spaces in Buffalo | Buffalo Projects",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/spaces",
    });
    expect(metadata.description).toMatch(/planned first Space/i);
  });
});
