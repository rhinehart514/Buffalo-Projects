import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ExposureSection } from "../ExposureSection";

import type { Builder } from "@/domain/builderContract";
import { PublicPagesProvider } from "@/profile/ProfileShell";

const builder: Builder = {
  createdAt: new Date(0),
  email: "jordan@example.com",
  handle: "jordan",
  lastActiveAt: new Date(0),
  mode: "solo",
  name: "Jordan",
  privacy: "public",
  role: "builder",
  tags: [],
  track: "builder",
  uid: "b-1",
};

function renderSection(publicOpen: boolean) {
  render(
    <PublicPagesProvider value={publicOpen}>
      <ExposureSection builder={builder} onSaved={vi.fn()} />
    </PublicPagesProvider>,
  );
}

describe("ExposureSection", () => {
  it("says the public page is open while public pages are open", () => {
    renderSection(true);
    expect(screen.getByText("Open to anyone.")).toBeInTheDocument();
    expect(screen.queryByText(/Closed for now/)).not.toBeInTheDocument();
  });

  it("keeps the honest closed line while public pages are closed", () => {
    renderSection(false);
    expect(screen.getByText(/Closed for now/)).toBeInTheDocument();
  });
});
