import { describe, expect, it } from "vitest";

import {
  cleanEventName,
  eventMetaDescription,
  eventPageTitle,
  eventPlace,
  sourceDescription,
  titleVenue,
} from "./eventPageMeta";

const today = "2026-10-30";

describe("eventPageTitle", () => {
  it("names the event, the venue people search, and the date", () => {
    expect(
      eventPageTitle({
        name: "The Nutcracker",
        venue: "Shea's Buffalo, Buffalo, NY",
        host: "Shea's Performing Arts Center",
        date: "2026-12-12",
        today,
      }),
    ).toBe("The Nutcracker at Shea's Buffalo, Dec 12");
  });

  it("tells apart one program at two library branches", () => {
    const at = (venue: string) =>
      eventPageTitle({
        name: "LEGO Club!",
        venue,
        host: "Buffalo & Erie County Public Library",
        date: "2026-11-14",
        today,
      });
    expect(at("Kenmore Branch")).toBe("LEGO Club! at Kenmore Library, Nov 14");
    expect(at("Lancaster Public Library")).toBe(
      "LEGO Club! at Lancaster Library, Nov 14",
    );
  });

  it("drops the date, then the venue, then cuts the name to stay within 60", () => {
    const long = {
      venue: "Kenmore Branch",
      host: "Buffalo & Erie County Public Library",
      date: "2026-11-14",
      today,
    };
    expect(
      eventPageTitle({ ...long, name: "Teen Advisory Board Monthly Meeting" }),
    ).toBe("Teen Advisory Board Monthly Meeting at Kenmore Library");
    expect(
      eventPageTitle({
        ...long,
        name: "Medicare Basics: What You Need to Know Before You Enroll",
      }),
    ).toBe("Medicare Basics: What You Need to Know Before You Enroll");
    const cut = eventPageTitle({
      ...long,
      name: "An Evening of Stories, Songs, and Conversation With Local Authors and Friends",
    });
    expect(cut.length).toBeLessThanOrEqual(60);
    expect(cut).toMatch(/…, Nov 14$/u);
  });

  it("leaves out online, street-only, and placeholder venues", () => {
    const base = { name: "Security Meetup", host: "Infosec 716", today };
    expect(eventPageTitle({ ...base, venue: "Zoom", date: "2026-11-03" })).toBe(
      "Security Meetup, Nov 3",
    );
    expect(
      eventPageTitle({
        ...base,
        venue: "701 Ellicott Street Buffalo",
        date: "2026-11-03",
      }),
    ).toBe("Security Meetup, Nov 3");
    expect(
      eventPageTitle({ ...base, venue: "Venue on Meetup", date: null }),
    ).toBe("Security Meetup");
  });

  it("adds the year only when it isn't this year", () => {
    expect(
      eventPageTitle({
        name: "UB Hacking Fall 2025",
        venue: "University at Buffalo Davis Hall",
        host: "UBHacking",
        date: "2025-11-08",
        today,
      }),
    ).toBe("UB Hacking Fall 2025 at University at Buffalo Davis Hall");
  });

  it("does not repeat a venue the name already says", () => {
    expect(
      eventPageTitle({
        name: "Storytime at the Kenmore Library",
        venue: "Kenmore Branch",
        host: "Buffalo & Erie County Public Library",
        date: "2026-11-04",
        today,
      }),
    ).toBe("Storytime at the Kenmore Library, Nov 4");
  });
});

describe("cleanEventName", () => {
  it("strips a date prefix the source added", () => {
    expect(
      cleanEventName("10/30 12:30 PM University at Buffalo Women's Tennis"),
    ).toBe("University at Buffalo Women's Tennis");
    expect(cleanEventName("11/6 University at Buffalo Tennis")).toBe(
      "University at Buffalo Tennis",
    );
    expect(cleanEventName("3D Printing 101")).toBe("3D Printing 101");
  });
});

describe("titleVenue", () => {
  it("uses a generic venue name only with its host's address", () => {
    expect(titleVenue("Ice Arena", "Buffalo State University")).toBe(
      "Buffalo State Ice Arena",
    );
    expect(titleVenue("Ice Arena", "Someone Else")).toBe("Ice Arena");
    expect(titleVenue("Offsite", "Buffalo & Erie County Public Library")).toBe(
      null,
    );
  });
});

describe("eventMetaDescription", () => {
  it("states date, time, venue with address, host, and price", () => {
    const text = eventMetaDescription({
      name: "LEGO Club!",
      venue: "Kenmore Branch",
      host: "Buffalo & Erie County Public Library",
      dateOrCadence: "2026-11-14 10:30 AM to 11:30 AM",
      date: "2026-11-14",
      schedule: "Sat, Nov 14, 2026 · 10:30 AM to 11:30 AM",
      admission: "free",
      description: null,
    });
    expect(text).toBe(
      "Saturday, November 14, 2026, 10:30 AM to 11:30 AM at Kenmore Library, 160 Delaware Rd., Kenmore, NY 14217. Hosted by Buffalo & Erie County Public Library. Free.",
    );
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it("adds the source description and stays within 160", () => {
    const text = eventMetaDescription({
      name: "The Nutcracker",
      venue: "Shea's Buffalo, Buffalo, NY",
      host: "Shea's",
      dateOrCadence: "2026-12-12 7:00 PM",
      date: "2026-12-12",
      schedule: "",
      description:
        "Neglia Ballet's holiday classic returns with a live orchestra and more than one hundred dancers from across Western New York.",
    });
    expect(text.startsWith("Saturday, December 12, 2026, 7:00 PM at")).toBe(
      true,
    );
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it("says online and never invents a price", () => {
    const text = eventMetaDescription({
      name: "Security Meetup",
      venue: "Zoom",
      host: "Infosec 716",
      dateOrCadence: "first Tuesday monthly",
      date: null,
      schedule: "first Tuesday monthly",
      description: null,
    });
    expect(text).toBe("first Tuesday monthly, online. Hosted by Infosec 716.");
  });
});

describe("eventPlace", () => {
  it("adds the official address and a map link", () => {
    const place = eventPlace(
      "Kenmore Branch",
      "LEGO Club!",
      "Buffalo & Erie County Public Library",
    );
    expect(place).toMatchObject({
      label: "Kenmore Branch",
      address: "160 Delaware Rd., Kenmore, NY 14217",
      town: "Kenmore",
    });
    expect(place?.mapUrl).toContain("160%20Delaware%20Rd.");
  });

  it("gives online events no map", () => {
    expect(eventPlace("Zoom", "Meetup", "Host")).toMatchObject({
      label: "Online",
      mapUrl: null,
    });
  });
});

describe("sourceDescription", () => {
  it("reads the optional field defensively", () => {
    expect(sourceDescription({})).toBe(null);
    expect(sourceDescription({ description: null })).toBe(null);
    expect(sourceDescription({ description: "  Two\n lines " })).toBe(
      "Two lines",
    );
  });
});
