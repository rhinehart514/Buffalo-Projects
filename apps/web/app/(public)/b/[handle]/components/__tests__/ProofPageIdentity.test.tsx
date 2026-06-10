import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProofPageIdentity } from "../ProofPageIdentity";
import type { Builder } from "@/types/domain";

const builder = {
  uid: "builder-1",
  name: "Jordan Builder",
  handle: "jordan",
  privacy: "public",
  tags: [],
  createdAt: new Date("2026-05-01T12:00:00Z"),
  lastActiveAt: new Date("2026-05-30T12:00:00Z"),
} as Builder;

describe("ProofPageIdentity", () => {
  it("frames public signals as an at-a-glance summary", () => {
    render(
      <ProofPageIdentity
        builder={builder}
        siteUrl="https://buffalo.test"
        projectCount={2}
        workEntryCount={5}
        vouchCount={1}
      />,
    );

    expect(screen.getByText("At a glance")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Public work, sources, and validation are ready to inspect.",
      ),
    ).toBeInTheDocument();
    // No projectUrl on this builder → a single primary CTA into the work.
    expect(
      screen.getByRole("link", { name: "Inspect the work" }),
    ).toHaveAttribute("href", "#journey");
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Entries")).toBeInTheDocument();
  });
});
