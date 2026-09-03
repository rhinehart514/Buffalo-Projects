import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import SpacesPage, { metadata } from "../page";

describe("SpacesPage", () => {
  it("introduces Spaces without turning Events or venues into Buffalo Projects property", async () => {
    render(await SpacesPage());

    expect(
      screen.getByRole("heading", {
        name: "Places that can make more possible.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /A Space is a real place whose operator chooses what it can support/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/independent operator has confirmed the relationship/i),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Browse current Events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows one honest empty state instead of promoting the 469 draft", async () => {
    render(await SpacesPage());

    expect(
      screen.getByRole("heading", {
        name: "No active Spaces are published yet.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/authored its public facts/i)).toBeInTheDocument();
    expect(screen.queryByText("469 Franklin")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("publishes accurate index metadata", () => {
    expect(metadata.title).toEqual({
      absolute: "Spaces in Buffalo | Buffalo Projects",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/spaces",
    });
    expect(metadata.description).toMatch(/independently operated Spaces/i);
  });
});
