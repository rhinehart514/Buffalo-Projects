import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  CreditsOnOthersProjects,
  CreditsTile,
} from "@/profile/public/components/CreditsTile";

import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

function credit(
  overrides: Partial<PublicEngagementCredit> = {},
): PublicEngagementCredit {
  return {
    id: "engagement-1",
    role: "requester",
    label: "Built for",
    partyLabel: "Asked for",
    party: {
      kind: "organization",
      id: "organization:hub",
      name: "The Hub",
      path: "/organizations/the-hub",
    },
    projectTitle: "Room booking",
    projectPath: "/b/jordan/room-booking",
    creditedAt: "2026-10-07T15:00:00.000Z",
    ...overrides,
  };
}

describe("CreditsTile", () => {
  it("names each organization and the work it credited", () => {
    render(
      <CreditsTile
        credits={[
          credit(),
          credit({
            id: "engagement-2",
            role: "user",
            label: "Used by",
            party: {
              kind: "organization",
              id: "organization:westside",
              name: "Westside Works",
              path: null,
            },
          }),
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Built for The Hub");
    expect(
      within(items[0]!).getByRole("link", { name: "The Hub" }),
    ).toHaveAttribute("href", "/organizations/the-hub");
    expect(
      within(items[0]!).getByRole("link", { name: "Room booking" }),
    ).toHaveAttribute("href", "/b/jordan/room-booking");
    expect(items[0]).toHaveTextContent("Oct 2026");
    // One statement, two signers: the Organization's confirmation is said.
    expect(items[0]).toHaveTextContent("Confirmed by The Hub");
    // An Organization without a public page is named, not linked.
    expect(items[1]).toHaveTextContent("Used by Westside Works");
    expect(
      within(items[1]!).queryByRole("link", { name: "Westside Works" }),
    ).toBeNull();
  });

  it("keeps a link-only profile's token on Project links", () => {
    render(<CreditsTile credits={[credit()]} token="a b" />);
    expect(screen.getByRole("link", { name: "Room booking" })).toHaveAttribute(
      "href",
      "/b/jordan/room-booking?token=a%20b",
    );
  });

  it("renders nothing without credits", () => {
    const { container } = render(<CreditsTile credits={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("names a person as the party beside Organizations", () => {
    render(
      <CreditsTile
        credits={[
          credit({
            id: "engagement-3",
            role: "contributor",
            label: "Made with",
            party: {
              kind: "builder",
              id: "dan",
              name: "Dan Reyes",
              path: "/b/dan",
            },
          }),
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Dan Reyes" })).toHaveAttribute(
      "href",
      "/b/dan",
    );
    expect(screen.getByText("Confirmed by Dan Reyes")).toBeInTheDocument();
  });
});

describe("CreditsOnOthersProjects", () => {
  it("says what the person helped make, and who confirmed it", () => {
    render(
      <CreditsOnOthersProjects
        credits={[
          credit({
            partyLabel: "Helped make",
            builderName: "Maya Chen",
            projectTitle: "Mural wall",
            projectPath: "/b/maya/mural-wall",
          }),
        ]}
        token="a b"
      />,
    );
    expect(screen.getByRole("link", { name: "Mural wall" })).toHaveAttribute(
      "href",
      "/b/maya/mural-wall?token=a%20b",
    );
    expect(screen.getByText(/Helped make/)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed by Maya Chen/)).toBeInTheDocument();
  });

  it("renders nothing without credits", () => {
    const { container } = render(<CreditsOnOthersProjects credits={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
