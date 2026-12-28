import { describe, expect, it } from "vitest";

import { commandItems, type CommandItem } from "./CommandMenu";

import { Briefcase, Calendar, GridFour } from "@/icons";

const places: CommandItem[] = [
  { key: "go-jobs", label: "Jobs", href: "/jobs", icon: Briefcase },
  { key: "go-events", label: "Events", href: "/events", icon: Calendar },
];

describe("commandItems", () => {
  it("lists every place before anything is typed", () => {
    expect(commandItems("  ", places).map((item) => item.href)).toEqual([
      "/jobs",
      "/events",
    ]);
  });

  it("searches each list by its own address, as the search box does", () => {
    const hrefs = commandItems("data engineer", places).map(
      (item) => item.href,
    );
    expect(hrefs).toEqual([
      "/jobs?q=data%20engineer",
      "/events?q=data%20engineer",
      "/organizations?q=data%20engineer",
      "/funding?q=data%20engineer",
      "/map?q=data%20engineer",
      "/",
    ]);
  });

  it("takes a sentence home before anything else", () => {
    for (const words of [
      "I make hot sauce",
      "welding job no nights",
      "my band wants more shows",
      "help me sell candles",
      "where do I get a permit",
    ]) {
      expect(commandItems(words, places)[0]).toMatchObject({
        href: "/",
        said: words,
      });
    }
  });

  it("keeps the filters of the list you are on and drops them elsewhere", () => {
    const hrefs = commandItems(
      "band",
      places,
      [],
      "/events",
      new URLSearchParams("when=weekend&only=free&e=abc"),
    ).map((item) => item.href);
    expect(hrefs).toContain("/events?q=band&when=weekend&only=free");
    expect(hrefs).toContain("/jobs?q=band");
  });

  it("keeps funding's answers with its filter when searching funding again", () => {
    const hrefs = commandItems(
      "grant",
      places,
      [],
      "/funding",
      new URLSearchParams("show=fits&where=buffalo&age=idea"),
    ).map((item) => item.href);
    expect(hrefs).toContain(
      "/funding?q=grant&show=fits&where=buffalo&age=idea",
    );
  });

  it("puts your own project named by the words before the places", () => {
    const projects: CommandItem[] = [
      { key: "project-1", label: "Eventide", href: "/b/a/1", icon: GridFour },
      { key: "project-2", label: "Tract", href: "/b/a/2", icon: GridFour },
    ];
    expect(
      commandItems("event", places, projects)
        .slice(0, 3)
        .map((item) => item.href),
    ).toEqual(["/b/a/1", "/events", "/jobs?q=event"]);
    expect(commandItems("", places, projects)).toEqual(places);
  });

  it("puts a place named by the words first", () => {
    const items = commandItems("eve", places);
    expect(items[0]).toMatchObject({ href: "/events", label: "Events" });
    expect(items).toHaveLength(7);
  });
});
