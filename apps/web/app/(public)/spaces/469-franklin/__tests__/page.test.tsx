import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import FranklinSpacePage, { generateMetadata } from "../page";

describe("FranklinSpacePage", () => {
  it("introduces the flagship and keeps operating authority with 469 Franklin", async () => {
    render(await FranklinSpacePage());

    expect(
      screen.getByRole("heading", { level: 1, name: "469 Franklin" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Our first flagship Space")).toBeInTheDocument();
    expect(
      screen.getByText(/469 Franklin controls what happens in the building/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/independently operated place in Allentown/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Visit 469 Franklin ↗" }),
    ).toHaveAttribute("href", "https://469franklin.com/");
  });

  it("keeps the operator site and Buffalo Projects interest path distinct", async () => {
    render(await FranklinSpacePage());

    expect(
      screen.getByRole("heading", {
        name: "Visit the operator's website",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Working-room interest" }),
    ).toHaveAttribute("href", "/open-cohort");
    expect(
      screen.getByRole("link", { name: "Open the 469 Franklin site ↗" }),
    ).toHaveAttribute("href", "https://469franklin.com/");
    expect(screen.queryByText(/Active Space/)).not.toBeInTheDocument();
  });

  it("connects source-backed activity without claiming an event", async () => {
    render(await FranklinSpacePage());

    expect(
      screen.getByRole("heading", { name: "Working-room interest" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Events at this address" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No current Event is linked to this Place/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Register interest",
      }),
    ).toHaveAttribute("href", "/open-cohort");
    expect(
      screen.getByRole("link", { name: "Browse all Events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("keeps the unpublished flagship out of search indexing", async () => {
    const metadata = await generateMetadata();
    expect(metadata.title).toEqual({
      absolute: "469 Franklin Space",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/spaces/469-franklin",
    });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.description).toMatch(/independently operated place/i);
  });
});
