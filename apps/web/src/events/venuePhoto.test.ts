import { describe, expect, it } from "vitest";

import {
  admissionWord,
  eventDayLabel,
  eventStartLabel,
  venuePhoto,
} from "./venuePhoto";

import { landmarkPhoto, placePhoto } from "@/places/photos";

function at(venue: string, host = "A host", place: string | null = null) {
  return venuePhoto({
    name: "An event",
    venue,
    host,
    place: place ? { label: place } : null,
  });
}

describe("venuePhoto", () => {
  it("shows Shea's for Shea's Buffalo, by any name its sources use", () => {
    expect(at("Shea's Buffalo Theatre / Buffalo")).toBe(landmarkPhoto("sheas"));
    expect(at("Shea's Performing Arts Center, 646 Main Street")).toBe(
      landmarkPhoto("sheas"),
    );
  });

  it("does not show Shea's Buffalo for Shea's other stages", () => {
    expect(at("Shea's 710 Theatre")).not.toBe(landmarkPhoto("sheas"));
  });

  it("shows the zoo for the Buffalo Zoo", () => {
    expect(at("Buffalo Zoo, 300 Parkside Avenue, Buffalo, NY 14214")).toBe(
      landmarkPhoto("buffalo-zoo"),
    );
  });

  it("shows Fountain Plaza for downtown", () => {
    expect(at("Fountain Plaza, Buffalo")).toBe(landmarkPhoto("fountain-plaza"));
    expect(at("Buffalo Place Rooftop, 671 Main Street")).toBe(
      landmarkPhoto("fountain-plaza"),
    );
    expect(at("Seneca One lobby, 1 Main Street Buffalo")).toBe(
      landmarkPhoto("fountain-plaza"),
    );
  });

  it("keeps Main Street outside downtown on the town's photo", () => {
    expect(at("Tri-Main Center, 2495 Main Street, Buffalo, NY")).toBe(
      placePhoto("buffalo"),
    );
    expect(at("87 Main Street, Hamburg, NY 14075")).toBe(placePhoto("hamburg"));
  });

  it("falls back to the town the address names", () => {
    expect(
      at(
        "The Exchange at Beverly Gray, 334 East Utica Street, Buffalo, NY 14208",
      ),
    ).toBe(placePhoto("buffalo"));
    expect(at("Village Hall, 50 Main Street, East Aurora, NY 14052")).toBe(
      placePhoto("east-aurora"),
    );
  });

  it("shows none online, with no venue, or in a town without a photo", () => {
    expect(at("Online")).toBeNull();
    expect(at("Zoom")).toBeNull();
    expect(at("")).toBeNull();
    expect(at("Venue on Meetup")).toBeNull();
    expect(
      at("Angola Public Library, 34 N Main St, Angola, NY 14006"),
    ).toBeNull();
  });
});

describe("event figures", () => {
  it("says the day short, with the year only outside this one", () => {
    expect(eventDayLabel("2026-12-11", "2026-12-10")).toBe("Fri, Dec 11");
    expect(eventDayLabel("2027-01-08", "2026-12-10")).toBe("Fri, Jan 8, 2027");
  });

  it("gives the stated start time and nothing when none was stated", () => {
    expect(eventStartLabel("2026-12-11 7:30 PM to 9:00 PM", "2026-12-11")).toBe(
      "7:30 PM",
    );
    expect(eventStartLabel("2026-12-11 7:00 PM", "2026-12-11")).toBe("7 PM");
    expect(eventStartLabel("2026-12-11", "2026-12-11")).toBeNull();
  });

  it("names the cost only when the source stated it", () => {
    expect(admissionWord("free")).toBe("Free");
    expect(admissionWord("paid")).toBe("Paid");
    expect(admissionWord(undefined)).toBeNull();
  });
});
