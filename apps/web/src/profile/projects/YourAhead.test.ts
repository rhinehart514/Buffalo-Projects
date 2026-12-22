import { expect, it } from "vitest";

import { datesAcross } from "./YourAhead";

import type { AddedItem } from "@/projectRecord/added";

const added = (path: string, date: string | null): AddedItem => ({
  path,
  kind: "event",
  title: path,
  organization: "Someone",
  date,
  detail: null,
  addedAt: "2026-12-01T00:00:00.000Z",
  state: "open",
});

it("shows each date once, soonest first, naming every project it is on", () => {
  const dates = datesAcross(
    [
      { id: "a", name: "Rink" },
      { id: "b", name: "Bakery" },
    ],
    {
      a: [added("/events/late", "2027-01-20"), added("/jobs/undated", null)],
      b: [
        added("/events/soon", "2026-12-28"),
        added("/events/late", "2027-01-20"),
      ],
    },
  );
  expect(dates.map((item) => [item.path, item.note])).toEqual([
    ["/events/soon", "For Bakery"],
    ["/events/late", "For Rink, Bakery"],
  ]);
});
