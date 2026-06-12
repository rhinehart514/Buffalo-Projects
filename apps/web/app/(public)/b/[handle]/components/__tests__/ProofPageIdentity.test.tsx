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
    // No projectUrl on this builder → a single primary CTA into the work.
    expect(screen.getByRole("link", { name: "See the work" })).toHaveAttribute(
      "href",
      "#journey",
    );
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Work entries")).toBeInTheDocument();
    // A count of 1 reads as the singular noun, not "1 Vouches".
    expect(screen.getByText("Vouch")).toBeInTheDocument();
    expect(screen.queryByText("Vouches")).not.toBeInTheDocument();
  });

  it("renders no boilerplate one-liner and no zero-count tiles", () => {
    render(
      <ProofPageIdentity
        builder={builder}
        siteUrl="https://buffalo.test"
        projectCount={1}
        workEntryCount={0}
        vouchCount={0}
      />,
    );

    // A builder with no one-liner gets silence, not system copy.
    expect(
      screen.queryByText(/one page built to travel/i),
    ).not.toBeInTheDocument();
    // Zero counts are omitted instead of shown as "- Pending".
    expect(screen.queryByText("Work entries")).not.toBeInTheDocument();
    expect(screen.queryByText("Vouches")).not.toBeInTheDocument();
    expect(screen.queryByText("Pending")).not.toBeInTheDocument();
  });
});
