import { describe, expect, it } from "vitest";

import { searchSuggestions } from "./suggestSearches";
import type { PublicMapFieldItem } from "./types";

const item = (
  id: string,
  kind: PublicMapFieldItem["kind"],
  title: string,
): PublicMapFieldItem => ({
  id,
  kind,
  title,
  organization: "",
  locationLabel: "Buffalo",
  markerImage: null,
  date: null,
  eventDateLabel: kind === "event" ? "Thu, Oct 1" : null,
  geometry: null,
  recordCount: 1,
  searchText: title.toLowerCase(),
});

const items = [
  item("venue:bgs", "venue", "Buffalo Game Space"),
  item("event:hw", "event", "Hardware Night"),
  item("job:moog", "job", "Moog"),
];

describe("searchSuggestions", () => {
  it("shows recent searches before anything is typed", () => {
    expect(
      searchSuggestions("", items, ["software jobs", "hardware"]).map(
        (entry) => entry.kind === "search" && entry.query,
      ),
    ).toEqual(["software jobs", "hardware"]);
  });

  it("offers the typed words, matching recent searches, then names", () => {
    const suggestions = searchSuggestions("hard", items, [
      "hardware startups",
      "software jobs",
    ]);
    expect(suggestions.map((entry) => entry.id)).toEqual([
      "typed",
      "recent:hardware startups",
      "item:event:hw",
    ]);
    expect(suggestions[2]).toMatchObject({
      title: "Hardware Night",
      detail: "Thu, Oct 1",
    });
  });

  it("matches any word of a name, not only its start", () => {
    expect(
      searchSuggestions("game", items, []).some(
        (entry) => entry.kind === "item" && entry.itemId === "venue:bgs",
      ),
    ).toBe(true);
  });

  it("previews what the board would list when no name matches", () => {
    const hiring = {
      ...item("job:acme", "job", "Acme Health"),
      searchText: "acme health ux designer buffalo",
    };
    const suggestions = searchSuggestions(
      "ux designer",
      [...items, hiring],
      [],
    );
    expect(suggestions.map((entry) => entry.id)).toEqual([
      "typed",
      "item:job:acme",
    ]);
  });
});
