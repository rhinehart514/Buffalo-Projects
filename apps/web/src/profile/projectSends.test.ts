import { describe, expect, it } from "vitest";

import { projectSends } from "./projectSends";
import type { Opener, PanelLine, PersonRef } from "./tableModel";

const ref = (name: string): PersonRef => ({
  name,
  initials: name.slice(0, 2).toUpperCase(),
  photo: null,
});

function line(
  id: string,
  name: string,
  detail: string,
  open = true,
): PanelLine {
  return {
    id,
    lead: `Buffalo Projects, sent to ${name}`,
    detail,
    linkFor: open ? id : undefined,
  };
}

function opener(id: string, name: string, at: string, opens = 1): Opener {
  return {
    person: ref(name),
    opens,
    at,
    times: [at],
    last: "",
    fresh: false,
    exchangeId: id,
    live: true,
  };
}

describe("who a project went to", () => {
  it("puts who opened it first, then who it waits on, each with their own link", () => {
    const sends = projectSends({
      sharedLines: [
        line("a", "Coach Dana", "Coach Dana · sent Nov 15 · Not opened yet."),
        line("b", "Sam Rivera", "Sam Rivera · sent Nov 14 · Opened 2×."),
      ],
      openers: [opener("b", "Sam Rivera", "2026-11-16T12:00:00Z", 2)],
      waiting: [ref("Coach Dana")],
    });
    expect(
      sends.map((send) => [send.person.name, send.sent, send.opens, send.link]),
    ).toEqual([
      ["Sam Rivera", "Nov 14", 2, "b"],
      ["Coach Dana", "Nov 15", 0, "a"],
    ]);
  });

  it("leaves the general link out until someone opens it through it", () => {
    const general = {
      id: "g",
      lead: "Buffalo Projects, sent to Anyone with the link",
      detail: "",
      linkFor: "g",
    };
    expect(
      projectSends({ sharedLines: [general], openers: [], waiting: [] }),
    ).toEqual([]);
    const opened = projectSends({
      sharedLines: [general],
      openers: [opener("g", "Anyone with the link", "2026-11-16T12:00:00Z")],
      waiting: [],
    });
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ sent: null, link: null, opens: 1 });
  });
});
