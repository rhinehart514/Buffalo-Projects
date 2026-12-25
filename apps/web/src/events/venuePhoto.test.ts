import { describe, expect, it } from "vitest";

import { venuePhoto } from "./venuePhoto";

import { landmarkPhoto } from "@/places/photos";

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

  it("shows Fountain Plaza for Fountain Plaza", () => {
    expect(at("Fountain Plaza, Buffalo")).toBe(landmarkPhoto("fountain-plaza"));
  });

  it("never stands a town in for the venue", () => {
    expect(at("Seneca One lobby, 1 Main Street Buffalo")).toBeNull();
    expect(
      at("Village Hall, 50 Main Street, East Aurora, NY 14052"),
    ).toBeNull();
  });

  it("shows none online or with no venue", () => {
    expect(at("Online")).toBeNull();
    expect(at("Zoom")).toBeNull();
    expect(at("")).toBeNull();
    expect(at("Venue on Meetup")).toBeNull();
  });
});
