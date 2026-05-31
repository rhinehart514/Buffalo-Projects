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
  it("frames public signals as work velocity", () => {
    render(
      <ProofPageIdentity
        builder={builder}
        siteUrl="https://buffalo.test"
        projectCount={2}
        workEntryCount={5}
        vouchCount={1}
      />,
    );

    expect(screen.getByText("Work velocity")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Public work, sources, and validation are ready to inspect.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Read the work log" }),
    ).toHaveAttribute("href", "#journey");
    expect(screen.getByText("Entries")).toBeInTheDocument();
  });
});
