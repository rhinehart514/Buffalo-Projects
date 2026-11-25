import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OrganizationCreditsTile } from "@/profile/public/components/OrganizationCreditsTile";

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

describe("OrganizationCreditsTile", () => {
  it("names each organization and the work it credited", () => {
    render(
      <OrganizationCreditsTile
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
    render(<OrganizationCreditsTile credits={[credit()]} token="a b" />);
    expect(screen.getByRole("link", { name: "Room booking" })).toHaveAttribute(
      "href",
      "/b/jordan/room-booking?token=a%20b",
    );
  });

  it("renders nothing without credits", () => {
    const { container } = render(<OrganizationCreditsTile credits={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
