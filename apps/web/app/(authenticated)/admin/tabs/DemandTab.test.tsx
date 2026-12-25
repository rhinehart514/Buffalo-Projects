import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { DemandTab } from "./DemandTab";

import type { DemandReport } from "@/demand/contracts";

import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

const report: DemandReport = {
  generatedAt: "2026-09-25T18:00:00.000Z",
  since: "2026-08-29",
  until: "2026-09-25",
  searches: 20,
  shapes: 3,
  classifier: "jev",
  intents: [
    {
      intent: "events_making",
      label: "Maker and fabrication events",
      searches: 14,
      visitors: 9,
      zeroResult: 10,
      lowResult: 14,
      medianResults: 0,
    },
  ],
  gaps: [
    {
      intent: "events_making",
      label: "Maker and fabrication events",
      summary: "events, “maker weekend”",
      shape: {
        goal: "find",
        requestedLayers: ["event"],
        sectors: [],
        workModes: [],
        employmentTypes: [],
        entryLevel: false,
        noDegree: false,
        beginnerFriendly: false,
        payFloor: null,
        terms: ["maker", "weekend"],
        locations: [],
      },
      searches: 14,
      visitors: 9,
      medianResults: 0,
      maxResults: 1,
    },
  ],
  surfaces: { ask: 6, filter: 14 },
  zeroResultQueries: [
    { text: "welding apprenticeship", searches: 4, visitors: 3 },
  ],
  lookedFor: [
    {
      kind: "job",
      site: 40,
      agent: 12,
      none: 7,
      few: 2,
      terms: [
        {
          id: "sector-healthcare",
          label: "Healthcare jobs",
          none: 7,
          few: 2,
          site: 5,
          agent: 4,
          days: 3,
        },
      ],
    },
  ],
};

afterEach(() => mockAuthSignedOut());

beforeEach(() => {
  mockAuthSignedIn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ok: true, data: report })),
  );
});

it("shows unmet demand with counts from the latest report", async () => {
  render(<DemandTab />);
  expect(await screen.findByText("events, “maker weekend”")).toBeVisible();
  expect(
    screen.getByText(/14 searches by 9 visitors, 1 result at most/u),
  ).toBeVisible();
  expect(
    screen.getByRole("cell", { name: "Maker and fabrication events" }),
  ).toBeVisible();
  expect(screen.getByText("welding apprenticeship")).toBeVisible();
  expect(screen.getByText("4 searches, 3 visitors")).toBeVisible();
  expect(
    screen.getByText(/14 searches typed into the board, 6 searches asked/u),
  ).toBeVisible();
});

it("lists what searches named and didn't find, by kind, as searches", async () => {
  render(<DemandTab />);
  const jobs = await screen.findByRole("region", { name: "Jobs" });
  expect(jobs).toHaveTextContent("40 searches on the site, 12 by agents");
  expect(jobs).toHaveTextContent(
    "Healthcare jobs7 found nothing, 2 found one or two, on 3 days (5 site, 4 agent)",
  );
  expect(jobs).not.toHaveTextContent(/people|visitor/u);
});

it("explains an empty state before the first run", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({ ok: true, data: null }),
  );
  render(<DemandTab />);
  expect(await screen.findByText(/No demand report yet/u)).toBeVisible();
});
