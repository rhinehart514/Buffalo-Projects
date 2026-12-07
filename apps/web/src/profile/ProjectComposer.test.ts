import { describe, expect, it } from "vitest";

import { composerIntent } from "./ProjectComposer";
import { whatThePageShows } from "./SharePopover";

describe("composerIntent", () => {
  it("reads nothing typed as nothing", () => {
    expect(composerIntent("")).toEqual({ kind: "empty" });
    expect(composerIntent("   ")).toEqual({ kind: "empty" });
  });

  it("takes a site, a bare domain or a GitHub repo as an address", () => {
    expect(composerIntent("https://westsideprint.com/shop")).toEqual({
      kind: "address",
      url: "https://westsideprint.com/shop",
    });
    expect(composerIntent("  westsideprint.com ")).toEqual({
      kind: "address",
      url: "westsideprint.com",
    });
    expect(composerIntent("github.com/maker/screen-print")).toEqual({
      kind: "address",
      url: "github.com/maker/screen-print",
    });
    expect(composerIntent("http://localhost:3000")).toEqual({
      kind: "address",
      url: "http://localhost:3000",
    });
  });

  it("keeps words as the owner's ask, exactly, even when they name a site", () => {
    expect(composerIntent("A second pair of hands on the wall")).toEqual({
      kind: "ask",
      text: "A second pair of hands on the wall",
    });
    expect(
      composerIntent("Someone to redo the checkout on westsideprint.com"),
    ).toEqual({
      kind: "ask",
      text: "Someone to redo the checkout on westsideprint.com",
    });
    expect(composerIntent("Designer")).toEqual({
      kind: "ask",
      text: "Designer",
    });
  });
});

describe("whatThePageShows", () => {
  it("lists only what this project has, with credit marked Public only", () => {
    const bare = whatThePageShows({ line: null, domain: null, linked: true });
    expect(bare.map((item) => item.words)).toEqual([
      "Its name",
      "Your name, linking to your page",
      "Asks you publish",
      "Work you log",
      "Facts read about it, each with its source",
      "People credited, once you both say yes",
      "Vouches for it, marked as not confirmed",
    ]);
    expect(bare.at(-1)?.publicOnly).toBe(true);

    const full = whatThePageShows({
      line: "Shirts and totes for local teams",
      domain: "westsideprint.com",
      linked: false,
    });
    expect(full.map((item) => item.words)).toContain("Its one line");
    expect(full.map((item) => item.words)).toContain(
      "Its address, westsideprint.com, and Live when it answers",
    );
    expect(full.map((item) => item.words)).toContain("Its code on GitHub");
  });
});
