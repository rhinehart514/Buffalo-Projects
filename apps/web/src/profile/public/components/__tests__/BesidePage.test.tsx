import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BesidePage, visitorHasBesidePage } from "../BesidePage";

import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

const credit: PublicEngagementCredit = {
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
};

const empty = {
  projection: { organizationCredits: [], personCredits: [], partyCredits: [] },
  nights: [],
};

describe("what sits beside a builder's page", () => {
  it("shows a visitor nothing when there is nothing to read", () => {
    expect(visitorHasBesidePage(empty)).toBe(false);
    expect(
      visitorHasBesidePage({
        projection: {
          organizationCredits: [credit],
          personCredits: [],
          partyCredits: [],
        },
        nights: [],
      }),
    ).toBe(true);
  });

  it("draws only confirmed credits for a visitor, with no controls", () => {
    render(
      <BesidePage
        projection={{
          organizationCredits: [credit],
          personCredits: [],
          partyCredits: [],
        }}
        nights={[]}
        handle="jordan"
        token={undefined}
      />,
    );
    expect(screen.getByText("Confirmed by The Hub")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/Waiting for/)).toBeNull();
  });

  it("draws for the owner even when they have no confirmed credits yet", () => {
    const { container } = render(
      <BesidePage
        {...empty}
        handle="jordan"
        token={undefined}
        ownHandle="jordan"
      />,
    );
    // Their waiting credits load in the browser for the signed-in owner only;
    // until then, and for anyone else, the tile has nothing to show.
    expect(container).toBeEmptyDOMElement();
  });

  it("has something to read when the person is credited on someone else's project", () => {
    const projection = {
      organizationCredits: [],
      personCredits: [],
      partyCredits: [credit],
    };
    expect(visitorHasBesidePage({ projection, nights: [] })).toBe(true);
    render(
      <BesidePage
        projection={projection}
        nights={[]}
        handle="dan"
        token={undefined}
      />,
    );
    expect(screen.getByText("Worked on")).toBeInTheDocument();
  });
});
