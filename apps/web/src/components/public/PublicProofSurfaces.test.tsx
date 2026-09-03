import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FeaturedProjectProof } from "./PublicProofSurfaces";

/** Public proof stays a product composition rather than a shared primitive. */
describe("FeaturedProjectProof", () => {
  it("uses work-first default labels", () => {
    render(
      <FeaturedProjectProof
        title="Campus scheduler"
        claim="Shipped a scheduling tool for student builders."
        href="/b/jordan/campus-scheduler"
        strongestArtifact="Live work / Repository"
      />,
    );

    expect(screen.getByRole("link", { name: /Open work/i })).toHaveAttribute(
      "href",
      "/b/jordan/campus-scheduler",
    );
    expect(screen.getByText("Backed by")).toBeInTheDocument();
  });

  it("omits the claim and artifact sections when there is nothing real to show", () => {
    render(<FeaturedProjectProof title="Campus scheduler" />);

    expect(screen.getByText("Campus scheduler")).toBeInTheDocument();
    expect(screen.queryByText("Backed by")).not.toBeInTheDocument();
  });

  it("allows callers to customize action and artifact labels", () => {
    render(
      <FeaturedProjectProof
        title="Campus scheduler"
        claim="Shipped a scheduling tool for student builders."
        href="/b/jordan/campus-scheduler"
        actionLabel="Inspect project"
        artifactLabel="Best signal"
        strongestArtifact="Live work / Repository"
      />,
    );

    expect(
      screen.getByRole("link", { name: /Inspect project/i }),
    ).toHaveAttribute("href", "/b/jordan/campus-scheduler");
    expect(screen.getByText("Best signal")).toBeInTheDocument();
  });
});
