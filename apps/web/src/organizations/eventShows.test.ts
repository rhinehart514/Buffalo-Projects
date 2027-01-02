import { expect, it } from "vitest";

import { eventShows, laterDates } from "./eventShows";

it("gives a show one line with its later dates", () => {
  const shows = eventShows([
    { event: { name: "Dvořák Violin Concerto" }, date: "2027-01-15" },
    { event: { name: "Masterclass" }, date: "2027-01-15" },
    { event: { name: "Dvořák violin concerto " }, date: "2027-01-16" },
    { event: { name: "Masterclass" }, date: undefined },
  ]);
  expect(shows.map(({ event, later }) => [event.name, later])).toEqual([
    ["Dvořák Violin Concerto", ["2027-01-16"]],
    ["Masterclass", []],
  ]);
});

it("names a few later dates and counts the rest", () => {
  const days = ["2027-01-16", "2027-01-17", "2027-01-18", "2027-01-19"];
  expect(laterDates(days.slice(0, 1))).toBe("Jan 16");
  expect(laterDates(days.slice(0, 3))).toBe("Jan 16, Jan 17 and Jan 18");
  expect(laterDates(days)).toBe("Jan 16, Jan 17, Jan 18 and 1 more date");
});

it("keeps the same event at two places apart, and marks a second sitting", () => {
  const club = (venueLabel: string) => ({ name: "LEGO Club", venueLabel });
  const shows = eventShows([
    { event: club("Central Library"), date: "2027-01-09" },
    { event: club("Kenmore Branch"), date: "2027-01-09" },
    { event: club("Kenmore Branch"), date: "2027-01-09" },
  ]);
  expect(
    shows.map(({ event, later, folded }) => [event.venueLabel, later, folded]),
  ).toEqual([
    ["Central Library", [], false],
    ["Kenmore Branch", [], true],
  ]);
});
