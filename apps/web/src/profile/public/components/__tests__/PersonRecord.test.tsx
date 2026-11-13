import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PersonRecord } from "@/profile/public/components/PersonRecord";
import type { ProfileGridRow } from "@/projectImport/profileGrid";

const row = (overrides: Partial<ProfileGridRow>): ProfileGridRow => ({
  repo: "link/named-shop",
  title: "West Side Screen Print",
  stage: "Live",
  liveUrl: "https://etsy.com/shop/wssp",
  iconHost: null,
  people: [],
  commitsByDay: [],
  commits30d: 0,
  commitsCapped: false,
  deploys: [],
  isPublic: true,
  backBurner: false,
  repoUrl: null,
  line: "Shirts and totes for teams and shops",
  jobs: null,
  events: { basis: "", total: 0, items: [] },
  ...overrides,
});

describe("PersonRecord", () => {
  it("shows what someone is making in their own line, and the roles they let out", () => {
    render(
      <PersonRecord
        making={[row({})]}
        roles={[
          {
            title: "Medical Billing Coordinator",
            at: "Kaleida Health",
            when: "2019 – 2026",
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("link", { name: "West Side Screen Print" }),
    ).toHaveAttribute("href", "https://etsy.com/shop/wssp");
    expect(
      screen.getByText("Shirts and totes for teams and shops"),
    ).toBeVisible();
    expect(screen.getByText("Medical Billing Coordinator")).toBeVisible();
    expect(screen.getByText("2019 – 2026")).toBeVisible();
  });

  it("renders nothing for a person who let nothing out", () => {
    const { container } = render(
      <PersonRecord making={[row({ line: null })]} roles={[]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
