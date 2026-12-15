import { describe, expect, it } from "vitest";

import { commandItems, type CommandItem } from "./CommandMenu";

import { Briefcase, Calendar } from "@/icons";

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
    ]);
  });

  it("puts a place named by the words first", () => {
    const items = commandItems("eve", places);
    expect(items[0]).toMatchObject({ href: "/events", label: "Events" });
    expect(items).toHaveLength(6);
  });
});
