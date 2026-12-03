import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import FranklinSpacePage, { generateMetadata } from "../page";

describe("FranklinSpacePage", () => {
  it("introduces 469 Franklin and keeps operating authority with its operator", async () => {
    render(await FranklinSpacePage());

    expect(
      screen.getByRole("heading", { level: 1, name: "469 Franklin" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { name: "469 Franklin" }),
    ).toHaveLength(1);
    expect(screen.getByText("Spaces · Beta")).toBeInTheDocument();
    expect(
      screen.getByText(/469 Franklin is independently operated/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The operator runs 469 Franklin and decides access/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/planning in-person cohorts here/i),
    ).toHaveLength(1);
    expect(screen.queryByText(/flagship/i)).not.toBeInTheDocument();
  });

  it("offers the operator site and cohort interest once each", async () => {
    render(await FranklinSpacePage());

    const operatorLinks = screen
      .getAllByRole("link")
      .filter(
        (link) => link.getAttribute("href") === "https://469franklin.com/",
      );
    expect(operatorLinks).toHaveLength(1);
    expect(operatorLinks[0]).toHaveAccessibleName("Visit 469 Franklin ↗");
    expect(
      screen.getByRole("link", { name: "Cohort interest" }),
    ).toHaveAttribute("href", "/cohorts/interest");
    expect(screen.getAllByText("Cohort interest")).toHaveLength(1);
    expect(screen.queryByText(/Active Space/)).not.toBeInTheDocument();
  });

  it("labels facts in plain words", async () => {
    render(await FranklinSpacePage());

    for (const label of ["Address", "Run by", "Plans"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    for (const label of ["Place", "Operator", "Record", "Connected paths"]) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
  });

  it("connects source-backed activity without claiming an event", async () => {
    render(await FranklinSpacePage());

    expect(
      screen.getByRole("heading", { name: "Events at this address" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No current Event is linked to this address/i),
    ).toBeInTheDocument();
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
    expect(metadata.description).toMatch(/planning in-person cohorts/i);
  });
});
