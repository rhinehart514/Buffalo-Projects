import { describe, expect, it } from "vitest";

import { relatedEvents } from "./relatedEvents";

import type { PublishedEvent } from "@/events/schema";
import { bundledEvents } from "@/test/publishedReads";

const base = bundledEvents()[0]!;
const library = { id: "org-library", name: "Library" };
const other = { id: "org-other", name: "Other" };

function event(
  id: string,
  name: string,
  venue: string,
  date: string,
  organization = library,
): PublishedEvent {
  return {
    ...base,
    id,
    name,
    venue,
    host: organization.name,
    organization,
    dateOrCadence: date,
    occurrenceDates: [date],
    rangeEndDate: null,
    startDate: date,
  };
}

describe("relatedEvents", () => {
  const today = "2026-11-01";
  const page = event("lego-1", "LEGO Club!", "Kenmore Branch", "2026-11-07");
  const events = [
    page,
    event("lego-2", "LEGO Club!", "Kenmore Branch", "2026-11-14"),
    event("lego-0", "LEGO Club!", "Kenmore Branch", "2026-10-20"),
    event("chess-1", "Chess Club", "Kenmore Branch", "2026-11-09"),
    event("chess-2", "Chess Club", "Kenmore Branch", "2026-11-16"),
    event("knit", "Knitting", "Kenmore Branch Library", "2026-11-10"),
    event("crafts", "Crafts", "Lancaster Public Library", "2026-11-03"),
    event("show", "Concert", "Kenmore Branch", "2026-11-05", other),
  ];

  it("lists the program's later dates, not past ones", () => {
    const { seriesDates } = relatedEvents(page, events, today);
    expect(seriesDates.map((row) => row.id)).toEqual(["lego-2"]);
    expect(seriesDates[0]).toMatchObject({
      path: "/events/lego-2",
      dateLabel: "Nov 14",
    });
  });

  it("lists other programs at the same venue once each, any host", () => {
    const { atVenue } = relatedEvents(page, events, today);
    expect(atVenue.map((row) => row.id)).toEqual(["show", "chess-1", "knit"]);
  });

  it("lists the host's other programs not already shown", () => {
    const { byHost } = relatedEvents(page, events, today);
    expect(byHost.map((row) => row.id)).toEqual(["crafts"]);
  });

  it("lists the same topic that day, once per host, at other venues", () => {
    const third = { id: "org-third", name: "Third" };
    const show = event("band", "Live concert", "Town Ballroom", "2026-11-07");
    const { sameDay } = relatedEvents(
      show,
      [
        show,
        event("gig", "Jazz concert", "Kleinhans", "2026-11-07", other),
        event("gig-2", "Rock concert", "Babeville", "2026-11-07", other),
        event("late", "Folk concert", "Babeville", "2026-11-08", third),
        event("same-room", "Concert", "Town Ballroom", "2026-11-07", third),
        event("same-host", "Choir concert", "Kleinhans", "2026-11-07"),
        event("tax", "Tax filing help", "Babeville", "2026-11-07", third),
      ].map((row) => ({ ...row, type: "event", audience: "" })),
      today,
    );
    expect(sameDay.map((row) => row.id)).toEqual(["gig"]);
    expect(sameDay[0]?.dateLabel).toBe("Nov 7");
  });

  it("puts a New Year's party beside the other parties, not a book sale", () => {
    const party = event("party", "Best NYE Party", "RiverWorks", "2026-12-31");
    const { sameDay } = relatedEvents(
      { ...party, type: "event", audience: "" },
      [
        party,
        event("gala", "New Year's Eve Gala", "Statler", "2026-12-31", other),
        event("sale", "Book Sale", "Central Library", "2026-12-31", {
          id: "org-third",
          name: "Third",
        }),
      ].map((row) => ({ ...row, type: "event", audience: "" })),
      today,
    );
    expect(sameDay.map((row) => row.id)).toEqual(["gala"]);
  });

  it("lists no venue neighbors for an online event", () => {
    const online = event("talk", "Talk", "Zoom", "2026-11-07");
    expect(
      relatedEvents(
        online,
        [online, event("t2", "Q&A", "Zoom", "2026-11-08")],
        today,
      ).atVenue,
    ).toEqual([]);
  });
});
