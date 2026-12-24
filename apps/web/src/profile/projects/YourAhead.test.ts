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

it("keeps a program by the day it opens, and says what we can't check", () => {
  const opens: AddedItem = {
    ...added("/funding/later", null),
    kind: "funding",
    opensAt: "2027-01-11",
  };
  const unread: AddedItem = {
    ...added("/jobs/baker", "2027-01-05"),
    kind: "job",
    state: "unchecked",
    seenAt: "2026-12-03T17:00:00.000Z",
  };
  const dates = datesAcross([{ id: "a", name: "Rink" }], {
    a: [added("/events/late", "2027-01-20"), opens, unread],
  });
  expect(dates.map(({ path, unsure }) => [path, unsure])).toEqual([
    ["/jobs/baker", "We can’t check this right now. Last seen Dec 3"],
    ["/funding/later", null],
    ["/events/late", null],
  ]);
});
