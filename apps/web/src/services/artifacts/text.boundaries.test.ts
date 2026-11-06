import { describe, expect, it } from "vitest";

import { firstHeading, parseText } from "./text";
import { titleFromUrl } from "./urlTitle";

describe("pasted artifact titles", () => {
  it("reads a cleaned heading and only the opening paragraph", () => {
    expect(
      parseText(
        "# **Room finder**\n\n---\n![badge](https://example.org/x)\nBuilt for _students_.\nFind `rooms` quickly.\n\nLater details",
      ),
    ).toEqual({
      type: "text",
      title: "Room finder",
      description: "Built for students. Find rooms quickly.",
    });
    expect(
      parseText("# Heading\nFirst paragraph\n## Details\nHidden").description,
    ).toBe("First paragraph");
    expect(firstHeading("plain text")).toBeNull();
  });
  it("shortens builder sentences while keeping their full evidence", () => {
    const sentence =
      "We built a campus study room finder web app for Buffalo students — searches every room on campus";
    expect(parseText(sentence)).toEqual({
      type: "text",
      title: "Campus study room finder web app for Buffalo students",
      description: sentence,
    });
    const long = "I made a " + "useful ".repeat(15) + "tool. More details.";
    const parsed = parseText(long);
    expect(parsed.title.length).toBeLessThanOrEqual(60);
    expect(parsed.description).toBe(long);
    expect(parseText("A short sentence. More details.")).toEqual({
      type: "text",
      title: "A short sentence.",
      description: "More details.",
    });
    expect(parseText("plain")).toEqual({
      type: "text",
      title: "plain",
      description: "",
    });
  });
  it("uses decoded URL words, with safe fallbacks for missing or invalid paths", () => {
    expect(titleFromUrl("https://www.example.org/my_project.html")).toBe(
      "my project (example.org)",
    );
    expect(titleFromUrl("https://www.example.org/")).toBe("example.org");
    expect(titleFromUrl("https://example.org/---")).toBe("example.org");
    expect(titleFromUrl("not a URL")).toBe("not a URL");
    expect(titleFromUrl("https://example.org/%xx")).toBe(
      "https://example.org/%xx",
    );
  });
});
