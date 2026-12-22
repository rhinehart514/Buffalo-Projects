import { describe, expect, it } from "vitest";

import { builderRank, isForBuilders } from "./builderEvents";
import type { EventTopicInput } from "./topics";

const LIBRARY = "Buffalo & Erie County Public Library";

function event(
  name: string,
  host = LIBRARY,
  type = "library program",
  category?: NonNullable<EventTopicInput["relevance"]>["category"],
): EventTopicInput {
  return {
    name,
    host,
    type,
    audience: "everyone",
    relevance: category ? { category } : undefined,
  };
}

describe("events for builders", () => {
  it.each([
    "Handicraft Club",
    "Knit & Crochet Club",
    "Twisted Stitches",
    "South Park Sewing Circle",
    "Button Making",
    "Hooks, Needles, & Thread",
    "Winter Craft Buffet",
  ])(
    "leaves out the craft circle %s, though it is on the maker topic",
    (name) => {
      expect(
        isForBuilders(event(name, LIBRARY, "library program", "making")),
      ).toBe(false);
    },
  );

  it("leaves out a library's own meetings and a school show's reception", () => {
    expect(isForBuilders(event("No Name NA Meeting"))).toBe(false);
    expect(
      isForBuilders(
        event(
          "Western New York High School Exhibitions reception",
          "University at Buffalo",
          "reception",
        ),
      ),
    ).toBe(false);
  });

  it("puts startups, tech and business first", () => {
    expect(
      builderRank(
        event("Friday Night Hangout", "Bit Haven Hackerspace", "meetup"),
      ),
    ).toBe(0);
    expect(
      builderRank(event("Welcome Week Ski Day", "43North", "startup week")),
    ).toBe(0);
    expect(
      builderRank(
        event(
          "Small Business Legal Clinic",
          "Western New York Law Center",
          "clinic",
          "small-business",
        ),
      ),
    ).toBe(0);
  });

  it("keeps workshop making and professional meetups after them", () => {
    for (const each of [
      event(
        "3D Printer Certification Class",
        LIBRARY,
        "library program",
        "making",
      ),
      event("Makerspace open hours", LIBRARY, "library program", "making"),
      event(
        "Breakfast with Champions 2.0",
        "WNY Young Business Professionals",
        "networking",
      ),
      event(
        "Buffalo Women in Agile",
        "Buffalo Women in Agile",
        "professional meetup",
      ),
    ]) {
      expect(builderRank(each)).toBe(1);
    }
  });
});
