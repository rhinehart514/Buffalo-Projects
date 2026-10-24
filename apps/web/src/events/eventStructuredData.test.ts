import { describe, expect, it } from "vitest";

import {
  eventStructuredData,
  eventVenueLabel,
  isRestrictedEvent,
  venueAddress,
} from "./eventStructuredData";

const base = {
  pageUrl: "https://buffaloprojects.com/events/pitch-night",
  name: "Pitch Night",
  description: "Founder meetup for founders, hosted by Launch NY.",
  registrationUrl: "https://example.com/pitch-night",
  imageUrl: null,
  type: "founder meetup",
  audience: "founders builders operators and community members",
  organizer: { name: "Launch NY", url: "https://example.com" },
};

describe("eventStructuredData", () => {
  it("states price only when the source did: free as a $0 offer, paid as not free", () => {
    const at = {
      ...base,
      venue: "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201",
      dateOrCadence: "2026-10-24 7:30 PM",
      upcomingDate: "2026-10-24",
    };
    expect(eventStructuredData({ ...at, admission: "free" })).toMatchObject({
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: 0,
        priceCurrency: "USD",
        url: "https://example.com/pitch-night",
      },
    });
    const paid = eventStructuredData({ ...at, admission: "paid" });
    expect(paid).toMatchObject({ isAccessibleForFree: false });
    expect(paid).not.toHaveProperty("offers");
    const silent = eventStructuredData(at);
    expect(silent).not.toHaveProperty("offers");
    expect(silent).not.toHaveProperty("isAccessibleForFree");
  });

  it("publishes a local start and stated end with Buffalo's offset", () => {
    const event = eventStructuredData({
      ...base,
      venue: "Seneca One lobby, 1 Seneca Street Buffalo",
      dateOrCadence: "2026-10-14 6:00 PM to 8:00 PM",
      upcomingDate: "2026-10-14",
    });
    expect(event).toMatchObject({
      startDate: "2026-10-14T18:00:00-04:00",
      endDate: "2026-10-14T20:00:00-04:00",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: {
        "@type": "Place",
        name: "Seneca One lobby, 1 Seneca Street Buffalo",
        address: {
          streetAddress: "1 Seneca Street",
          addressLocality: "Buffalo",
          addressRegion: "NY",
          addressCountry: "US",
        },
      },
    });
  });

  it("uses standard time after the November change", () => {
    const event = eventStructuredData({
      ...base,
      venue: "Central Library",
      dateOrCadence: "2026-11-12 6:00 PM",
      upcomingDate: "2026-11-12",
    });
    expect(event?.startDate).toBe("2026-11-12T18:00:00-05:00");
  });

  it("never invents an end the host did not publish", () => {
    const event = eventStructuredData({
      ...base,
      venue: "Central Library",
      dateOrCadence: "2026-10-14 6:00 PM",
      upcomingDate: "2026-10-14",
    });
    expect(event?.endDate).toBeUndefined();
  });

  it("keeps a multi-day range as dates", () => {
    const event = eventStructuredData({
      ...base,
      venue: "University at Buffalo",
      dateOrCadence: "2026-10-05 to 2026-10-09",
      upcomingDate: "2026-10-05",
    });
    expect(event).toMatchObject({
      startDate: "2026-10-05",
      endDate: "2026-10-09",
    });
  });

  // Google's Event rich result dropped online events in June 2025.
  it("omits the Event for online-only and undisclosed venues", () => {
    for (const venue of [
      "Online",
      "Zoom and Webinar",
      "Buffalo, venue shared with registered participants",
    ]) {
      expect(
        eventStructuredData({
          ...base,
          venue,
          dateOrCadence: "2026-10-14",
          upcomingDate: "2026-10-14",
        }),
      ).toBeNull();
    }
  });

  it("omits the Event when the host limits who may attend", () => {
    const dated = {
      ...base,
      venue: "Seneca One, 1 Seneca Street Buffalo",
      dateOrCadence: "2026-10-14",
      upcomingDate: "2026-10-14",
    };
    for (const restriction of [
      { venue: "Buffalo NY invite-only" },
      { venue: "Private / WNYVA pipeline" },
      { type: "member networking event" },
      { audience: "accepted founders mentors partners" },
      { name: "Members-only roundtable" },
    ]) {
      expect(eventStructuredData({ ...dated, ...restriction })).toBeNull();
    }
    expect(eventStructuredData(dated)).not.toBeNull();
  });

  it("marks hybrid events as mixed with both locations", () => {
    const event = eventStructuredData({
      ...base,
      venue:
        "Online and Bit Haven at Tri-Main, 2495 Main Street Suite 351 Buffalo",
      dateOrCadence: "2026-10-14",
      upcomingDate: "2026-10-14",
    });
    expect(event).toMatchObject({
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
      location: [
        { "@type": "VirtualLocation" },
        {
          "@type": "Place",
          name: "Bit Haven at Tri-Main, 2495 Main Street Suite 351 Buffalo",
        },
      ],
    });
  });

  it("omits the Event when there is no upcoming date or venue", () => {
    expect(
      eventStructuredData({
        ...base,
        venue: "Central Library",
        dateOrCadence: "first Tuesday monthly",
        upcomingDate: null,
      }),
    ).toBeNull();
    expect(
      eventStructuredData({
        ...base,
        venue: " ",
        dateOrCadence: "2026-10-14",
        upcomingDate: "2026-10-14",
      }),
    ).toBeNull();
  });
});

describe("isRestrictedEvent", () => {
  it("reads community members as an audience, not a restriction", () => {
    expect(
      isRestrictedEvent({
        name: "Buffalo Open Coffee Club",
        venue: "Seneca One",
        type: "founder coffee meetup",
        audience: "founders builders operators and community members",
      }),
    ).toBe(false);
    expect(
      isRestrictedEvent({
        name: "LinkUp",
        venue: "Seneca One",
        type: "networking",
        audience: "BNP members only",
      }),
    ).toBe(true);
  });
});

describe("venueAddress", () => {
  it("reads a full address with city and ZIP", () => {
    expect(
      venueAddress("West Side Bazaar, 1432 Niagara Street, Buffalo, NY 14213"),
    ).toMatchObject({
      streetAddress: "1432 Niagara Street",
      addressLocality: "Buffalo",
      postalCode: "14213",
    });
  });

  it("reads the city before the state when the street is irregular", () => {
    expect(
      venueAddress(
        "43North, Seneca One 1, W Seneca St, Buffalo, NY 14203, USA",
      ),
    ).toMatchObject({
      streetAddress: undefined,
      addressLocality: "Buffalo",
      postalCode: "14203",
    });
  });

  it("does not take a suite for the city", () => {
    expect(
      venueAddress("10 Main Street, Suite 5, Buffalo").addressLocality,
    ).toBe("Buffalo");
  });

  it("keeps a venue name without a street as region only", () => {
    expect(venueAddress("Bonner Hall - Room 118")).toMatchObject({
      streetAddress: undefined,
      addressLocality: undefined,
      addressRegion: "NY",
    });
  });
});

describe("eventVenueLabel", () => {
  it("names online-only venues Online", () => {
    expect(eventVenueLabel("Zoom", "Meetup")).toBe("Online");
    expect(eventVenueLabel("", "Infosec 716 October Virtual Meetup")).toBe(
      "Online",
    );
  });

  it("keeps in-person and mixed venues as published", () => {
    expect(eventVenueLabel(" Tri-Main ", "Meetup")).toBe("Tri-Main");
    expect(eventVenueLabel("Online and Tri-Main", "Meetup")).toBe(
      "Online and Tri-Main",
    );
  });

  it("returns null when there is no place", () => {
    expect(eventVenueLabel("", "Founder breakfast")).toBeNull();
  });
});
